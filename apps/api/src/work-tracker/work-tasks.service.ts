import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, ReviewStage, TaskFileKind, TaskStatus, UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { isAdminRole } from '../auth/role-helpers';
import {
  ACTION_RULES,
  CLOSED_STATUSES,
  TransitionError,
  availableActions,
  isOverdue,
  transition,
} from './task-workflow';
import {
  REVIEW_QUEUE,
  STUDENT_QUEUE,
  actorsFor,
  visibleTasksWhere,
  type TrackerUser,
} from './task-access';
import { SupervisionService } from './supervision.service';
import { TaskFilesService, uploadableKinds } from './task-files.service';
import { TaskActivityService } from './task-activity.service';
import { TaskNotifierService } from './task-notifier.service';
import { CreateWorkTaskDto, ListWorkTasksQueryDto, TaskActionDto, UpdateProgressDto } from './dto';

type Named = { firstName: string; lastName: string } | null | undefined;
const fullName = (p: Named) => (p ? `${p.firstName} ${p.lastName}`.trim() : null);

const LIST_INCLUDE = {
  department: { select: { id: true, name: true, code: true } },
  student: { select: { id: true, admissionId: true, firstName: true, lastName: true } },
  assigneeStaff: {
    select: { id: true, staffId: true, firstName: true, lastName: true, designation: true },
  },
  reviewer: { select: { id: true, firstName: true, lastName: true } },
  manager: { select: { id: true, firstName: true, lastName: true } },
} satisfies Prisma.WorkTaskInclude;

/** Actions that record a review (decisions by the reviewer or manager) */
const REVIEW_DECISIONS: string[] = [
  'RETURN_TO_STUDENT',
  'FORWARD',
  'APPROVE',
  'RETURN_TO_STAFF',
  'REQUEST_STUDENT_CORRECTION',
];

type TaskWithParties = Prisma.WorkTaskGetPayload<{ include: typeof LIST_INCLUDE }>;

/**
 * Acharya work tracker tasks: assignment, the review workflow and the activity log.
 * Every status change goes through task-workflow.ts and is written to task_events.
 */
@Injectable()
export class WorkTasksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly supervision: SupervisionService,
    private readonly files: TaskFilesService,
    private readonly activity: TaskActivityService,
    private readonly notifier: TaskNotifierService
  ) {}

  private async actorName(userId: string): Promise<string | null> {
    return (await this.userNames([userId])).get(userId) ?? null;
  }

  // ------------------------------------------------------------------ create

  async create(user: TrackerUser, dto: CreateWorkTaskDto) {
    if (user.role === UserRole.STUDENT) {
      throw new ForbiddenException('Students cannot assign work tasks');
    }

    const due = new Date(dto.dueAt);
    if (Number.isNaN(due.getTime())) throw new BadRequestException('Enter a valid due date');

    const hasStudent = !!dto.studentId;
    const hasStaff = !!dto.assigneeStaffId;
    if (hasStudent === hasStaff) {
      throw new BadRequestException('Pick either a student or a staff member to assign the task');
    }

    const department = await this.prisma.department.findUnique({ where: { id: dto.departmentId } });
    if (!department || !department.isActive)
      throw new BadRequestException('Pick an active department');

    const assignerName = await this.actorName(user.userId);

    if (dto.assigneeStaffId) {
      if (!isAdminRole(user.role) && user.role !== UserRole.MANAGER) {
        throw new ForbiddenException('Only managers and administrators can assign work to staff');
      }
      const assignee = await this.prisma.staff.findUnique({
        where: { id: dto.assigneeStaffId },
        select: { id: true, managerId: true, user: { select: { role: true, status: true } } },
      });
      if (!assignee || assignee.user.status === 'INACTIVE') {
        throw new NotFoundException('Staff member not found');
      }
      if (assignee.user.role !== UserRole.STAFF && assignee.user.role !== UserRole.MANAGER) {
        throw new BadRequestException('Tasks can only be assigned to active staff or managers');
      }
      if (!(await this.supervision.canAssignToStaff(user, assignee.id))) {
        throw new ForbiddenException('You can only assign work to staff members in your team');
      }
      const managerStaffId =
        assignee.managerId ?? (user.role === UserRole.MANAGER ? (user.staffId ?? null) : null);

      const task = await this.prisma.$transaction(async (tx) => {
        const created = await tx.workTask.create({
          data: {
            title: dto.title.trim(),
            instructions: dto.instructions.trim(),
            departmentId: department.id,
            priority: dto.priority,
            studentId: null,
            assigneeStaffId: assignee.id,
            assignedByUserId: user.userId,
            reviewerStaffId: null,
            managerStaffId,
            dueAt: due,
            requiresManagerApproval: true,
          },
        });
        await tx.taskEvent.create({
          data: {
            taskId: created.id,
            actorUserId: user.userId,
            actorRole: user.role as UserRole,
            action: 'CREATED',
            toStatus: TaskStatus.ASSIGNED,
          },
        });
        await this.notifier.onCreated(tx, created.id, user.userId, assignerName);
        return created;
      });
      return this.get(user, task.id);
    }

    const student = await this.prisma.student.findUnique({
      where: { id: dto.studentId! },
      select: { id: true, primarySupervisorId: true },
    });
    if (!student) throw new NotFoundException('Student not found');

    if (!(await this.supervision.canAssignTo(user, student.id))) {
      throw new ForbiddenException(
        user.role === UserRole.STAFF
          ? 'You can only assign work to students you supervise'
          : 'You can only assign work to students in your team'
      );
    }

    // Staff always review what they assign; managers and admins may choose, else the student's supervisor
    const reviewerStaffId =
      user.role === UserRole.STAFF
        ? user.staffId
        : (dto.reviewerStaffId ?? student.primarySupervisorId ?? user.staffId);
    if (!reviewerStaffId) {
      throw new BadRequestException(
        'This student has no supervisor yet. Assign one under Supervision, or pick a reviewer.'
      );
    }
    const reviewer = await this.prisma.staff.findUnique({
      where: { id: reviewerStaffId },
      select: { id: true, managerId: true, user: { select: { role: true } } },
    });
    if (
      !reviewer ||
      (reviewer.user.role !== UserRole.STAFF && reviewer.user.role !== UserRole.MANAGER)
    ) {
      throw new BadRequestException('The reviewer must be a staff member or manager');
    }

    const task = await this.prisma.$transaction(async (tx) => {
      const created = await tx.workTask.create({
        data: {
          title: dto.title.trim(),
          instructions: dto.instructions.trim(),
          departmentId: department.id,
          priority: dto.priority,
          studentId: student.id,
          assigneeStaffId: null,
          assignedByUserId: user.userId,
          reviewerStaffId: reviewer.id,
          managerStaffId: reviewer.managerId,
          dueAt: due,
          requiresManagerApproval: department.managerApprovalRequired,
        },
      });
      await tx.taskEvent.create({
        data: {
          taskId: created.id,
          actorUserId: user.userId,
          actorRole: user.role as UserRole,
          action: 'CREATED',
          toStatus: TaskStatus.ASSIGNED,
        },
      });
      await this.notifier.onCreated(tx, created.id, user.userId, assignerName);
      return created;
    });
    return this.get(user, task.id);
  }

  // ------------------------------------------------------------------ read

  async list(user: TrackerUser, q: ListWorkTasksQueryDto) {
    const page = q.page ?? 1;
    const limit = q.limit ?? 20;
    const where = this.listWhere(user, q);
    const [rows, total] = await Promise.all([
      this.prisma.workTask.findMany({
        where,
        include: LIST_INCLUDE,
        orderBy: [{ dueAt: 'asc' }, { createdAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.workTask.count({ where }),
    ]);
    return { items: rows.map((t) => this.toListItem(t)), total, page, limit };
  }

  /** Headline counts for the signed-in user's dashboards */
  async summary(user: TrackerUser) {
    const scope = visibleTasksWhere(user);
    const now = new Date();
    const count = (extra: Prisma.WorkTaskWhereInput) =>
      this.prisma.workTask.count({ where: { AND: [scope, extra] } });

    const waitingOnMe: Prisma.WorkTaskWhereInput =
      user.role === UserRole.STUDENT
        ? { status: { in: STUDENT_QUEUE } }
        : user.role === UserRole.STAFF
          ? {
              OR: [
                { reviewerStaffId: user.staffId ?? '__none__', status: { in: REVIEW_QUEUE } },
                { assigneeStaffId: user.staffId ?? '__none__', status: { in: STUDENT_QUEUE } },
              ],
            }
          : user.role === UserRole.MANAGER
            ? {
                OR: [
                  {
                    status: TaskStatus.MANAGER_REVIEW,
                    OR: [{ managerStaffId: user.staffId }, { managerStaffId: null }],
                  },
                  { reviewerStaffId: user.staffId ?? '__none__', status: { in: REVIEW_QUEUE } },
                  { assigneeStaffId: user.staffId ?? '__none__', status: { in: STUDENT_QUEUE } },
                ],
              }
            : { status: { in: [...REVIEW_QUEUE, TaskStatus.MANAGER_REVIEW] } };

    const [total, completed, open, corrections, waiting, overdue, awaitingApproval] =
      await Promise.all([
        count({}),
        count({ status: TaskStatus.COMPLETED }),
        count({ status: { notIn: CLOSED_STATUSES } }),
        count({ status: TaskStatus.STUDENT_CORRECTION }),
        count(waitingOnMe),
        count({ status: { notIn: CLOSED_STATUSES }, dueAt: { lt: now } }),
        count({ status: TaskStatus.MANAGER_REVIEW }),
      ]);
    // Dashboard figures from the specification (staff: students, tasks assigned, reviewed;
    // manager: staff members, approved)
    const team = await this.supervision.teamStaffIds(user);
    const [assignedByMe, reviewedTasks, approvedByMe, staffMembers, studentsSupervised] =
      await Promise.all([
        this.prisma.workTask.count({ where: { assignedByUserId: user.userId } }),
        this.prisma.taskReview.findMany({
          where: { reviewerUserId: user.userId, stage: 'STAFF' },
          distinct: ['taskId'],
          select: { taskId: true },
        }),
        this.prisma.taskReview.count({
          where: { reviewerUserId: user.userId, outcome: 'APPROVE' },
        }),
        user.role === UserRole.STUDENT
          ? Promise.resolve(0)
          : this.prisma.staff.count({
              where: {
                user: {
                  role: { in: [UserRole.STAFF, UserRole.MANAGER] },
                  status: { not: 'INACTIVE' },
                },
                ...(team && { id: { in: team.filter((id) => id !== user.staffId) } }),
              },
            }),
        user.role === UserRole.STUDENT
          ? Promise.resolve(0)
          : this.prisma.student.count({
              where: team
                ? { primarySupervisorId: { in: team } }
                : { primarySupervisorId: { not: null } },
            }),
      ]);

    return {
      total,
      completed,
      open,
      corrections,
      waitingOnMe: waiting,
      overdue,
      awaitingApproval,
      assignedByMe,
      reviewedByMe: reviewedTasks.length,
      approvedByMe,
      staffMembers,
      studentsSupervised,
    };
  }

  async get(user: TrackerUser, id: string) {
    const task = await this.prisma.workTask.findFirst({
      where: { AND: [{ id }, visibleTasksWhere(user)] },
      include: {
        ...LIST_INCLUDE,
        events: { orderBy: { createdAt: 'asc' } },
        files: { orderBy: [{ kind: 'asc' }, { version: 'desc' }] },
        reviews: { orderBy: { createdAt: 'asc' } },
        comments: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!task) throw new NotFoundException('Task not found');

    const actorIds = [
      ...new Set([
        task.assignedByUserId,
        ...task.events.map((e) => e.actorUserId),
        ...task.files.map((f) => f.uploadedByUserId),
        ...task.reviews.map((r) => r.reviewerUserId),
        ...task.comments.map((c) => c.authorUserId),
      ]),
    ];
    const actors = actorsFor(user, task);
    const [names, deletable, time] = await Promise.all([
      this.userNames(actorIds),
      this.files.deletableIds(user, task, task.files),
      this.activity.timeSummary(user, task.id),
    ]);

    return {
      files: task.files.map((f) => ({
        id: f.id,
        kind: f.kind,
        version: f.version,
        fileName: f.fileName,
        mimeType: f.mimeType,
        size: f.size,
        createdAt: f.createdAt,
        uploadedByRole: f.uploadedByRole,
        uploadedByName: names.get(f.uploadedByUserId) ?? null,
        canDelete: deletable.includes(f.id),
      })),
      uploadableKinds: uploadableKinds(actors, task.status),
      hasSubmissionFile: task.files.some((f) => f.kind === TaskFileKind.SUBMISSION),
      reviews: task.reviews.map((r) => ({
        id: r.id,
        stage: r.stage,
        outcome: r.outcome,
        remarks: r.remarks,
        mistakes: (r.mistakes as unknown as Array<{ description: string; severity: string }>) ?? [],
        qualityScore: r.qualityScore,
        timeSpentMinutes: r.timeSpentMinutes,
        createdAt: r.createdAt,
        reviewerName: names.get(r.reviewerUserId) ?? null,
      })),
      comments: task.comments.map((c) => ({
        id: c.id,
        body: c.body,
        createdAt: c.createdAt,
        authorRole: c.authorRole,
        authorName: names.get(c.authorUserId) ?? null,
        mine: c.authorUserId === user.userId,
      })),
      time,
      canTrackTime: actors.length > 0 && !CLOSED_STATUSES.includes(task.status),
      ...this.toListItem(task),
      instructions: task.instructions,
      assignedBy: { id: task.assignedByUserId, name: names.get(task.assignedByUserId) ?? null },
      submittedAt: task.submittedAt,
      reviewedAt: task.reviewedAt,
      approvedAt: task.approvedAt,
      completedAt: task.completedAt,
      updatedAt: task.updatedAt,
      events: task.events.map((e) => ({
        id: e.id,
        action: e.action,
        fromStatus: e.fromStatus,
        toStatus: e.toStatus,
        note: e.note,
        createdAt: e.createdAt,
        actorRole: e.actorRole,
        actorName: names.get(e.actorUserId) ?? null,
      })),
      myRoles: actors,
      availableActions: availableActions(task.status, actors, !task.studentId && !!task.assigneeStaffId),
      canUpdateProgress:
        actors.includes('STUDENT') &&
        (task.status === TaskStatus.ASSIGNED ||
          task.status === TaskStatus.IN_PROGRESS ||
          task.status === TaskStatus.STUDENT_CORRECTION),
    };
  }

  // ------------------------------------------------------------------ change

  async act(user: TrackerUser, id: string, dto: TaskActionDto) {
    const task = await this.prisma.workTask.findFirst({
      where: { AND: [{ id }, visibleTasksWhere(user)] },
    });
    if (!task) throw new NotFoundException('Task not found');

    const rule = ACTION_RULES[dto.action];
    if (!actorsFor(user, task).includes(rule.actor)) {
      throw new ForbiddenException("You can't do that on this task");
    }

    let result;
    const isStaffTask = !task.studentId && !!task.assigneeStaffId;
    try {
      result = transition({
        action: dto.action,
        status: task.status,
        requiresManagerApproval: task.requiresManagerApproval,
        isStaffTask,
        note: dto.note,
      });
    } catch (err) {
      if (err instanceof TransitionError) {
        throw new BadRequestException({ code: err.code, message: err.message });
      }
      throw err;
    }

    // The student hands in at least one file
    if (dto.action === 'SUBMIT') {
      const files = await this.prisma.taskFile.count({
        where: { taskId: id, kind: TaskFileKind.SUBMISSION },
      });
      if (files === 0) {
        throw new BadRequestException({
          code: 'NO_SUBMISSION_FILE',
          message: 'Upload your work (Excel, PDF or other file) before submitting',
        });
      }
    }

    // Reviewer and manager decisions are kept as reviews (remarks, mistakes, score, time)
    const reviewStage: ReviewStage | null = REVIEW_DECISIONS.includes(dto.action)
      ? rule.actor === 'MANAGER'
        ? ReviewStage.MANAGER
        : ReviewStage.STAFF
      : null;

    const now = new Date();
    const data: Prisma.WorkTaskUpdateManyMutationInput = { status: result.to };
    if (dto.action === 'SUBMIT') data.submittedAt = now;
    if (dto.action === 'FORWARD') data.reviewedAt = now;
    if (result.path.includes(TaskStatus.APPROVED)) data.approvedAt = now;
    if (result.to === TaskStatus.COMPLETED) data.completedAt = now;
    if (result.countsAsCorrection) data.correctionCount = { increment: 1 };
    // A new stage may escalate again if it gets stuck
    data.escalatedAt = null;

    const actorName = await this.actorName(user.userId);
    await this.prisma.$transaction(async (tx) => {
      // Only move the task if nobody changed it meanwhile
      const moved = await tx.workTask.updateMany({ where: { id, status: task.status }, data });
      if (moved.count === 0) {
        throw new ConflictException(
          'This task was just updated by someone else. Reload and try again.'
        );
      }
      let from: TaskStatus = task.status;
      for (const [i, to] of result.path.entries()) {
        await tx.taskEvent.create({
          data: {
            taskId: id,
            actorUserId: user.userId,
            actorRole: user.role as UserRole,
            action: dto.action,
            fromStatus: from,
            toStatus: to,
            note: i === 0 ? dto.note?.trim() || null : null,
            createdAt: new Date(now.getTime() + i), // keep the order stable
          },
        });
        from = to;
      }

      // Handing the task on ends this person's timer on it
      if (dto.action !== 'START' && dto.action !== 'START_REVIEW') {
        await this.activity.stopRunning(tx, user.userId, now, id);
      }

      if (reviewStage) {
        const lastReview = await tx.taskReview.findFirst({
          where: { taskId: id, reviewerUserId: user.userId },
          orderBy: { createdAt: 'desc' },
          select: { createdAt: true },
        });
        const timed = await this.activity.minutesSince(
          tx,
          user.userId,
          id,
          lastReview?.createdAt ?? null
        );
        await tx.taskReview.create({
          data: {
            taskId: id,
            reviewerUserId: user.userId,
            stage: reviewStage,
            outcome: dto.action,
            remarks: dto.note?.trim() || null,
            mistakes: (dto.mistakes ?? []).map((m) => ({
              description: m.description.trim(),
              severity: m.severity,
            })),
            qualityScore: dto.qualityScore ?? null,
            timeSpentMinutes: dto.reviewMinutes ?? (timed > 0 ? timed : null),
          },
        });
      }

      // In-app notifications and queued emails are saved with the change itself
      await this.notifier.onAction(
        tx,
        id,
        dto.action,
        user.userId,
        actorName,
        dto.note?.trim() || null
      );
    });
    return this.get(user, id);
  }

  /** Per-student task counts for the supervisor dashboard */
  async studentsOverview(user: TrackerUser) {
    const team = await this.supervision.teamStaffIds(user);
    const studentWhere: Prisma.StudentWhereInput = team
      ? { primarySupervisorId: { in: team } }
      : { primarySupervisorId: { not: null } };

    const students = await this.prisma.student.findMany({
      where: studentWhere,
      orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
      take: 500,
      select: {
        id: true,
        admissionId: true,
        firstName: true,
        lastName: true,
        primarySupervisor: { select: { firstName: true, lastName: true } },
      },
    });
    const ids = students.map((s) => s.id);
    const [byStatus, overdue] = await Promise.all([
      this.prisma.workTask.groupBy({
        by: ['studentId', 'status'],
        where: { studentId: { in: ids } },
        _count: { _all: true },
      }),
      this.prisma.workTask.groupBy({
        by: ['studentId'],
        where: {
          studentId: { in: ids },
          status: { notIn: CLOSED_STATUSES },
          dueAt: { lt: new Date() },
        },
        _count: { _all: true },
      }),
    ]);
    return students.map((s) => {
      const rows = byStatus.filter((r) => r.studentId === s.id);
      const n = (pred: (st: TaskStatus) => boolean) =>
        rows.filter((r) => pred(r.status)).reduce((sum, r) => sum + r._count._all, 0);
      return {
        id: s.id,
        admissionId: s.admissionId,
        name: fullName(s),
        supervisorName: fullName(s.primarySupervisor),
        total: n(() => true),
        open: n((st) => !CLOSED_STATUSES.includes(st)),
        corrections: n((st) => st === TaskStatus.STUDENT_CORRECTION),
        completed: n((st) => st === TaskStatus.COMPLETED),
        overdue: overdue.find((o) => o.studentId === s.id)?._count._all ?? 0,
      };
    });
  }

  async updateProgress(user: TrackerUser, id: string, dto: UpdateProgressDto) {
    const task = await this.prisma.workTask.findFirst({
      where: { AND: [{ id }, visibleTasksWhere(user)] },
    });
    if (!task) throw new NotFoundException('Task not found');
    if (!actorsFor(user, task).includes('STUDENT')) {
      throw new ForbiddenException('Only the assigned person can update progress');
    }
    if (!STUDENT_QUEUE.includes(task.status)) {
      throw new BadRequestException('Progress can only change while you are working on the task');
    }
    await this.prisma.workTask.update({
      where: { id },
      data: {
        progressPercent: dto.progressPercent,
        // Reporting progress on a new task means work has started
        ...(task.status === TaskStatus.ASSIGNED && { status: TaskStatus.IN_PROGRESS }),
      },
    });
    if (task.status === TaskStatus.ASSIGNED) {
      await this.prisma.taskEvent.create({
        data: {
          taskId: id,
          actorUserId: user.userId,
          actorRole: user.role as UserRole,
          action: 'START',
          fromStatus: TaskStatus.ASSIGNED,
          toStatus: TaskStatus.IN_PROGRESS,
        },
      });
    }
    return this.get(user, id);
  }

  /** Managers and admins move a task to another reviewer */
  async reassignReviewer(user: TrackerUser, id: string, reviewerStaffId: string) {
    if (!isAdminRole(user.role) && user.role !== UserRole.MANAGER) {
      throw new ForbiddenException('Only managers and administrators can reassign tasks');
    }
    const task = await this.prisma.workTask.findFirst({
      where: { AND: [{ id }, visibleTasksWhere(user)] },
    });
    if (!task) throw new NotFoundException('Task not found');
    if (!task.studentId && task.assigneeStaffId) {
      throw new BadRequestException('Staff-assigned tasks are reviewed directly by a manager or administrator');
    }
    if (CLOSED_STATUSES.includes(task.status)) throw new BadRequestException('This task is closed');

    const reviewer = await this.prisma.staff.findUnique({
      where: { id: reviewerStaffId },
      select: {
        id: true,
        managerId: true,
        firstName: true,
        lastName: true,
        user: { select: { role: true } },
      },
    });
    if (
      !reviewer ||
      (reviewer.user.role !== UserRole.STAFF && reviewer.user.role !== UserRole.MANAGER)
    ) {
      throw new BadRequestException('The reviewer must be a staff member or manager');
    }
    const actorName = await this.actorName(user.userId);
    await this.prisma.$transaction(async (tx) => {
      await tx.workTask.update({
        where: { id },
        data: {
          reviewerStaffId: reviewer.id,
          managerStaffId: reviewer.managerId,
          escalatedAt: null,
        },
      });
      await tx.taskEvent.create({
        data: {
          taskId: id,
          actorUserId: user.userId,
          actorRole: user.role as UserRole,
          action: 'REASSIGNED',
          note: `Reviewer changed to ${fullName(reviewer)}`,
        },
      });
      await this.notifier.onReassigned(tx, id, user.userId, actorName);
    });
    return this.get(user, id);
  }

  // ------------------------------------------------------------------ helpers

  private listWhere(user: TrackerUser, q: ListWorkTasksQueryDto): Prisma.WorkTaskWhereInput {
    const and: Prisma.WorkTaskWhereInput[] = [visibleTasksWhere(user)];
    if (q.view === 'review') {
      and.push({ status: { in: REVIEW_QUEUE } });
      if (!isAdminRole(user.role)) and.push({ reviewerStaffId: user.staffId ?? '__none__' });
    }
    if (q.view === 'approvals') {
      and.push({ status: TaskStatus.MANAGER_REVIEW });
      if (user.role === UserRole.MANAGER) {
        and.push({ OR: [{ managerStaffId: user.staffId }, { managerStaffId: null }] });
      } else if (!isAdminRole(user.role)) {
        and.push({ id: '__none__' });
      }
    }
    if (q.view === 'mine') {
      if (user.role === UserRole.STUDENT) {
        and.push({ studentId: user.studentId ?? '__none__' });
      } else {
        and.push({ assigneeStaffId: user.staffId ?? '__none__' });
      }
    }
    if (q.status) and.push({ status: q.status });
    if (q.departmentId) and.push({ departmentId: q.departmentId });
    if (q.studentId) and.push({ studentId: q.studentId });
    if (q.open === 'true') and.push({ status: { notIn: CLOSED_STATUSES } });
    if (q.overdue === 'true') {
      and.push({ status: { notIn: CLOSED_STATUSES }, dueAt: { lt: new Date() } });
    }
    const s = q.search?.trim();
    if (s) {
      and.push({
        OR: [
          { title: { contains: s, mode: 'insensitive' } },
          { student: { firstName: { contains: s, mode: 'insensitive' } } },
          { student: { lastName: { contains: s, mode: 'insensitive' } } },
          { student: { admissionId: { contains: s, mode: 'insensitive' } } },
          { assigneeStaff: { firstName: { contains: s, mode: 'insensitive' } } },
          { assigneeStaff: { lastName: { contains: s, mode: 'insensitive' } } },
          { assigneeStaff: { staffId: { contains: s, mode: 'insensitive' } } },
        ],
      });
    }
    return { AND: and };
  }

  private toListItem(t: TaskWithParties) {
    const assignee = t.student
      ? {
          type: 'STUDENT' as const,
          id: t.student.id,
          code: t.student.admissionId,
          name: fullName(t.student),
        }
      : t.assigneeStaff
        ? {
            type: 'STAFF' as const,
            id: t.assigneeStaff.id,
            code: t.assigneeStaff.staffId,
            name: fullName(t.assigneeStaff),
            designation: t.assigneeStaff.designation,
          }
        : null;
    return {
      id: t.id,
      title: t.title,
      status: t.status,
      priority: t.priority,
      dueAt: t.dueAt,
      isOverdue: isOverdue(t),
      progressPercent: t.progressPercent,
      correctionCount: t.correctionCount,
      requiresManagerApproval: t.requiresManagerApproval,
      createdAt: t.createdAt,
      submittedAt: t.submittedAt,
      department: t.department,
      assignee,
      student: t.student
        ? { id: t.student.id, admissionId: t.student.admissionId, name: fullName(t.student) }
        : null,
      assigneeStaff: t.assigneeStaff
        ? {
            id: t.assigneeStaff.id,
            staffId: t.assigneeStaff.staffId,
            name: fullName(t.assigneeStaff),
            designation: t.assigneeStaff.designation,
          }
        : null,
      reviewer: t.reviewer ? { id: t.reviewer.id, name: fullName(t.reviewer) } : null,
      manager: t.manager ? { id: t.manager.id, name: fullName(t.manager) } : null,
    };
  }

  private async userNames(userIds: string[]): Promise<Map<string, string>> {
    const users = await this.prisma.user.findMany({
      where: { id: { in: userIds } },
      select: {
        id: true,
        email: true,
        studentProfile: { select: { firstName: true, lastName: true } },
        staffProfile: { select: { firstName: true, lastName: true } },
      },
    });
    return new Map(
      users.map((u) => [u.id, fullName(u.staffProfile ?? u.studentProfile) ?? u.email])
    );
  }
}
