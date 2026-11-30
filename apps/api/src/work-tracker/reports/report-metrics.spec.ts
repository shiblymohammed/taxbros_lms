import { computeReport, weightedScore, type RTask, type ReportInput } from './report-metrics';

const d = (s: string) => new Date(`2026-11-${s}Z`);
const base = (over: Partial<RTask>): RTask => ({
  id: 't',
  title: 'Task',
  status: 'ASSIGNED',
  priority: 'MEDIUM',
  departmentId: 'gst',
  departmentName: 'GST',
  studentId: 's1',
  reviewerStaffId: 'st1',
  managerStaffId: 'm1',
  assignedByUserId: 'u-st1',
  dueAt: d('20T12:00:00'),
  createdAt: d('10T09:00:00'),
  completedAt: null,
  correctionCount: 0,
  events: [],
  reviews: [],
  ...over,
});

const input = (tasks: RTask[]): ReportInput => ({
  from: d('01T00:00:00'),
  to: d('30T00:00:00'),
  now: d('29T12:00:00'),
  dayKey: (x) => x.toISOString().slice(0, 10),
  days: ['2026-11-10', '2026-11-15'],
  escalationHours: 48,
  tasks,
  students: [
    {
      id: 's1',
      userId: 'u-s1',
      name: 'Anjali',
      code: 'A1',
      supervisorName: 'Staff A',
      attendance: { present: 9, total: 10 },
    },
  ],
  staff: [
    {
      id: 'st1',
      userId: 'u-st1',
      name: 'Staff A',
      code: 'S1',
      role: 'STAFF',
      managerName: 'M',
      studentsSupervised: 1,
    },
  ],
  managers: [
    {
      id: 'm1',
      userId: 'u-m1',
      name: 'M',
      code: 'M1',
      role: 'MANAGER',
      managerName: null,
      studentsSupervised: 0,
    },
  ],
});

// Submitted on time, returned once (score 2), resubmitted, forwarded (score 4), manager returned,
// re-forwarded, approved after 6 h
const full = base({
  id: 'a',
  status: 'COMPLETED',
  priority: 'HIGH',
  completedAt: d('15T18:00:00'),
  correctionCount: 1,
  events: [
    { action: 'SUBMIT', createdAt: d('12T10:00:00'), actorUserId: 'u-s1' },
    { action: 'RETURN_TO_STUDENT', createdAt: d('12T14:00:00'), actorUserId: 'u-st1' },
    { action: 'SUBMIT', createdAt: d('13T10:00:00'), actorUserId: 'u-s1' },
    { action: 'FORWARD', createdAt: d('13T12:00:00'), actorUserId: 'u-st1' },
    { action: 'RETURN_TO_STAFF', createdAt: d('14T10:00:00'), actorUserId: 'u-m1' },
    { action: 'FORWARD', createdAt: d('15T12:00:00'), actorUserId: 'u-st1' },
    { action: 'APPROVE', createdAt: d('15T18:00:00'), actorUserId: 'u-m1' },
  ],
  reviews: [
    {
      reviewerUserId: 'u-st1',
      stage: 'STAFF',
      outcome: 'RETURN_TO_STUDENT',
      qualityScore: 2,
      mistakesCount: 2,
      createdAt: d('12T14:00:00'),
    },
    {
      reviewerUserId: 'u-st1',
      stage: 'STAFF',
      outcome: 'FORWARD',
      qualityScore: 4,
      mistakesCount: 0,
      createdAt: d('13T12:00:00'),
    },
    {
      reviewerUserId: 'u-m1',
      stage: 'MANAGER',
      outcome: 'RETURN_TO_STAFF',
      qualityScore: null,
      mistakesCount: 1,
      createdAt: d('14T10:00:00'),
    },
    {
      reviewerUserId: 'u-st1',
      stage: 'STAFF',
      outcome: 'FORWARD',
      qualityScore: null,
      mistakesCount: 0,
      createdAt: d('15T12:00:00'),
    },
    {
      reviewerUserId: 'u-m1',
      stage: 'MANAGER',
      outcome: 'APPROVE',
      qualityScore: null,
      mistakesCount: 0,
      createdAt: d('15T18:00:00'),
    },
  ],
});
// Open, overdue, never submitted
const late = base({
  id: 'b',
  status: 'IN_PROGRESS',
  dueAt: d('25T12:00:00'),
  createdAt: d('15T09:00:00'),
});

describe('work report metrics', () => {
  const r = computeReport(input([full, late]));

  it('counts the overview', () => {
    expect(r.overview.assigned).toBe(2);
    expect(r.overview.completed).toBe(1);
    expect(r.overview.overdue).toBe(1);
    expect(r.overview.open).toBe(1);
    expect(r.overview.returned).toBe(1);
    expect(r.overview.onTimeRate).toBe(100);
    expect(r.overview.avgQuality).toBe(3);
    expect(r.overview.daily).toEqual([
      { day: '2026-11-10', assigned: 1, completed: 0 },
      { day: '2026-11-15', assigned: 1, completed: 1 },
    ]);
    expect(r.overview.byStatus).toEqual([{ status: 'IN_PROGRESS', count: 1 }]);
  });

  it('measures review turnaround from the latest submission', () => {
    // 4 h (submit 12th 10:00 -> return), 2 h (resubmit -> forward), 26 h (manager return 14th 10:00 -> re-forward)
    expect(r.staff[0].reviewsCompleted).toBe(3);
    expect(r.staff[0].avgTurnaroundHours).toBe(Math.round(((4 + 2 + 26) / 3) * 10) / 10);
    expect(r.staff[0].correctionsIdentified).toBe(2);
    expect(r.staff[0].managerRejectionRate).toBe(50);
    expect(r.staff[0].tasksAssigned).toBe(2);
  });

  it('measures manager decisions and approval time', () => {
    expect(r.managers[0]).toMatchObject({ approved: 1, returned: 1, outstanding: 0 });
    // 22 h (13th 12:00 -> 14th 10:00) and 6 h (15th 12:00 -> 18:00)
    expect(r.managers[0].avgApprovalHours).toBe(14);
  });

  it('scores students on quality, timeliness, first pass and weighted completion', () => {
    const s = r.students[0];
    expect(s).toMatchObject({
      assigned: 2,
      completed: 1,
      pending: 1,
      overdue: 1,
      returned: 1,
      attendanceRate: 90,
    });
    // quality 3/5 = .6 (.35), on time 1 (.25), first pass 0 (.2), completion HIGH done 3 of 3+2 = .6 (.2)
    expect(s.score).toBe(Math.round((0.6 * 0.35 + 1 * 0.25 + 0 * 0.2 + 0.6 * 0.2) * 100));
  });

  it('re-weights missing components and gives no score without data', () => {
    expect(
      weightedScore([
        [null, 0.5],
        [null, 0.5],
      ])
    ).toBeNull();
    expect(
      weightedScore([
        [1, 0.5],
        [null, 0.5],
      ])
    ).toBe(100);
    const empty = computeReport(input([]));
    expect(empty.students[0].score).toBeNull();
    expect(empty.staff[0].score).toBeNull();
    expect(empty.overview.onTimeRate).toBeNull();
  });
});
