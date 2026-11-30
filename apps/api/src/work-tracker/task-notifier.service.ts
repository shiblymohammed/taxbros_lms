import { Injectable, Logger } from '@nestjs/common';
import { Prisma, TaskFileKind, TaskStatus, UserRole, UserStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';
import { NotificationsService, type Recipient } from '../notifications/notifications.service';
import { renderEmail, type EmailContent } from '../notifications/email-template';

type Tx = Prisma.TransactionClient | PrismaService;
type Named = { firstName: string; lastName: string } | null | undefined;
const fullName = (p: Named) => (p ? `${p.firstName} ${p.lastName}`.trim() : null);

const PARTY_USER = { select: { id: true, email: true, status: true } } as const;
const TASK_FOR_MESSAGES = {
  department: { select: { name: true } },
  student: { select: { firstName: true, lastName: true, admissionId: true, user: PARTY_USER } },
  reviewer: { select: { firstName: true, lastName: true, user: PARTY_USER } },
  manager: { select: { firstName: true, lastName: true, user: PARTY_USER } },
  files: {
    orderBy: { version: 'desc' },
    select: { kind: true, version: true, fileName: true },
  },
  reviews: { orderBy: { createdAt: 'desc' }, take: 1 },
} satisfies Prisma.WorkTaskInclude;
type MessageTask = Prisma.WorkTaskGetPayload<{ include: typeof TASK_FOR_MESSAGES }>;

const PRIORITY: Record<string, string> = {
  LOW: 'Low',
  MEDIUM: 'Medium',
  HIGH: 'High',
  URGENT: 'Urgent',
};

interface Ctx {
  task: MessageTask;
  tz: string;
  institute: string;
  emailsOn: boolean;
  actorUserId?: string;
}

/**
 * Who hears about what in the work tracker (in-app + email), per the Acharya specification:
 * assigned → student; submitted / resubmitted → reviewer; returned → student; review completed →
 * manager; manager returned → staff; approved → student + staff; deadline near → student + staff;
 * overdue → staff + manager; reviews stuck → manager (escalation).
 * The person who acted is never notified about their own action.
 */
@Injectable()
export class TaskNotifierService {
  private readonly logger = new Logger('TaskNotifier');

  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
    private readonly notifications: NotificationsService
  ) {}

  // ---------------------------------------------------------------- workflow events

  async onCreated(tx: Tx, taskId: string, actorUserId: string, assignerName: string | null) {
    const c = await this.ctx(tx, taskId, actorUserId);
    const t = c.task;
    await this.send(tx, c, [this.student(t)], 'student', {
      type: 'TASK_ASSIGNED',
      title: `New task: ${t.title}`,
      body: `${t.department.name} · due ${this.date(c, t.dueAt)}${assignerName ? ` · from ${assignerName}` : ''}`,
      subject: `New task assigned: ${t.title}`,
      content: (link) => ({
        greeting: `Dear ${fullName(t.student)},`,
        intro: 'You have been assigned a new task in the Acharya Work Tracker.',
        details: [
          ['Task', t.title],
          ['Department', t.department.name],
          ['Priority', PRIORITY[t.priority]],
          ['Due', this.date(c, t.dueAt)],
          ['Assigned by', assignerName],
          ['Reviewer', fullName(t.reviewer)],
        ],
        sections: [{ title: 'Instructions', text: t.instructions }],
        action: { label: 'Open the task', url: link },
      }),
    });
  }

  async onAction(
    tx: Tx,
    taskId: string,
    action: string,
    actorUserId: string,
    actorName: string | null,
    note?: string | null
  ) {
    const c = await this.ctx(tx, taskId, actorUserId);
    const t = c.task;
    const mistakes = this.mistakes(t);

    switch (action) {
      case 'SUBMIT': {
        const resubmitted = t.correctionCount > 0;
        const latest = t.files.find((f) => f.kind === TaskFileKind.SUBMISSION);
        await this.send(tx, c, [this.reviewer(t)], 'staff', {
          type: resubmitted ? 'RE_REVIEW_REQUIRED' : 'REVIEW_REQUIRED',
          title: `${resubmitted ? 'Resubmitted' : 'Review required'}: ${t.title}`,
          body: `${fullName(t.student)} submitted their work${resubmitted ? ' after correction' : ''}.`,
          subject: `${resubmitted ? 'Re-review required' : 'Review required'}: ${t.title} (${fullName(t.student)})`,
          content: (link) => ({
            greeting: `Dear ${fullName(t.reviewer)},`,
            intro: resubmitted
              ? `${fullName(t.student)} has corrected and resubmitted their work. It needs your review again.`
              : `${fullName(t.student)} has submitted their work for your review.`,
            details: [
              ['Student', `${fullName(t.student)} (${t.student.admissionId})`],
              ['Task', t.title],
              ['Department', t.department.name],
              ['Submitted', this.date(c, t.submittedAt ?? new Date())],
              ['Due', this.date(c, t.dueAt)],
              ['Corrections so far', String(t.correctionCount)],
              ['Latest file', latest ? `${latest.fileName} (v${latest.version})` : null],
            ],
            sections: [{ title: "Student's note", text: note }],
            action: { label: 'Review the task', url: link },
          }),
        });
        return;
      }

      case 'RETURN_TO_STUDENT':
      case 'REQUEST_STUDENT_CORRECTION': {
        const byManager = action === 'REQUEST_STUDENT_CORRECTION';
        await this.send(tx, c, [this.student(t)], 'student', {
          type: 'CORRECTION_REQUIRED',
          title: `Correction required: ${t.title}`,
          body: note ?? 'Your reviewer returned this task for correction.',
          subject: `Correction required: ${t.title}`,
          content: (link) => ({
            greeting: `Dear ${fullName(t.student)},`,
            intro: `${actorName ?? 'Your reviewer'} has returned your work for correction. Please make the changes and resubmit.`,
            details: [
              ['Task', t.title],
              ['Department', t.department.name],
              ['Due', this.date(c, t.dueAt)],
            ],
            sections: [
              { title: 'What to correct', text: note },
              { title: 'Mistakes found', items: mistakes },
            ],
            action: { label: 'Open the task', url: link },
          }),
        });
        if (byManager) {
          await this.send(tx, c, [this.reviewer(t)], 'staff', {
            type: 'MANAGER_REQUESTED_CORRECTION',
            title: `Manager sent back to student: ${t.title}`,
            body: note ?? '',
            subject: `Manager requested a student correction: ${t.title}`,
            content: (link) => ({
              greeting: `Dear ${fullName(t.reviewer)},`,
              intro: `${actorName ?? 'The manager'} asked ${fullName(t.student)} to correct this task further. It will come back to you after resubmission.`,
              details: [
                ['Task', t.title],
                ['Student', fullName(t.student)],
              ],
              sections: [
                { title: 'Manager remarks', text: note },
                { title: 'Mistakes found', items: mistakes },
              ],
              action: { label: 'Open the task', url: link },
            }),
          });
        }
        return;
      }

      case 'FORWARD': {
        if (t.status === TaskStatus.COMPLETED) return this.completed(tx, c, actorName, note);
        const submission = t.files.find((f) => f.kind === TaskFileKind.SUBMISSION);
        const corrected = t.files.find((f) => f.kind === TaskFileKind.CORRECTED);
        const managers = await this.managers(tx, t);
        await this.send(tx, c, managers, 'manager', {
          type: 'MANAGER_APPROVAL_REQUIRED',
          title: `Approval required: ${t.title}`,
          body: `${fullName(t.reviewer)} completed the review of ${fullName(t.student)}'s work.`,
          subject: `Manager approval required: ${t.title} (${fullName(t.student)})`,
          content: (link, r) => ({
            greeting: `Dear ${r.name ?? 'Manager'},`,
            intro:
              "The assigned staff member has completed the review of the following student's task.",
            details: [
              ['Student name', fullName(t.student)],
              ['Staff reviewer', fullName(t.reviewer)],
              ['Task', t.title],
              ['Department', t.department.name],
              ['Submission date', t.submittedAt ? this.date(c, t.submittedAt) : null],
              ['Staff review status', 'Completed'],
              [
                'Quality score',
                t.reviews[0]?.qualityScore ? `${t.reviews[0].qualityScore} / 5` : null,
              ],
            ],
            sections: [
              { title: 'Review summary', text: note },
              { title: 'Mistakes identified', items: mistakes },
              {
                title: 'Attachments (open them in the tracker)',
                items: [
                  ...(submission
                    ? [
                        `Original student submission: ${submission.fileName} (v${submission.version})`,
                      ]
                    : []),
                  ...(corrected
                    ? [
                        `Staff-reviewed and corrected file: ${corrected.fileName} (v${corrected.version})`,
                      ]
                    : []),
                ],
              },
              {
                title: 'Action required',
                text: 'Please review the corrected submission and approve it or return it for further correction through the Acharya Work Tracker.',
              },
            ],
            action: {
              label: 'Review and approve',
              url: link,
              note: 'You will be asked to sign in. Files are only available inside the tracker.',
            },
          }),
        });
        return;
      }

      case 'APPROVE':
        return this.completed(tx, c, actorName, note);

      case 'RETURN_TO_STAFF':
        await this.send(tx, c, [this.reviewer(t)], 'staff', {
          type: 'STAFF_CORRECTION_REQUIRED',
          title: `Returned by manager: ${t.title}`,
          body: note ?? 'The manager returned your review for correction.',
          subject: `Further correction required: ${t.title}`,
          content: (link) => ({
            greeting: `Dear ${fullName(t.reviewer)},`,
            intro: `${actorName ?? 'The manager'} has returned your review of ${fullName(t.student)}'s work for further correction.`,
            details: [
              ['Task', t.title],
              ['Student', fullName(t.student)],
              ['Department', t.department.name],
            ],
            sections: [
              { title: 'Manager remarks', text: note },
              { title: 'Mistakes found', items: mistakes },
            ],
            action: { label: 'Open the task', url: link },
          }),
        });
        return;

      case 'CANCEL':
        await this.send(tx, c, [this.student(t)], 'student', this.cancelled(c, actorName, note));
        await this.send(tx, c, [this.reviewer(t)], 'staff', this.cancelled(c, actorName, note));
        return;

      default:
        return; // START, START_REVIEW: nobody needs telling
    }
  }

  async onReassigned(tx: Tx, taskId: string, actorUserId: string, actorName: string | null) {
    const c = await this.ctx(tx, taskId, actorUserId);
    const t = c.task;
    await this.send(tx, c, [this.reviewer(t)], 'staff', {
      type: 'TASK_REASSIGNED',
      title: `You now review: ${t.title}`,
      body: `${actorName ?? 'A manager'} made you the reviewer of ${fullName(t.student)}'s task.`,
      subject: `You are now the reviewer: ${t.title}`,
      content: (link) => ({
        greeting: `Dear ${fullName(t.reviewer)},`,
        intro: `${actorName ?? 'A manager'} has made you the reviewer of this task.`,
        details: [
          ['Student', fullName(t.student)],
          ['Task', t.title],
          ['Status', t.status.toLowerCase().replace(/_/g, ' ')],
          ['Due', this.date(c, t.dueAt)],
        ],
        action: { label: 'Open the task', url: link },
      }),
    });
  }

  // ---------------------------------------------------------------- scheduler events

  async deadlineReminder(tx: Tx, taskId: string) {
    const c = await this.ctx(tx, taskId);
    const t = c.task;
    const msg = (who: 'student' | 'staff'): Message => ({
      type: 'DEADLINE_APPROACHING',
      title: `Due soon: ${t.title}`,
      body: `Due ${this.date(c, t.dueAt)} · ${t.status.toLowerCase().replace(/_/g, ' ')}`,
      subject: `Deadline reminder: ${t.title} is due ${this.date(c, t.dueAt)}`,
      content: (link, r) => ({
        greeting: `Dear ${r.name},`,
        intro:
          who === 'student'
            ? 'This is a reminder that your task is due soon.'
            : `A task of your student ${fullName(t.student)} is due soon.`,
        details: [
          ['Task', t.title],
          ['Student', who === 'staff' ? fullName(t.student) : null],
          ['Due', this.date(c, t.dueAt)],
          ['Status', t.status.toLowerCase().replace(/_/g, ' ')],
          ['Progress', `${t.progressPercent}%`],
        ],
        action: { label: 'Open the task', url: link },
      }),
    });
    await this.send(tx, c, [this.student(t)], 'student', msg('student'));
    await this.send(tx, c, [this.reviewer(t)], 'staff', msg('staff'));
  }

  async overdue(tx: Tx, taskId: string) {
    const c = await this.ctx(tx, taskId);
    const t = c.task;
    const msg: Message = {
      type: 'TASK_OVERDUE',
      title: `Overdue: ${t.title}`,
      body: `${fullName(t.student)} · was due ${this.date(c, t.dueAt)} · ${t.status.toLowerCase().replace(/_/g, ' ')}`,
      subject: `Overdue task: ${t.title} (${fullName(t.student)})`,
      content: (link, r) => ({
        greeting: `Dear ${r.name},`,
        intro: 'The following task has passed its deadline without being completed.',
        details: [
          ['Student', fullName(t.student)],
          ['Reviewer', fullName(t.reviewer)],
          ['Task', t.title],
          ['Department', t.department.name],
          ['Was due', this.date(c, t.dueAt)],
          ['Current stage', t.status.toLowerCase().replace(/_/g, ' ')],
        ],
        action: { label: 'Open the task', url: link },
      }),
    };
    await this.send(tx, c, [this.reviewer(t)], 'staff', msg);
    await this.send(tx, c, await this.managers(tx, t), 'manager', msg);
  }

  /** A review or approval has waited too long: tell the manager (or administrators for approvals) */
  async escalate(tx: Tx, taskId: string, hours: number) {
    const c = await this.ctx(tx, taskId);
    const t = c.task;
    const atApproval = t.status === TaskStatus.MANAGER_REVIEW;
    const to = atApproval ? await this.admins(tx) : await this.managers(tx, t);
    await this.send(tx, c, to, 'manager', {
      type: 'REVIEW_ESCALATED',
      title: `${atApproval ? 'Approval' : 'Review'} pending over ${hours} h: ${t.title}`,
      body: atApproval
        ? `Waiting for ${fullName(t.manager) ?? 'a manager'} to approve.`
        : `Waiting for ${fullName(t.reviewer)} to review ${fullName(t.student)}'s work.`,
      subject: `Escalation: ${atApproval ? 'approval' : 'review'} pending for ${t.title}`,
      content: (link, r) => ({
        greeting: `Dear ${r.name},`,
        intro: atApproval
          ? `This task has been waiting for manager approval for more than ${hours} hours.`
          : `This student submission has been waiting for staff review for more than ${hours} hours.`,
        details: [
          ['Student', fullName(t.student)],
          ['Reviewer', fullName(t.reviewer)],
          ['Manager', fullName(t.manager)],
          ['Task', t.title],
          ['Stage', t.status.toLowerCase().replace(/_/g, ' ')],
          ['Due', this.date(c, t.dueAt)],
        ],
        action: { label: 'Open the task', url: link },
      }),
    });
  }

  // ---------------------------------------------------------------- helpers

  private async completed(tx: Tx, c: Ctx, actorName: string | null, note?: string | null) {
    const t = c.task;
    const msg: Message = {
      type: 'TASK_COMPLETED',
      title: `Completed: ${t.title}`,
      body: `Approved${actorName ? ` by ${actorName}` : ''}.`,
      subject: `Task completed: ${t.title}`,
      content: (link, r) => ({
        greeting: `Dear ${r.name},`,
        intro: `The task has been approved${actorName ? ` by ${actorName}` : ''} and is now complete.`,
        details: [
          ['Task', t.title],
          ['Student', fullName(t.student)],
          ['Department', t.department.name],
          ['Corrections', String(t.correctionCount)],
        ],
        sections: [{ title: 'Approval note', text: note }],
        action: { label: 'See the final work', url: link },
      }),
    };
    await this.send(tx, c, [this.student(t)], 'student', msg);
    await this.send(tx, c, [this.reviewer(t)], 'staff', msg);
  }

  private cancelled(c: Ctx, actorName: string | null, note?: string | null): Message {
    const t = c.task;
    return {
      type: 'TASK_CANCELLED',
      title: `Cancelled: ${t.title}`,
      body: note ?? 'This task was cancelled.',
      subject: `Task cancelled: ${t.title}`,
      content: (link, r) => ({
        greeting: `Dear ${r.name},`,
        intro: `${actorName ?? 'Someone'} cancelled this task. No further work is needed.`,
        details: [
          ['Task', t.title],
          ['Student', fullName(t.student)],
        ],
        sections: [{ title: 'Reason', text: note }],
        action: { label: 'Open the task', url: link },
      }),
    };
  }

  private async ctx(tx: Tx, taskId: string, actorUserId?: string): Promise<Ctx> {
    const [task, values, emailsOn] = await Promise.all([
      tx.workTask.findUniqueOrThrow({ where: { id: taskId }, include: TASK_FOR_MESSAGES }),
      this.settings.values().catch(() => null),
      this.notifications.emailsOn(),
    ]);
    return {
      task,
      tz: values?.timezone || 'Asia/Kolkata',
      institute: values?.instituteName || 'Acharya Professional Accountants',
      emailsOn,
      actorUserId,
    };
  }

  private student(t: MessageTask): Recipient {
    return {
      userId: t.student.user.id,
      email: t.student.user.email,
      name: fullName(t.student),
      status: t.student.user.status,
    };
  }

  private reviewer(t: MessageTask): Recipient {
    return {
      userId: t.reviewer.user.id,
      email: t.reviewer.user.email,
      name: fullName(t.reviewer),
      status: t.reviewer.user.status,
    };
  }

  /** The task's manager, or every active manager when none is on record */
  private async managers(tx: Tx, t: MessageTask): Promise<Recipient[]> {
    if (t.manager) {
      return [
        {
          userId: t.manager.user.id,
          email: t.manager.user.email,
          name: fullName(t.manager),
          status: t.manager.user.status,
        },
      ];
    }
    const rows = await tx.user.findMany({
      where: { role: UserRole.MANAGER, status: UserStatus.ACTIVE },
      select: {
        id: true,
        email: true,
        status: true,
        staffProfile: { select: { firstName: true, lastName: true } },
      },
    });
    return rows.map((u) => ({
      userId: u.id,
      email: u.email,
      name: fullName(u.staffProfile),
      status: u.status,
    }));
  }

  private async admins(tx: Tx): Promise<Recipient[]> {
    const rows = await tx.user.findMany({
      where: {
        role: { in: [UserRole.ADMINISTRATOR, UserRole.SUPER_ADMIN] },
        status: UserStatus.ACTIVE,
      },
      select: { id: true, email: true, status: true },
    });
    return rows.map((u) => ({
      userId: u.id,
      email: u.email,
      name: 'Administrator',
      status: u.status,
    }));
  }

  private mistakes(t: MessageTask): string[] {
    const list =
      (t.reviews[0]?.mistakes as unknown as Array<{ description: string; severity: string }>) ?? [];
    return list.map((m) => `${m.severity === 'MAJOR' ? 'Major' : 'Minor'}: ${m.description}`);
  }

  private date(c: Ctx, d: Date): string {
    try {
      return new Intl.DateTimeFormat('en-IN', {
        timeZone: c.tz,
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      }).format(d);
    } catch {
      return d.toISOString();
    }
  }

  private path(audience: Audience, taskId: string) {
    return audience === 'student'
      ? `/student/tasks/${taskId}`
      : audience === 'manager'
        ? `/staff/approvals/${taskId}`
        : `/staff/tasks/${taskId}`;
  }

  private async send(tx: Tx, c: Ctx, recipients: Recipient[], audience: Audience, m: Message) {
    const to = recipients.filter((r) => r && r.userId !== c.actorUserId);
    if (to.length === 0) return;
    const link = this.path(audience, c.task.id);
    const url = `${this.notifications.appUrl}${link}`;
    for (const r of to) {
      const { html, text } = renderEmail(m.content(url, r), c.institute);
      await this.notifications.notify(
        tx,
        [r],
        {
          type: m.type,
          title: m.title,
          body: m.body,
          link,
          taskId: c.task.id,
          email: { subject: m.subject, html, text },
        },
        c.emailsOn
      );
    }
  }
}

type Audience = 'student' | 'staff' | 'manager';

interface Message {
  type: string;
  title: string;
  body: string;
  subject: string;
  content: (link: string, recipient: Recipient) => EmailContent;
}
