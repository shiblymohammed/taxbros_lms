/**
 * Work tracker performance metrics, as pure functions over loaded data (no database here, so the
 * definitions are unit-tested in report-metrics.spec.ts).
 *
 * Range metrics count what happened between `from` (inclusive) and `to` (exclusive).
 * "Now" metrics (pending, overdue, under review) describe the current state.
 *
 * Performance score (0-100) is a weighted mix, not a task count (spec: "quality, complexity,
 * deadlines and review outcomes should also be considered"):
 *   Student = 35% quality (avg review score / 5) + 25% on-time first submissions
 *           + 20% first-pass rate (completed without correction) + 20% completion of tasks due in
 *             the range, weighted by priority (Low 1, Medium 2, High 3, Urgent 4).
 *   Staff   = 50% manager acceptance (decisions that were not "return to staff")
 *           + 50% timely reviews (decided within the escalation window).
 * Components without data are left out and the rest re-weighted; no data at all gives no score.
 */

export type Status =
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'SUBMITTED'
  | 'STAFF_REVIEW'
  | 'STUDENT_CORRECTION'
  | 'STAFF_REVIEW_COMPLETED'
  | 'MANAGER_REVIEW'
  | 'STAFF_CORRECTION'
  | 'APPROVED'
  | 'COMPLETED'
  | 'CANCELLED';

export interface RTask {
  id: string;
  title: string;
  status: Status;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  departmentId: string;
  departmentName: string;
  studentId: string | null;
  reviewerStaffId: string | null;
  managerStaffId: string | null;
  assignedByUserId: string;
  dueAt: Date;
  createdAt: Date;
  completedAt: Date | null;
  correctionCount: number;
  events: Array<{ action: string; createdAt: Date; actorUserId: string }>;
  reviews: Array<{
    reviewerUserId: string;
    stage: 'STAFF' | 'MANAGER';
    outcome: string;
    qualityScore: number | null;
    mistakesCount: number;
    createdAt: Date;
  }>;
}

export interface RPerson {
  id: string; // student id / staff id
  userId: string;
  name: string;
  code: string; // admission id / staff id
}

export interface RStaff extends RPerson {
  role: 'STAFF' | 'MANAGER';
  managerName: string | null;
  studentsSupervised: number;
}

export interface RStudent extends RPerson {
  supervisorName: string | null;
  attendance: { present: number; total: number } | null;
}

export interface ReportInput {
  from: Date;
  to: Date;
  now: Date;
  dayKey: (d: Date) => string;
  days: string[];
  escalationHours: number;
  tasks: RTask[];
  students: RStudent[];
  staff: RStaff[];
  managers: RStaff[];
}

const OPEN_CLOSED: Status[] = ['APPROVED', 'COMPLETED', 'CANCELLED'];
const REVIEW_QUEUE: Status[] = ['SUBMITTED', 'STAFF_REVIEW', 'STAFF_CORRECTION'];
const RETURNS = ['RETURN_TO_STUDENT', 'REQUEST_STUDENT_CORRECTION'];
const MANAGER_DECISIONS = ['APPROVE', 'RETURN_TO_STAFF', 'REQUEST_STUDENT_CORRECTION'];
export const PRIORITY_WEIGHT = { LOW: 1, MEDIUM: 2, HIGH: 3, URGENT: 4 } as const;

const isOpen = (t: RTask) => !OPEN_CLOSED.includes(t.status);
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const pct = (num: number, den: number) => (den ? Math.round((num / den) * 1000) / 10 : null);
const round1 = (x: number | null) => (x === null ? null : Math.round(x * 10) / 10);
const hours = (a: Date, b: Date) => (b.getTime() - a.getTime()) / 3_600_000;

export function weightedScore(parts: Array<[number | null, number]>): number | null {
  const present = parts.filter(([v]) => v !== null) as Array<[number, number]>;
  const w = present.reduce((s, [, wt]) => s + wt, 0);
  if (!w) return null;
  return Math.round((present.reduce((s, [v, wt]) => s + v * wt, 0) / w) * 100);
}

/** The latest event of one of `actions` strictly before `at` */
function lastBefore(t: RTask, actions: string[], at: Date): Date | null {
  let best: Date | null = null;
  for (const e of t.events) {
    if (actions.includes(e.action) && e.createdAt < at && (!best || e.createdAt > best))
      best = e.createdAt;
  }
  return best;
}

function firstSubmit(t: RTask): Date | null {
  let first: Date | null = null;
  for (const e of t.events)
    if (e.action === 'SUBMIT' && (!first || e.createdAt < first)) first = e.createdAt;
  return first;
}

export function computeReport(input: ReportInput) {
  const { from, to, now, tasks } = input;
  const inRange = (d: Date | null) => !!d && d >= from && d < to;

  // ---------------------------------------------------------------- overview
  const assigned = tasks.filter((t) => inRange(t.createdAt));
  const completed = tasks.filter((t) => t.status === 'COMPLETED' && inRange(t.completedAt));
  const firstSubs = tasks.map((t) => ({ t, at: firstSubmit(t) })).filter((x) => inRange(x.at));
  const reviewsInRange = tasks.flatMap((t) =>
    t.reviews.filter((r) => inRange(r.createdAt)).map((r) => ({ t, r }))
  );
  const staffReviews = reviewsInRange.filter(({ r }) => r.stage === 'STAFF');
  const turnaround = (t: RTask, at: Date) => {
    // From when the task last landed with the reviewer: a submission or a manager's return to staff
    const sub = lastBefore(t, ['SUBMIT', 'RETURN_TO_STAFF'], at);
    return sub ? hours(sub, at) : null;
  };
  const staffTurnarounds = staffReviews
    .map(({ t, r }) => turnaround(t, r.createdAt))
    .filter((h): h is number => h !== null);

  const daily = input.days.map((day) => ({ day, assigned: 0, completed: 0 }));
  const dayIndex = new Map(daily.map((d, i) => [d.day, i]));
  for (const t of assigned) {
    const i = dayIndex.get(input.dayKey(t.createdAt));
    if (i !== undefined) daily[i].assigned++;
  }
  for (const t of completed) {
    const i = dayIndex.get(input.dayKey(t.completedAt!));
    if (i !== undefined) daily[i].completed++;
  }

  const deptMap = new Map<string, { department: string; assigned: number; completed: number }>();
  const dept = (t: RTask) => {
    if (!deptMap.has(t.departmentId))
      deptMap.set(t.departmentId, { department: t.departmentName, assigned: 0, completed: 0 });
    return deptMap.get(t.departmentId)!;
  };
  assigned.forEach((t) => dept(t).assigned++);
  completed.forEach((t) => dept(t).completed++);

  const statusCounts = new Map<Status, number>();
  for (const t of tasks)
    if (isOpen(t)) statusCounts.set(t.status, (statusCounts.get(t.status) ?? 0) + 1);

  const overview = {
    assigned: assigned.length,
    completed: completed.length,
    underReview: tasks.filter(
      (t) => REVIEW_QUEUE.includes(t.status) || t.status === 'MANAGER_REVIEW'
    ).length,
    awaitingApproval: tasks.filter((t) => t.status === 'MANAGER_REVIEW').length,
    overdue: tasks.filter((t) => isOpen(t) && t.dueAt < now).length,
    open: tasks.filter(isOpen).length,
    pendingCorrections: tasks.filter((t) => t.status === 'STUDENT_CORRECTION').length,
    returned: tasks.reduce(
      (n, t) =>
        n + t.events.filter((e) => RETURNS.includes(e.action) && inRange(e.createdAt)).length,
      0
    ),
    onTimeRate: pct(firstSubs.filter((x) => x.at! <= x.t.dueAt).length, firstSubs.length),
    avgQuality: round1(
      avg(reviewsInRange.map(({ r }) => r.qualityScore).filter((q): q is number => q !== null))
    ),
    avgReviewHours: round1(avg(staffTurnarounds)),
    daily,
    byDepartment: [...deptMap.values()].sort(
      (a, b) => b.assigned + b.completed - (a.assigned + a.completed)
    ),
    byStatus: [...statusCounts.entries()]
      .map(([status, count]) => ({ status, count }))
      .sort((a, b) => b.count - a.count),
  };

  // ---------------------------------------------------------------- students
  const students = input.students.map((s) => {
    const mine = tasks.filter((t) => t.studentId === s.id);
    const subs = mine.map((t) => ({ t, at: firstSubmit(t) })).filter((x) => inRange(x.at));
    const done = mine.filter((t) => t.status === 'COMPLETED' && inRange(t.completedAt));
    const due = mine.filter((t) => inRange(t.dueAt) && t.status !== 'CANCELLED');
    const quality = avg(
      mine.flatMap((t) =>
        t.reviews
          .filter((r) => inRange(r.createdAt) && r.qualityScore !== null)
          .map((r) => r.qualityScore!)
      )
    );
    const onTime = subs.length ? subs.filter((x) => x.at! <= x.t.dueAt).length / subs.length : null;
    const firstPass = done.length
      ? done.filter((t) => t.correctionCount === 0).length / done.length
      : null;
    const dueWeight = due.reduce((w, t) => w + PRIORITY_WEIGHT[t.priority], 0);
    const completion = dueWeight
      ? due
          .filter((t) => t.status === 'COMPLETED')
          .reduce((w, t) => w + PRIORITY_WEIGHT[t.priority], 0) / dueWeight
      : null;
    return {
      id: s.id,
      name: s.name,
      admissionId: s.code,
      supervisor: s.supervisorName,
      assigned: mine.filter((t) => inRange(t.createdAt)).length,
      completed: done.length,
      pending: mine.filter(isOpen).length,
      overdue: mine.filter((t) => isOpen(t) && t.dueAt < now).length,
      returned: mine.reduce(
        (n, t) =>
          n + t.events.filter((e) => RETURNS.includes(e.action) && inRange(e.createdAt)).length,
        0
      ),
      onTimeRate: onTime === null ? null : Math.round(onTime * 1000) / 10,
      avgQuality: round1(quality),
      attendanceRate: s.attendance ? pct(s.attendance.present, s.attendance.total) : null,
      score: weightedScore([
        [quality === null ? null : quality / 5, 0.35],
        [onTime, 0.25],
        [firstPass, 0.2],
        [completion, 0.2],
      ]),
    };
  });

  // ---------------------------------------------------------------- staff
  const staff = input.staff.map((s) => {
    const myReviews = staffReviews.filter(({ r }) => r.reviewerUserId === s.userId);
    const turns = myReviews
      .map(({ t, r }) => turnaround(t, r.createdAt))
      .filter((h): h is number => h !== null);
    const decisionsOnMine = reviewsInRange.filter(
      ({ t, r }) =>
        r.stage === 'MANAGER' && MANAGER_DECISIONS.includes(r.outcome) && t.reviewerStaffId === s.id
    );
    const rejected = decisionsOnMine.filter(({ r }) => r.outcome === 'RETURN_TO_STAFF').length;
    const acceptance = decisionsOnMine.length ? 1 - rejected / decisionsOnMine.length : null;
    const timely = turns.length
      ? turns.filter((h) => h <= input.escalationHours).length / turns.length
      : null;
    return {
      id: s.id,
      name: s.name,
      staffCode: s.code,
      role: s.role,
      manager: s.managerName,
      studentsSupervised: s.studentsSupervised,
      tasksAssigned: tasks.filter((t) => t.assignedByUserId === s.userId && inRange(t.createdAt))
        .length,
      reviewsCompleted: myReviews.length,
      avgTurnaroundHours: round1(avg(turns)),
      correctionsIdentified: myReviews.reduce((n, { r }) => n + r.mistakesCount, 0),
      returnsToStudent: myReviews.filter(({ r }) => r.outcome === 'RETURN_TO_STUDENT').length,
      managerRejectionRate: pct(rejected, decisionsOnMine.length),
      pendingReviews: tasks.filter(
        (t) => t.reviewerStaffId === s.id && REVIEW_QUEUE.includes(t.status)
      ).length,
      score: weightedScore([
        [acceptance, 0.5],
        [timely, 0.5],
      ]),
    };
  });

  // ---------------------------------------------------------------- managers
  const managers = input.managers.map((m) => {
    const decisions = reviewsInRange.filter(
      ({ r }) =>
        r.reviewerUserId === m.userId &&
        r.stage === 'MANAGER' &&
        MANAGER_DECISIONS.includes(r.outcome)
    );
    const waits = decisions
      .map(({ t, r }) => {
        const fwd = lastBefore(t, ['FORWARD'], r.createdAt);
        return fwd ? hours(fwd, r.createdAt) : null;
      })
      .filter((h): h is number => h !== null);
    return {
      id: m.id,
      name: m.name,
      approved: decisions.filter(({ r }) => r.outcome === 'APPROVE').length,
      returned: decisions.filter(({ r }) => r.outcome !== 'APPROVE').length,
      avgApprovalHours: round1(avg(waits)),
      outstanding: tasks.filter((t) => t.status === 'MANAGER_REVIEW' && t.managerStaffId === m.id)
        .length,
    };
  });

  return { overview, students, staff, managers };
}

export type WorkReport = ReturnType<typeof computeReport>;
