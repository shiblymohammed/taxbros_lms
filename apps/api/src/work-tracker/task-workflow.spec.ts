import { TaskStatus } from '@prisma/client';
import {
  ACTION_RULES,
  TASK_ACTIONS,
  TransitionError,
  availableActions,
  isOverdue,
  transition,
} from './task-workflow';

const run = (action: Parameters<typeof transition>[0]['action'], status: TaskStatus, extra = {}) =>
  transition({ action, status, requiresManagerApproval: true, note: 'note', ...extra });

describe('task workflow', () => {
  it('runs the full happy path with manager approval', () => {
    let s: TaskStatus = TaskStatus.ASSIGNED;
    s = run('START', s).to;
    expect(s).toBe(TaskStatus.IN_PROGRESS);
    s = run('SUBMIT', s).to;
    expect(s).toBe(TaskStatus.SUBMITTED);
    s = run('START_REVIEW', s).to;
    expect(s).toBe(TaskStatus.STAFF_REVIEW);
    const fwd = run('FORWARD', s);
    expect(fwd.path).toEqual([TaskStatus.STAFF_REVIEW_COMPLETED, TaskStatus.MANAGER_REVIEW]);
    const done = run('APPROVE', fwd.to);
    expect(done.path).toEqual([TaskStatus.APPROVED, TaskStatus.COMPLETED]);
    expect(done.to).toBe(TaskStatus.COMPLETED);
  });

  it('closes the task on forward when the department needs no manager approval', () => {
    const r = run('FORWARD', TaskStatus.STAFF_REVIEW, { requiresManagerApproval: false });
    expect(r.to).toBe(TaskStatus.COMPLETED);
    expect(r.path).toEqual([
      TaskStatus.STAFF_REVIEW_COMPLETED,
      TaskStatus.APPROVED,
      TaskStatus.COMPLETED,
    ]);
  });

  it('counts returns to the student as corrections and lets the student resubmit', () => {
    const back = run('RETURN_TO_STUDENT', TaskStatus.STAFF_REVIEW);
    expect(back.to).toBe(TaskStatus.STUDENT_CORRECTION);
    expect(back.countsAsCorrection).toBe(true);
    expect(run('SUBMIT', back.to).to).toBe(TaskStatus.SUBMITTED);

    const mgr = run('REQUEST_STUDENT_CORRECTION', TaskStatus.MANAGER_REVIEW);
    expect(mgr.to).toBe(TaskStatus.STUDENT_CORRECTION);
    expect(mgr.countsAsCorrection).toBe(true);
  });

  it('sends manager returns back to staff, who can re-forward', () => {
    const back = run('RETURN_TO_STAFF', TaskStatus.MANAGER_REVIEW);
    expect(back.to).toBe(TaskStatus.STAFF_CORRECTION);
    expect(back.countsAsCorrection).toBe(false);
    expect(run('FORWARD', back.to).to).toBe(TaskStatus.MANAGER_REVIEW);
  });

  it('rejects actions from the wrong status', () => {
    expect(() => run('APPROVE', TaskStatus.SUBMITTED)).toThrow(TransitionError);
    expect(() => run('SUBMIT', TaskStatus.MANAGER_REVIEW)).toThrow(TransitionError);
    expect(() => run('START', TaskStatus.COMPLETED)).toThrow(TransitionError);
    for (const action of TASK_ACTIONS) {
      expect(() => run(action, TaskStatus.COMPLETED)).toThrow(TransitionError);
      expect(() => run(action, TaskStatus.CANCELLED)).toThrow(TransitionError);
    }
  });

  it('requires a note when returning work or cancelling', () => {
    for (const action of TASK_ACTIONS.filter((a) => ACTION_RULES[a].noteRequired)) {
      const from = ACTION_RULES[action].from[0];
      expect(() => run(action, from, { note: '  ' })).toThrow(/Add a note/);
    }
  });

  it('flags overdue without changing status, and never for closed tasks', () => {
    const now = new Date('2026-12-01T10:00:00Z');
    const past = new Date('2026-11-30T10:00:00Z');
    expect(isOverdue({ dueAt: past, status: TaskStatus.STAFF_REVIEW }, now)).toBe(true);
    expect(isOverdue({ dueAt: past, status: TaskStatus.COMPLETED }, now)).toBe(false);
    expect(isOverdue({ dueAt: new Date('2026-12-02'), status: TaskStatus.ASSIGNED }, now)).toBe(
      false
    );
  });

  it('lists the actions each actor can take', () => {
    expect(availableActions(TaskStatus.ASSIGNED, ['STUDENT'])).toEqual(['START', 'SUBMIT']);
    expect(availableActions(TaskStatus.SUBMITTED, ['REVIEWER'])).toEqual([
      'START_REVIEW',
      'RETURN_TO_STUDENT',
      'FORWARD',
    ]);
    expect(availableActions(TaskStatus.MANAGER_REVIEW, ['MANAGER'])).toEqual([
      'APPROVE',
      'RETURN_TO_STAFF',
      'REQUEST_STUDENT_CORRECTION',
    ]);
    expect(availableActions(TaskStatus.MANAGER_REVIEW, ['STUDENT'])).toEqual([]);
    expect(availableActions(TaskStatus.MANAGER_REVIEW, ['MANAGER'], true)).toEqual([
      'APPROVE',
      'REQUEST_STUDENT_CORRECTION',
    ]);
  });

  it('routes staff-assigned tasks straight to manager review on submit', () => {
    const sub = run('SUBMIT', TaskStatus.IN_PROGRESS, { isStaffTask: true });
    expect(sub.to).toBe(TaskStatus.MANAGER_REVIEW);
    expect(sub.path).toEqual([TaskStatus.SUBMITTED, TaskStatus.MANAGER_REVIEW]);
  });
});
