import { ForbiddenException } from '@nestjs/common';
import { AttendanceStatus, RegisterStatus, UserRole } from '@prisma/client';
import { ClassAccessService } from './class-access.service';
import { AttendanceTrackerService } from './attendance-tracker.service';

describe('ClassAccessService (staff take attendance only for their classes)', () => {
  const prisma = {
    classTeacher: { findMany: jest.fn() },
    studentAttendanceRegister: { findUnique: jest.fn() },
    class: { findMany: jest.fn() },
  };
  const access = new ClassAccessService(prisma as any);
  const staff = { role: UserRole.STAFF, staffId: 'staff-1' };
  const admin = { role: UserRole.ADMINISTRATOR };

  beforeEach(() => {
    [
      prisma.classTeacher.findMany,
      prisma.studentAttendanceRegister.findUnique,
      prisma.class.findMany,
    ].forEach((m) => m.mockReset());
    prisma.classTeacher.findMany.mockResolvedValue([{ classId: 'class-a' }]);
  });

  it('lets administrators and super admins into every class', async () => {
    expect(await access.teachableClassIds(admin)).toBeNull();
    expect(await access.teachableClassIds({ role: UserRole.SUPER_ADMIN })).toBeNull();
    await expect(access.assertCanTeach(admin, 'class-b')).resolves.toBeUndefined();
    expect(prisma.classTeacher.findMany).not.toHaveBeenCalled();
  });

  it('lets staff into the classes they teach only', async () => {
    await expect(access.assertCanTeach(staff, 'class-a')).resolves.toBeUndefined();
    await expect(access.assertCanTeach(staff, 'class-b')).rejects.toBeInstanceOf(
      ForbiddenException
    );
  });

  it('checks registers by their class', async () => {
    prisma.studentAttendanceRegister.findUnique.mockResolvedValue({ classId: 'class-b' });
    await expect(access.assertCanTeachRegister(staff, 'reg-1')).rejects.toBeInstanceOf(
      ForbiddenException
    );
    prisma.studentAttendanceRegister.findUnique.mockResolvedValue({ classId: 'class-a' });
    await expect(access.assertCanTeachRegister(staff, 'reg-1')).resolves.toBeUndefined();
  });

  it('gives a staff account without a staff profile no classes', async () => {
    expect(await access.teachableClassIds({ role: UserRole.STAFF })).toEqual([]);
  });

  it('lists only own classes for the register picker', async () => {
    prisma.class.findMany.mockResolvedValue([]);
    await access.registerClasses(staff);
    expect(prisma.class.findMany.mock.calls[0][0].where).toEqual({
      status: 'ACTIVE',
      id: { in: ['class-a'] },
    });
    await access.registerClasses(admin);
    expect(prisma.class.findMany.mock.calls[1][0].where).toEqual({ status: 'ACTIVE' });
  });
});

describe('AttendanceTrackerService (one day for administrators)', () => {
  const mark = (studentId: string, status: AttendanceStatus, day: string) => ({
    studentId,
    status,
    register: { attendanceDate: new Date(day), class: { name: 'GST Batch A' } },
    student: { firstName: studentId, lastName: 'Test' },
  });
  const prisma = {
    class: {
      findMany: jest.fn().mockResolvedValue([
        {
          id: 'a',
          name: 'GST Batch A',
          _count: { enrollments: 3 },
          teachers: [{ staff: { id: 's1', firstName: 'Anita', lastName: 'Menon' } }],
        },
        { id: 'b', name: 'Income Tax B', _count: { enrollments: 2 }, teachers: [] },
        { id: 'c', name: 'Company Law C', _count: { enrollments: 4 }, teachers: [] },
      ]),
    },
    studentAttendanceRegister: {
      findMany: jest.fn().mockResolvedValue([
        {
          id: 'reg-a',
          classId: 'a',
          status: RegisterStatus.SAVED,
          rosterSnapshot: ['x', 'y', 'z'],
          selfCheckInOpenedAt: null,
          selfCheckInClosedAt: null,
          attendanceRecords: [{ status: 'PRESENT' }, { status: 'LATE' }, { status: 'ABSENT' }],
        },
        {
          id: 'reg-b',
          classId: 'b',
          status: RegisterStatus.DRAFT,
          rosterSnapshot: ['p', 'q'],
          selfCheckInOpenedAt: new Date(),
          selfCheckInClosedAt: null,
          attendanceRecords: [{ status: 'PRESENT' }],
        },
      ]),
    },
    staff: {
      findMany: jest.fn().mockResolvedValue([
        {
          id: 's1',
          firstName: 'Anita',
          lastName: 'Menon',
          designation: 'Faculty',
          _count: { classAssignments: 1 },
        },
        {
          id: 's2',
          firstName: 'Rahul',
          lastName: 'Nair',
          designation: 'Faculty',
          _count: { classAssignments: 0 },
        },
        {
          id: 's3',
          firstName: 'Demo',
          lastName: 'Staff',
          designation: 'Faculty',
          _count: { classAssignments: 0 },
        },
      ]),
    },
    staffAttendance: {
      findMany: jest.fn().mockResolvedValue([
        {
          staffId: 's1',
          status: 'PRESENT',
          source: 'SELF_CHECK_IN',
          checkInAt: new Date(),
          checkOutAt: null,
          checkInVia: 'network',
        },
        {
          staffId: 's2',
          status: 'LATE',
          source: 'SELF_CHECK_IN',
          checkInAt: new Date(),
          checkOutAt: null,
          checkInVia: 'location',
        },
      ]),
    },
    studentAttendance: {
      findMany: jest.fn().mockResolvedValue([
        // Newest first: "x" absent three classes running, "y" came back last time
        mark('x', AttendanceStatus.ABSENT, '2026-11-28'),
        mark('y', AttendanceStatus.PRESENT, '2026-11-28'),
        mark('x', AttendanceStatus.ABSENT, '2026-11-27'),
        mark('y', AttendanceStatus.ABSENT, '2026-11-27'),
        mark('x', AttendanceStatus.ABSENT, '2026-11-26'),
        mark('y', AttendanceStatus.ABSENT, '2026-11-26'),
      ]),
    },
  };
  const settings = { today: jest.fn().mockResolvedValue('2026-11-28') };
  const tracker = new AttendanceTrackerService(prisma as any, settings as any);

  it('summarises classes, staff and students absent three classes in a row', async () => {
    const day = await tracker.day();
    expect(day.date).toBe('2026-11-28');
    expect(day.classes.map((c) => [c.name, c.status, c.present, c.late, c.absent])).toEqual([
      ['GST Batch A', 'SAVED', 1, 1, 1],
      ['Income Tax B', 'IN_PROGRESS', 1, 0, 0],
      ['Company Law C', 'NOT_TAKEN', 0, 0, 0],
    ]);
    expect(day.classes[0].teachers).toEqual([{ id: 's1', name: 'Anita Menon' }]);
    expect(day.staff.map((s) => [s.name, s.status, s.classes])).toEqual([
      ['Anita Menon', 'PRESENT', 1],
      ['Rahul Nair', 'LATE', 0],
      ['Demo Staff', 'NOT_IN', 0],
    ]);
    expect(day.attention.map((a) => a.studentId)).toEqual(['x']);
    expect(day.totals).toMatchObject({
      studentsMarked: 4,
      studentsAttended: 3,
      attendancePercent: 75,
      classes: 3,
      classesTaken: 1,
      classesInProgress: 1,
      staff: 3,
      staffIn: 2,
      staffLate: 1,
      needsAttention: 1,
    });
  });

  it('rejects a malformed date', async () => {
    await expect(tracker.day('28-11-2026')).rejects.toThrow('Invalid date format');
  });
});
