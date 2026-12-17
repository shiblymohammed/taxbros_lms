import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { Prisma, TaskStatus, UserRole, UserStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { SettingsService } from '../../settings/settings.service';
import { isAdminRole } from '../../auth/role-helpers';
import { todayInTimezone, minutesOfDayInTimezone } from '../../common/dates/institute-dates';
import { NotificationsService, type Recipient } from '../../notifications/notifications.service';
import { renderEmail } from '../../notifications/email-template';
import { parseTime } from '../../settings/settings.definitions';
import type { TrackerUser } from '../task-access';
import {
  computeReport,
  type RStaff,
  type RStudent,
  type RTask,
  type WorkReport,
} from './report-metrics';

type Named = { firstName: string; lastName: string } | null | undefined;
const fullName = (p: Named) => (p ? `${p.firstName} ${p.lastName}`.trim() : '');
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_DAYS = 366;
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// ---------------------------------------------------------------- time-zone helpers

function tzOffsetMs(tz: string, at: Date): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(at);
  const g = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return (
    Date.UTC(g('year'), g('month') - 1, g('day'), g('hour'), g('minute'), g('second')) -
    at.getTime()
  );
}

/** Midnight of a YYYY-MM-DD date in the institute time zone, as an instant */
export function startOfDayInTz(date: string, tz: string): Date {
  const [y, m, d] = date.split('-').map(Number);
  const guess = Date.UTC(y, m - 1, d);
  let t = guess - tzOffsetMs(tz, new Date(guess));
  const again = guess - tzOffsetMs(tz, new Date(t)); // DST edge
  if (again !== t) t = again;
  return new Date(t);
}

export function addDays(date: string, n: number): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

function daysBetween(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to && out.length <= MAX_DAYS; d = addDays(d, 1)) out.push(d);
  return out;
}

export interface ReportRange {
  from: string; // inclusive, YYYY-MM-DD
  to: string; // inclusive
}

/**
 * Work tracker reports: performance of students, staff and managers over a date range, scoped by
 * role (staff: their students and their own reviews; managers: their team; administrators: all).
 * Also sends the end-of-day report to managers and administrators.
 */
@Injectable()
export class WorkReportsService {
  private readonly logger = new Logger('WorkReports');

  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
    private readonly notifications: NotificationsService
  ) {}

  async report(user: TrackerUser, q: Partial<ReportRange>) {
    const values = await this.settings.values();
    const tz = values.timezone;
    const today = todayInTimezone(tz);
    const to = q.to || today;
    const from = q.from || addDays(to, -29);
    if (!DATE_RE.test(from) || !DATE_RE.test(to))
      throw new BadRequestException('Dates must look like 2026-11-30');
    if (from > to) throw new BadRequestException('The start date is after the end date');
    if (daysBetween(from, to).length > MAX_DAYS)
      throw new BadRequestException('Pick a range of at most a year');
    const data = await this.build(
      user,
      { from, to },
      tz,
      Number(values.reviewEscalationHours) || 48
    );
    return {
      range: { from, to, timezone: tz },
      scope: this.scopeName(user),
      generatedAt: new Date(),
      ...data,
    };
  }

  private scopeName(user: TrackerUser) {
    if (user.role === UserRole.STUDENT) return 'self';
    return isAdminRole(user.role) ? 'institute' : user.role === UserRole.MANAGER ? 'team' : 'mine';
  }

  /** Staff ids in the user's scope: null for everyone (admins); see SupervisionService.teamStaffIds */
  private async teamIds(user: TrackerUser): Promise<string[] | null> {
    if (isAdminRole(user.role)) return null;
    if (user.role === UserRole.STUDENT) return [];
    if (user.role !== UserRole.MANAGER) return user.staffId ? [user.staffId] : [];
    const me = user.staffId ?? '__none__';
    const rows = await this.prisma.staff.findMany({
      where: {
        OR: [{ id: me }, { managerId: me }, { managerId: null, user: { role: UserRole.STAFF } }],
      },
      select: { id: true },
    });
    return rows.map((r) => r.id);
  }

  private async build(
    user: TrackerUser,
    range: ReportRange,
    tz: string,
    escalationHours: number
  ): Promise<WorkReport> {
    const fromAt = startOfDayInTz(range.from, tz);
    const toAt = startOfDayInTz(addDays(range.to, 1), tz);
    const admin = isAdminRole(user.role);
    const student = user.role === UserRole.STUDENT;
    const meStaff = user.staffId ?? '__none__';
    const teamIds = await this.teamIds(user);

    // Who is in scope
    const staffRows = await this.prisma.staff.findMany({
      where: {
        user: {
          role: { in: [UserRole.STAFF, UserRole.MANAGER] },
          status: { not: UserStatus.INACTIVE },
        },
        ...(teamIds && { id: { in: teamIds } }),
      },
      select: {
        id: true,
        userId: true,
        staffId: true,
        firstName: true,
        lastName: true,
        user: { select: { role: true } },
        manager: { select: { firstName: true, lastName: true } },
        _count: { select: { supervisedStudents: true } },
      },
      orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
    });
    const toStaff = (s: (typeof staffRows)[number]): RStaff => ({
      id: s.id,
      userId: s.userId,
      name: fullName(s),
      code: s.staffId,
      role: s.user.role === UserRole.MANAGER ? 'MANAGER' : 'STAFF',
      managerName: fullName(s.manager) || null,
      studentsSupervised: s._count.supervisedStudents,
    });

    const taskScope: Prisma.WorkTaskWhereInput = admin
      ? {}
      : student
        ? { studentId: user.studentId ?? '__none__' }
        : user.role === UserRole.MANAGER
          ? {
              OR: [
                { reviewerStaffId: { in: teamIds ?? [] } },
                { assigneeStaffId: { in: teamIds ?? [] } },
                { managerStaffId: meStaff },
              ],
            }
          : {
              OR: [
                { reviewerStaffId: meStaff },
                { assigneeStaffId: meStaff },
                { assignedByUserId: user.userId },
              ],
            };

    const tasks = await this.prisma.workTask.findMany({
      where: {
        AND: [
          taskScope,
          { createdAt: { lt: toAt } },
          {
            OR: [
              {
                status: {
                  notIn: [TaskStatus.COMPLETED, TaskStatus.CANCELLED, TaskStatus.APPROVED],
                },
              },
              { updatedAt: { gte: fromAt } },
            ],
          },
        ],
      },
      include: {
        department: { select: { name: true } },
        events: { select: { action: true, createdAt: true, actorUserId: true } },
        reviews: {
          select: {
            reviewerUserId: true,
            stage: true,
            outcome: true,
            qualityScore: true,
            mistakes: true,
            createdAt: true,
          },
        },
      },
      take: 20_000,
    });

    const studentIds = new Set(
      tasks.map((t) => t.studentId).filter((id): id is string => typeof id === 'string')
    );
    const studentRows = await this.prisma.student.findMany({
      where: {
        user: { status: { not: UserStatus.INACTIVE } },
        ...(student
          ? { id: user.studentId ?? '__none__' }
          : {
              OR: [
                { id: { in: [...studentIds] } },
                teamIds
                  ? { primarySupervisorId: { in: teamIds } }
                  : { primarySupervisorId: { not: null } },
              ],
            }),
      },
      select: {
        id: true,
        userId: true,
        admissionId: true,
        firstName: true,
        lastName: true,
        primarySupervisor: { select: { firstName: true, lastName: true } },
      },
      orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
    });

    // Attendance over the same dates (class registers)
    const attendance = await this.prisma.studentAttendance.findMany({
      where: {
        studentId: { in: studentRows.map((s) => s.id) },
        register: {
          attendanceDate: {
            gte: new Date(`${range.from}T00:00:00Z`),
            lte: new Date(`${range.to}T00:00:00Z`),
          },
        },
      },
      select: { studentId: true, status: true },
    });
    const att = new Map<string, { present: number; total: number }>();
    for (const a of attendance) {
      const row = att.get(a.studentId) ?? { present: 0, total: 0 };
      row.total++;
      if (a.status !== 'ABSENT') row.present++;
      att.set(a.studentId, row);
    }

    const rTasks: RTask[] = tasks.map((t) => ({
      id: t.id,
      title: t.title,
      status: t.status,
      priority: t.priority,
      departmentId: t.departmentId,
      departmentName: t.department.name,
      studentId: t.studentId,
      reviewerStaffId: t.reviewerStaffId,
      managerStaffId: t.managerStaffId,
      assignedByUserId: t.assignedByUserId,
      dueAt: t.dueAt,
      createdAt: t.createdAt,
      completedAt: t.completedAt,
      correctionCount: t.correctionCount,
      events: t.events,
      reviews: t.reviews.map((r) => ({
        reviewerUserId: r.reviewerUserId,
        stage: r.stage,
        outcome: r.outcome,
        qualityScore: r.qualityScore,
        mistakesCount: Array.isArray(r.mistakes) ? r.mistakes.length : 0,
        createdAt: r.createdAt,
      })),
    }));

    const students: RStudent[] = studentRows.map((s) => ({
      id: s.id,
      userId: s.userId,
      name: fullName(s),
      code: s.admissionId,
      supervisorName: fullName(s.primarySupervisor) || null,
      attendance: att.get(s.id) ?? null,
    }));
    const staff = staffRows.map(toStaff);
    const managers = admin
      ? staff.filter((s) => s.role === 'MANAGER')
      : user.role === UserRole.MANAGER
        ? staff.filter((s) => s.id === meStaff)
        : [];

    return computeReport({
      from: fromAt,
      to: toAt,
      now: new Date(),
      dayKey: (d) => todayInTimezone(tz, d),
      days: daysBetween(range.from, range.to),
      escalationHours,
      tasks: rTasks,
      students,
      staff,
      managers,
    });
  }

  // ---------------------------------------------------------------- daily report

  /**
   * Called by the scheduler. Sends today's report once, after dailyReportTime on dailyReportDays.
   * Returns true when it sent.
   */
  async maybeSendDaily(now: Date = new Date()): Promise<boolean> {
    const v = await this.settings.values();
    if (v.dailyReportTime === 'off') return false;
    const at = parseTime(v.dailyReportTime);
    if (at === null) return false;
    const tz = v.timezone;
    const today = todayInTimezone(tz, now);
    const weekday = WEEKDAYS[new Date(`${today}T12:00:00Z`).getUTCDay()];
    const days = v.dailyReportDays.split(',').map((d) => d.trim());
    if (!days.includes(weekday)) return false;
    if (minutesOfDayInTimezone(tz, now) < at) return false;
    return this.sendDaily(today, false);
  }

  /** Build and send the report for one day to every active manager and administrator */
  async sendDaily(date?: string, force = false): Promise<boolean> {
    const v = await this.settings.values();
    const tz = v.timezone;
    const day = date ?? todayInTimezone(tz);
    const key = `daily-report:${day}`;
    if (force) {
      await this.prisma.scheduledJobRun.deleteMany({ where: { key } });
    }
    try {
      await this.prisma.scheduledJobRun.create({ data: { key } });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') return false; // already sent
      throw err;
    }

    try {
      const report = await this.build(
        { userId: 'system', role: UserRole.SUPER_ADMIN },
        { from: day, to: day },
        tz,
        Number(v.reviewEscalationHours) || 48
      );
      const recipients = await this.prisma.user.findMany({
        where: {
          role: { in: [UserRole.MANAGER, UserRole.ADMINISTRATOR, UserRole.SUPER_ADMIN] },
          status: UserStatus.ACTIVE,
        },
        select: {
          id: true,
          email: true,
          role: true,
          staffProfile: { select: { firstName: true, lastName: true } },
        },
      });
      const prettyDate = new Intl.DateTimeFormat('en-IN', {
        timeZone: 'UTC',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(new Date(`${day}T00:00:00Z`));
      const o = report.overview;
      const staffLines = report.staff
        .filter((s) => s.reviewsCompleted || s.pendingReviews)
        .map(
          (s) => `${s.name}: ${s.reviewsCompleted} review(s) today, ${s.pendingReviews} pending`
        );
      const actions = [
        ...(o.awaitingApproval
          ? [`Review ${o.awaitingApproval} completed staff review(s) awaiting approval.`]
          : []),
        ...(o.overdue ? [`Follow up on ${o.overdue} overdue task(s).`] : []),
        ...(o.pendingCorrections
          ? [`Check ${o.pendingCorrections} pending student correction(s).`]
          : []),
      ];
      const emailsOn = await this.notifications.emailsOn();
      const link = `/staff/reports?from=${day}&to=${day}`;
      await this.prisma.$transaction(async (tx) => {
        for (const u of recipients) {
          const name = fullName(u.staffProfile) || 'Administrator';
          const { html, text } = renderEmail(
            {
              greeting: `Dear ${name},`,
              intro: `Here is the Acharya daily work report for ${prettyDate}.`,
              details: [
                ['Tasks assigned', String(o.assigned)],
                ['Tasks completed', String(o.completed)],
                ['Under review (now)', String(o.underReview)],
                ['Overdue (now)', String(o.overdue)],
                ['Returned for correction', String(o.returned)],
                ['Average quality score', o.avgQuality === null ? null : `${o.avgQuality} / 5`],
              ],
              sections: [
                {
                  title: 'Staff-wise summary',
                  items: staffLines.length ? staffLines : ['No reviews today.'],
                },
                {
                  title: 'Manager action required',
                  items: actions.length ? actions : ['Nothing waiting. 🎉'],
                },
              ],
              action: { label: 'Open the full report', url: `${this.notifications.appUrl}${link}` },
            },
            v.instituteName
          );
          const r: Recipient = { userId: u.id, email: u.email, name };
          await this.notifications.notify(
            tx,
            [r],
            {
              type: 'DAILY_REPORT',
              title: `Daily work report · ${prettyDate}`,
              body: `${o.assigned} assigned · ${o.completed} completed · ${o.underReview} under review · ${o.overdue} overdue`,
              link,
              email: { subject: `Acharya daily work report – ${prettyDate}`, html, text },
            },
            emailsOn
          );
        }
      });
      this.logger.log(`Daily report for ${day} sent to ${recipients.length} people`);
      return true;
    } catch (err) {
      // Let a later run try again
      await this.prisma.scheduledJobRun.deleteMany({ where: { key } }).catch(() => undefined);
      throw err;
    }
  }
}
