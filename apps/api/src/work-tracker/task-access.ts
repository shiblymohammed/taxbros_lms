import { Prisma, TaskStatus, UserRole } from '@prisma/client';
import { isAdminRole } from '../auth/role-helpers';
import type { TaskActor } from './task-workflow';

/** The signed-in user, as far as the work tracker needs it */
export interface TrackerUser {
  userId: string;
  role: UserRole | string;
  email?: string;
  studentId?: string | null;
  staffId?: string | null;
  staffProfile?: { firstName: string; lastName: string } | null;
  studentProfile?: { firstName: string; lastName: string } | null;
}

export interface TaskParties {
  studentId: string | null;
  assigneeStaffId?: string | null;
  reviewerStaffId: string | null;
  managerStaffId: string | null;
  assignedByUserId: string;
}

/**
 * Which hats the user wears on this task. Administrators can act as reviewer and manager on any
 * task; a manager approves tasks routed to them (or tasks with no manager on record).
 * When a task is assigned directly to a staff member, that staff member wears the assignee ('STUDENT') hat.
 */
export function actorsFor(user: TrackerUser, task: TaskParties): TaskActor[] {
  const actors: TaskActor[] = [];
  const admin = isAdminRole(user.role);
  const isStaffTask = !task.studentId && !!task.assigneeStaffId;
  const isTaskManager =
    user.role === UserRole.MANAGER &&
    !!user.staffId &&
    (task.managerStaffId === user.staffId || task.managerStaffId === null);

  if (
    (user.role === UserRole.STUDENT && !!user.studentId && user.studentId === task.studentId) ||
    (!!user.staffId && !!task.assigneeStaffId && user.staffId === task.assigneeStaffId)
  ) {
    actors.push('STUDENT');
  }
  if (!isStaffTask && (admin || (!!user.staffId && user.staffId === task.reviewerStaffId))) {
    actors.push('REVIEWER');
  }
  if (admin || isTaskManager) actors.push('MANAGER');
  if (admin || isTaskManager || user.userId === task.assignedByUserId) actors.push('ASSIGNER');
  return actors;
}

/** Statuses waiting on the reviewer */
export const REVIEW_QUEUE: TaskStatus[] = [
  TaskStatus.SUBMITTED,
  TaskStatus.STAFF_REVIEW,
  TaskStatus.STAFF_CORRECTION,
];

/** Statuses waiting on the student */
export const STUDENT_QUEUE: TaskStatus[] = [
  TaskStatus.ASSIGNED,
  TaskStatus.IN_PROGRESS,
  TaskStatus.STUDENT_CORRECTION,
];

/** Tasks the user may see at all */
export function visibleTasksWhere(user: TrackerUser): Prisma.WorkTaskWhereInput {
  if (isAdminRole(user.role)) return {};
  if (user.role === UserRole.STUDENT) return { studentId: user.studentId ?? '__none__' };

  const staffId = user.staffId ?? '__none__';
  const own: Prisma.WorkTaskWhereInput[] = [
    { reviewerStaffId: staffId },
    { assigneeStaffId: staffId },
    { assignedByUserId: user.userId },
  ];
  if (user.role === UserRole.MANAGER) {
    own.push(
      { managerStaffId: staffId },
      { managerStaffId: null },
      { reviewer: { managerId: staffId } },
      // Staff with no manager on record are every manager's responsibility
      { reviewer: { managerId: null } },
      { assigneeStaff: { managerId: staffId } },
      { assigneeStaff: { managerId: null } }
    );
  }
  return { OR: own };
}
