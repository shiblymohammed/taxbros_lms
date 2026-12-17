import { TaskStatus } from '@prisma/client';

/**
 * Acharya work tracker: the task state machine.
 *
 * Statuses only change through these actions, on the server. "Overdue" is not a status: it is
 * computed from the due date (see isOverdue) so it never hides the real review stage.
 *
 *   Student   : START, SUBMIT (also resubmits after a correction)
 *   Reviewer  : START_REVIEW, RETURN_TO_STUDENT, FORWARD ("Complete review & forward to manager")
 *   Manager   : APPROVE, RETURN_TO_STAFF, REQUEST_STUDENT_CORRECTION
 *   Assigner  : CANCEL
 *
 * FORWARD passes through STAFF_REVIEW_COMPLETED and lands on MANAGER_REVIEW, or, when the task's
 * department doesn't need manager approval, closes the task (APPROVED -> COMPLETED).
 * APPROVE passes through APPROVED and lands on COMPLETED.
 */

export const TASK_ACTIONS = [
  'START',
  'SUBMIT',
  'START_REVIEW',
  'RETURN_TO_STUDENT',
  'FORWARD',
  'APPROVE',
  'RETURN_TO_STAFF',
  'REQUEST_STUDENT_CORRECTION',
  'CANCEL',
] as const;
export type TaskAction = (typeof TASK_ACTIONS)[number];

/** Who may perform an action on a given task */
export type TaskActor = 'STUDENT' | 'REVIEWER' | 'MANAGER' | 'ASSIGNER';

interface ActionRule {
  actor: TaskActor;
  from: TaskStatus[];
  /** A note is required (e.g. what to correct) */
  noteRequired?: boolean;
}

export const ACTION_RULES: Record<TaskAction, ActionRule> = {
  START: { actor: 'STUDENT', from: [TaskStatus.ASSIGNED] },
  SUBMIT: {
    actor: 'STUDENT',
    from: [TaskStatus.ASSIGNED, TaskStatus.IN_PROGRESS, TaskStatus.STUDENT_CORRECTION],
  },
  START_REVIEW: { actor: 'REVIEWER', from: [TaskStatus.SUBMITTED] },
  RETURN_TO_STUDENT: {
    actor: 'REVIEWER',
    from: [TaskStatus.SUBMITTED, TaskStatus.STAFF_REVIEW, TaskStatus.STAFF_CORRECTION],
    noteRequired: true,
  },
  FORWARD: {
    actor: 'REVIEWER',
    from: [TaskStatus.SUBMITTED, TaskStatus.STAFF_REVIEW, TaskStatus.STAFF_CORRECTION],
  },
  APPROVE: { actor: 'MANAGER', from: [TaskStatus.MANAGER_REVIEW] },
  RETURN_TO_STAFF: { actor: 'MANAGER', from: [TaskStatus.MANAGER_REVIEW], noteRequired: true },
  REQUEST_STUDENT_CORRECTION: {
    actor: 'MANAGER',
    from: [TaskStatus.MANAGER_REVIEW],
    noteRequired: true,
  },
  CANCEL: {
    actor: 'ASSIGNER',
    from: [
      TaskStatus.ASSIGNED,
      TaskStatus.IN_PROGRESS,
      TaskStatus.SUBMITTED,
      TaskStatus.STAFF_REVIEW,
      TaskStatus.STUDENT_CORRECTION,
      TaskStatus.MANAGER_REVIEW,
      TaskStatus.STAFF_CORRECTION,
    ],
    noteRequired: true,
  },
};

/** Statuses after which nothing more happens to a task */
export const CLOSED_STATUSES: TaskStatus[] = [
  TaskStatus.APPROVED,
  TaskStatus.COMPLETED,
  TaskStatus.CANCELLED,
];

export interface TransitionInput {
  action: TaskAction;
  status: TaskStatus;
  requiresManagerApproval: boolean;
  isStaffTask?: boolean;
  note?: string | null;
}

export interface TransitionResult {
  /** Final status stored on the task */
  to: TaskStatus;
  /** Statuses passed through on the way, in order (each gets an activity-log entry) */
  path: TaskStatus[];
  /** Increment the correction counter */
  countsAsCorrection: boolean;
}

export class TransitionError extends Error {
  constructor(
    readonly code: 'INVALID_TRANSITION' | 'NOTE_REQUIRED',
    message: string
  ) {
    super(message);
  }
}

export function transition(input: TransitionInput): TransitionResult {
  const rule = ACTION_RULES[input.action];
  if (!rule.from.includes(input.status)) {
    throw new TransitionError(
      'INVALID_TRANSITION',
      `Can't ${label(input.action)} a task that is ${statusLabel(input.status)}`
    );
  }
  if (rule.noteRequired && !input.note?.trim()) {
    throw new TransitionError('NOTE_REQUIRED', `Add a note to ${label(input.action)}`);
  }

  switch (input.action) {
    case 'START':
      return simple(TaskStatus.IN_PROGRESS);
    case 'SUBMIT':
      return input.isStaffTask
        ? {
            to: TaskStatus.MANAGER_REVIEW,
            path: [TaskStatus.SUBMITTED, TaskStatus.MANAGER_REVIEW],
            countsAsCorrection: false,
          }
        : simple(TaskStatus.SUBMITTED);
    case 'START_REVIEW':
      return simple(TaskStatus.STAFF_REVIEW);
    case 'RETURN_TO_STUDENT':
      return {
        to: TaskStatus.STUDENT_CORRECTION,
        path: [TaskStatus.STUDENT_CORRECTION],
        countsAsCorrection: true,
      };
    case 'FORWARD':
      return input.requiresManagerApproval
        ? {
            to: TaskStatus.MANAGER_REVIEW,
            path: [TaskStatus.STAFF_REVIEW_COMPLETED, TaskStatus.MANAGER_REVIEW],
            countsAsCorrection: false,
          }
        : {
            to: TaskStatus.COMPLETED,
            path: [TaskStatus.STAFF_REVIEW_COMPLETED, TaskStatus.APPROVED, TaskStatus.COMPLETED],
            countsAsCorrection: false,
          };
    case 'APPROVE':
      return {
        to: TaskStatus.COMPLETED,
        path: [TaskStatus.APPROVED, TaskStatus.COMPLETED],
        countsAsCorrection: false,
      };
    case 'RETURN_TO_STAFF':
      return simple(TaskStatus.STAFF_CORRECTION);
    case 'REQUEST_STUDENT_CORRECTION':
      return {
        to: TaskStatus.STUDENT_CORRECTION,
        path: [TaskStatus.STUDENT_CORRECTION],
        countsAsCorrection: true,
      };
    case 'CANCEL':
      return simple(TaskStatus.CANCELLED);
  }
}

function simple(to: TaskStatus): TransitionResult {
  return { to, path: [to], countsAsCorrection: false };
}

/** Overdue is a flag: past the due date and not yet closed */
export function isOverdue(
  task: { dueAt: Date; status: TaskStatus },
  now: Date = new Date()
): boolean {
  return task.dueAt.getTime() < now.getTime() && !CLOSED_STATUSES.includes(task.status);
}

/** Actions the given actor roles could take on a task right now (for showing buttons) */
export function availableActions(
  status: TaskStatus,
  actors: TaskActor[],
  isStaffTask = false
): TaskAction[] {
  return TASK_ACTIONS.filter(
    (a) =>
      !(isStaffTask && a === 'RETURN_TO_STAFF') &&
      actors.includes(ACTION_RULES[a].actor) &&
      ACTION_RULES[a].from.includes(status)
  );
}

const ACTION_LABELS: Record<TaskAction, string> = {
  START: 'start',
  SUBMIT: 'submit',
  START_REVIEW: 'start reviewing',
  RETURN_TO_STUDENT: 'return to the student',
  FORWARD: 'forward',
  APPROVE: 'approve',
  RETURN_TO_STAFF: 'return to staff',
  REQUEST_STUDENT_CORRECTION: 'request a student correction for',
  CANCEL: 'cancel',
};

function label(action: TaskAction): string {
  return ACTION_LABELS[action];
}

function statusLabel(status: TaskStatus): string {
  return status.toLowerCase().replace(/_/g, ' ');
}
