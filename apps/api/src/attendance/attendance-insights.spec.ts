import { StaffAccessService } from '../auth/staff-access.service';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { AttendanceStatus as S, StaffPermissionType as P, UserRole } from '@prisma/client';
import { absentStreak, clockOf, recent, resolveRange, totals } from './attendance-insights';
import { AttendanceInsightsService } from './attendance-insights.service';

describe('attendance insight rules', () => {
  it('counts present and late as attended, and ignores days without a mark', () => {
    expect(totals([{ status: S.PRESENT }, { status: S.LATE }, { status: S.ABSENT }])).toEqual({
      present: 1,
      late: 1,
      absent: 1,
      marked: 3,
      percent: 66.7,
    });
    expect(totals([]).percent).toBeNull();
  });

  it('flags three absences in a row, newest first', () => {
    const marks = [
      { date: '2026-12-01', status: S.PRESENT },
      { date: '2026-12-04', status: S.ABSENT },
      { date: '2026-12-02', status: S.ABSENT },
      { date: '2026-12-03', status: S.ABSENT },
    ];
    const newest = recent(marks);
    expect(newest.map((m) => m.date)).toEqual([
      '2026-12-04',
      '2026-12-03',
      '2026-12-02',
      '2026-12-01',
    ]);
    expect(absentStreak(newest)).toBe(true);
    expect(absentStreak(recent([...marks, { date: '2026-12-05', status: S.LATE }]))).toBe(false);
    expect(absentStreak(newest.slice(0, 2))).toBe(false);
  });

  it('defaults to the last 30 days and refuses bad or reversed ranges', () => {
    expect(resolveRange(undefined, undefined, '2026-12-05')).toEqual({
      from: '2026-11-06',
      to: '2026-12-05',
    });
    expect(resolveRange('2026-12-01', '2026-12-05', '2026-12-05')).toEqual({
      from: '2026-12-01',
      to: '2026-12-05',
    });
    expect(resolveRange('2026-12-06', '2026-12-05', '2026-12-05')).toBeNull();
    expect(resolveRange('2024-01-01', '2026-12-05', '2026-12-05')).toBeNull();
    expect(resolveRange('nope', undefined, '2026-12-05')).toBeNull();
  });

  it('prints clock times without rounding into the wrong hour', () => {
    expect(clockOf(539.6)).toBe('09:00');
    expect(clockOf(605)).toBe('10:05');
  });
});

describe('AttendanceInsightsService access', () => {
  const prisma: any = {
    student: { findMany: jest.fn().mockResolvedValue([]) },
    studentAttendance: { findMany: jest.fn().mockResolvedValue([]) },
    class: { findMany: jest.fn().mockResolvedValue([]) },
  };
  const settings: any = {
    today: jest.fn(async () => '2026-12-05'),
    values: jest.fn(async () => ({})),
  };
  const access: any = {
    permissionsOf: jest.fn(),
    has: jest.fn(),
    assertCanSeeStudentReport: jest.fn(),
    // The real rule (it needs no database)
    studentReportScope: (u: any) => StaffAccessService.prototype.studentReportScope.call({}, u),
  };
  const service = new AttendanceInsightsService(prisma, settings, access, {} as any);
  const teacher = { userId: 'u-t', role: UserRole.STAFF, staffId: 'staff-t' };

  beforeEach(() => jest.clearAllMocks());

  it('limits staff to the students in the classes they teach', async () => {
    access.permissionsOf.mockResolvedValue([P.MARK_ATTENDANCE]);
    access.has.mockResolvedValue(false);
    const r = await service.students(teacher, {});
    expect(r.scope).toBe('mine');
    expect(r.canNotify).toBe(false);
    const where = JSON.stringify(prisma.student.findMany.mock.calls[0][0].where);
    expect(where).toContain('staff-t');
    expect(where).toContain('ACTIVE');
    expect(where).not.toContain('primarySupervisorId');
  });

  it('keeps staff to their own students even with View reports or Manage students', async () => {
    access.permissionsOf.mockResolvedValue([P.VIEW_REPORTS, P.MANAGE_STUDENTS]);
    access.has.mockResolvedValue(true);
    const r = await service.students(teacher, {});
    expect(r.scope).toBe('mine');
    expect(r.canNotify).toBe(true);
  });

  it('opens every student to administrators and managers', async () => {
    expect((await service.students({ userId: 'a', role: UserRole.ADMINISTRATOR }, {})).scope).toBe(
      'all'
    );
    expect(
      (await service.students({ userId: 'm', role: UserRole.MANAGER, staffId: 'staff-m' }, {}))
        .scope
    ).toBe('all');
  });

  it('refuses students and bad dates', async () => {
    await expect(
      service.students({ userId: 's', role: UserRole.STUDENT }, {})
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      service.students(teacher, { from: '2026-12-09', to: '2026-12-01' })
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('only lets administrators and View reports send alerts', async () => {
    access.has.mockResolvedValue(false);
    await expect(service.notifyStudents(teacher, ['x'], {})).rejects.toBeInstanceOf(
      ForbiddenException
    );
  });
});
