import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { AttendanceSource, AttendanceStatus } from '@prisma/client';
import { SelfAttendanceService } from './self-attendance.service';
import {
  AUTO_ABSENT_REMARK,
  checkPlace,
  distanceMeters,
  ipAllowed,
  placeRules,
} from './self-check';
import { SETTING_DEFINITIONS } from '../settings/settings.definitions';

const defaults = Object.fromEntries(
  Object.entries(SETTING_DEFINITIONS).map(([k, d]) => [k, d.defaultValue])
) as Record<keyof typeof SETTING_DEFINITIONS, string>;

describe('self check rules', () => {
  it('matches exact addresses and ranges ending in a dot', () => {
    expect(ipAllowed('::ffff:192.168.1.48', ['192.168.1.'])).toBe(true);
    expect(ipAllowed('103.21.4.17', ['103.21.4.17'])).toBe(true);
    expect(ipAllowed('103.21.4.170', ['103.21.4.17'])).toBe(false);
    expect(ipAllowed('', ['192.168.1.'])).toBe(false);
  });

  it('measures distance in metres', () => {
    // About 111 m per 0.001° of latitude
    const d = distanceMeters(
      { latitude: 9.931, longitude: 76.267 },
      { latitude: 9.932, longitude: 76.267 }
    );
    expect(d).toBeGreaterThan(105);
    expect(d).toBeLessThan(117);
  });

  it('needs the network or the location, and says why not', () => {
    const none = placeRules({
      attendanceNetworks: '',
      attendanceLocation: '',
      attendanceRadiusMeters: '150',
    });
    expect(checkPlace(none, '1.2.3.4')).toEqual({ ok: false, reason: 'NOT_SET_UP' });

    const both = placeRules({
      attendanceNetworks: '192.168.1.',
      attendanceLocation: '9.931, 76.267',
      attendanceRadiusMeters: '150',
    });
    expect(checkPlace(both, '192.168.1.9')).toEqual({ ok: true, via: 'network' });
    expect(checkPlace(both, '8.8.8.8')).toEqual({ ok: false, reason: 'NEED_LOCATION' });
    expect(checkPlace(both, '8.8.8.8', { latitude: 9.9312, longitude: 76.2671 })).toEqual({
      ok: true,
      via: 'location',
    });
    expect(checkPlace(both, '8.8.8.8', { latitude: 9.95, longitude: 76.267 })).toMatchObject({
      ok: false,
      reason: 'NOT_AT_INSTITUTE',
    });
  });
});

describe('SelfAttendanceService', () => {
  // 2026-11-26 04:00 UTC = 09:30 in Asia/Kolkata
  const at = (hhmmIst: string) => new Date(`2026-11-26T${hhmmIst}:00+05:30`);
  let values: Record<string, string>;
  let prisma: any;
  let service: SelfAttendanceService;

  beforeEach(() => {
    values = { ...defaults, attendanceNetworks: '192.168.1.' };
    prisma = {
      staffAttendance: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn(async ({ data }) => data),
        update: jest.fn(),
      },
      studentAttendanceRegister: { findUnique: jest.fn(), findMany: jest.fn(), update: jest.fn() },
      studentAttendance: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn(async ({ data }) => data),
        createMany: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      $transaction: jest.fn(),
    };
    const settings: any = {
      values: jest.fn(async () => values),
      today: jest.fn(async () => '2026-11-26'),
    };
    service = new SelfAttendanceService(prisma, settings, { openRegister: jest.fn() } as any);
  });

  const staff = { userId: 'u-staff', staffId: 'staff-1', role: 'STAFF' };
  const student = { userId: 'u-stu', studentId: 'stu-1', role: 'STUDENT' };

  describe('staff check-in', () => {
    it('marks Present before the late time, from anywhere', async () => {
      const r = await service.staffCheckIn(staff, at('09:00'));
      expect(r.status).toBe(AttendanceStatus.PRESENT);
      expect(r.checkInVia ?? null).toBeNull();
      expect(prisma.staffAttendance.create.mock.calls[0][0].data.source).toBe(
        AttendanceSource.SELF_CHECK_IN
      );
    });

    it('marks Late after the late time', async () => {
      const r = await service.staffCheckIn(staff, at('10:15'));
      expect(r.status).toBe(AttendanceStatus.LATE);
    });

    it('refuses outside check-in hours', async () => {
      await expect(service.staffCheckIn(staff, at('13:00'))).rejects.toBeInstanceOf(
        BadRequestException
      );
    });

    it('needs no institute network or location, even when none is set up', async () => {
      values.attendanceNetworks = '';
      values.attendanceLocation = '';
      await expect(service.staffCheckIn(staff, at('09:00'))).resolves.toMatchObject({
        status: AttendanceStatus.PRESENT,
      });
    });

    it('refuses when an administrator already marked the day', async () => {
      prisma.staffAttendance.findUnique.mockResolvedValue({ status: 'ABSENT', checkInAt: null });
      await expect(service.staffCheckIn(staff, at('09:00'))).rejects.toBeInstanceOf(
        ConflictException
      );
    });

    it('is only for staff profiles', async () => {
      await expect(
        service.staffCheckIn({ userId: 'a', role: 'ADMINISTRATOR' }, at('09:00'))
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  describe('student check-in', () => {
    const openedAt = at('09:00');
    const register = (over: Record<string, unknown> = {}) => ({
      id: 'reg-1',
      rosterSnapshot: ['stu-1', 'stu-2'],
      selfCheckInOpenedAt: openedAt,
      selfCheckInClosedAt: null,
      class: { name: 'GST Batch A' },
      ...over,
    });
    const reg1 = { registerId: 'reg-1' };

    it('marks Present when check-in is open', async () => {
      prisma.studentAttendanceRegister.findMany.mockResolvedValue([register()]);
      const now = at('09:05');
      const r = await service.studentCheckIn(student, reg1, '8.8.8.8', null, now);
      expect(r).toMatchObject({
        className: 'GST Batch A',
        status: AttendanceStatus.PRESENT,
        alreadyMarked: false,
      });
      expect(prisma.studentAttendance.create.mock.calls[0][0].data.source).toBe(
        AttendanceSource.SELF_QR
      );
      expect(prisma.studentAttendance.create.mock.calls[0][0].data.checkInAt).toEqual(now);
    });

    it('marks Late after the set minutes', async () => {
      prisma.studentAttendanceRegister.findMany.mockResolvedValue([register()]);
      const now = at('09:20');
      const r = await service.studentCheckIn(student, reg1, '8.8.8.8', null, now);
      expect(r.status).toBe(AttendanceStatus.LATE);
    });

    it('refuses when check-in for that class is not open today', async () => {
      prisma.studentAttendanceRegister.findMany.mockResolvedValue([]);
      const now = at('09:05');
      await expect(
        service.studentCheckIn(student, reg1, '8.8.8.8', null, now)
      ).rejects.toBeInstanceOf(BadRequestException);
      const where = prisma.studentAttendanceRegister.findMany.mock.calls[0][0].where;
      expect(where).toMatchObject({
        id: 'reg-1',
        selfCheckInOpenedAt: { not: null },
        selfCheckInClosedAt: null,
      });
      expect(prisma.studentAttendance.create).not.toHaveBeenCalled();
    });

    it('refuses students who are not on the register', async () => {
      prisma.studentAttendanceRegister.findMany.mockResolvedValue([
        register({ rosterSnapshot: ['stu-2'] }),
      ]);
      const now = at('09:05');
      await expect(service.studentCheckIn(student, reg1, '', null, now)).rejects.toBeInstanceOf(
        ForbiddenException
      );
    });

    it('keeps an existing mark', async () => {
      prisma.studentAttendanceRegister.findMany.mockResolvedValue([register()]);
      prisma.studentAttendance.findUnique.mockResolvedValue({
        status: 'ABSENT',
        markedAt: openedAt,
      });
      const now = at('09:05');
      const r = await service.studentCheckIn(student, reg1, '', null, now);
      expect(r).toMatchObject({ status: 'ABSENT', alreadyMarked: true });
      expect(prisma.studentAttendance.create).not.toHaveBeenCalled();
    });

    it('replaces an automatic "did not check in" Absent when check-in is reopened (as Late)', async () => {
      prisma.studentAttendanceRegister.findMany.mockResolvedValue([register()]);
      const autoAbsent = {
        id: 'mark-1',
        status: 'ABSENT',
        remarks: AUTO_ABSENT_REMARK,
        source: 'MARKED',
        markedAt: at('10:00'),
      };
      prisma.studentAttendance.findUnique.mockResolvedValueOnce(autoAbsent).mockResolvedValueOnce({
        ...autoAbsent,
        status: AttendanceStatus.LATE,
        markedAt: at('10:30'),
      });
      const r = await service.studentCheckIn(student, reg1, '', null, at('10:30'));
      expect(r).toMatchObject({ status: AttendanceStatus.LATE, alreadyMarked: false });
      const call = prisma.studentAttendance.updateMany.mock.calls[0][0];
      expect(call.where).toMatchObject({
        id: 'mark-1',
        status: AttendanceStatus.ABSENT,
        remarks: AUTO_ABSENT_REMARK,
      });
      expect(call.data).toMatchObject({
        status: AttendanceStatus.LATE,
        source: AttendanceSource.SELF_QR,
        remarks: null,
      });
      expect(prisma.studentAttendance.create).not.toHaveBeenCalled();
    });

    it('keeps an Absent the teacher chose, even when check-in is open', async () => {
      prisma.studentAttendanceRegister.findMany.mockResolvedValue([register()]);
      prisma.studentAttendance.findUnique.mockResolvedValue({
        status: 'ABSENT',
        remarks: 'Sick leave',
        source: 'MARKED',
        markedAt: openedAt,
      });
      const r = await service.studentCheckIn(student, reg1, '', null, at('10:30'));
      expect(r).toMatchObject({ status: 'ABSENT', alreadyMarked: true });
      expect(prisma.studentAttendance.updateMany).not.toHaveBeenCalled();
    });

    it('shows an automatic Absent as "not checked in" on the student screen while check-in is open again', async () => {
      const autoAbsent = {
        status: 'ABSENT',
        remarks: AUTO_ABSENT_REMARK,
        source: 'MARKED',
        markedAt: at('10:00'),
      };
      prisma.studentAttendanceRegister.findMany.mockResolvedValue([
        { ...register(), attendanceRecords: [autoAbsent] },
        {
          ...register({ id: 'reg-2', selfCheckInClosedAt: at('10:00') }),
          attendanceRecords: [autoAbsent],
        },
      ]);
      const today = await service.studentToday(student, at('10:30'));
      expect(today.classes.map((c) => [c.open, c.status])).toEqual([
        [true, null],
        [false, 'ABSENT'],
      ]);
    });

    it('also checks the place when the setting is on', async () => {
      values.studentNetworkCheck = 'on';
      prisma.studentAttendanceRegister.findMany.mockResolvedValue([register()]);
      const now = at('09:05');
      await expect(
        service.studentCheckIn(student, reg1, '8.8.8.8', null, now)
      ).rejects.toBeInstanceOf(ForbiddenException);
      await expect(
        service.studentCheckIn(student, reg1, '192.168.1.7', null, now)
      ).resolves.toMatchObject({
        status: AttendanceStatus.PRESENT,
      });
    });
  });

  describe('student check-out', () => {
    const todayRegister = {
      id: 'reg-1',
      attendanceDate: new Date('2026-11-26'),
      class: { name: 'GST Batch A' },
    };
    const mark = (over: Record<string, unknown> = {}) => ({
      id: 'att-1',
      status: AttendanceStatus.PRESENT,
      source: AttendanceSource.SELF_QR,
      markedAt: at('09:05'),
      checkInAt: at('09:05'),
      checkOutAt: null,
      ...over,
    });
    const reg1 = { registerId: 'reg-1' };

    it('records the check-out time after a check-in, even once check-in is closed', async () => {
      prisma.studentAttendanceRegister.findUnique.mockResolvedValue(todayRegister);
      prisma.studentAttendance.findUnique.mockResolvedValue(mark());
      const now = at('16:30');
      const r = await service.studentCheckOut(student, reg1, now);
      expect(r).toMatchObject({ checkInAt: at('09:05'), checkOutAt: now });
      expect(prisma.studentAttendance.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'att-1',
          checkOutAt: null,
          status: { in: [AttendanceStatus.PRESENT, AttendanceStatus.LATE] },
        },
        data: { checkOutAt: now },
      });
    });

    it('refuses without a check-in, or when marked Absent', async () => {
      prisma.studentAttendanceRegister.findUnique.mockResolvedValue(todayRegister);
      prisma.studentAttendance.findUnique.mockResolvedValue(null);
      await expect(service.studentCheckOut(student, reg1, at('16:30'))).rejects.toBeInstanceOf(
        BadRequestException
      );
      prisma.studentAttendance.findUnique.mockResolvedValue(
        mark({ status: AttendanceStatus.ABSENT, checkInAt: null })
      );
      await expect(service.studentCheckOut(student, reg1, at('16:30'))).rejects.toBeInstanceOf(
        BadRequestException
      );
      expect(prisma.studentAttendance.updateMany).not.toHaveBeenCalled();
    });

    it('refuses a second check-out', async () => {
      prisma.studentAttendanceRegister.findUnique.mockResolvedValue(todayRegister);
      prisma.studentAttendance.findUnique.mockResolvedValue(mark({ checkOutAt: at('16:00') }));
      await expect(service.studentCheckOut(student, reg1, at('16:30'))).rejects.toBeInstanceOf(
        ConflictException
      );
      expect(prisma.studentAttendance.updateMany).not.toHaveBeenCalled();
    });

    it('refuses when two check-outs race and the other one won', async () => {
      prisma.studentAttendanceRegister.findUnique.mockResolvedValue(todayRegister);
      prisma.studentAttendance.findUnique.mockResolvedValue(mark());
      prisma.studentAttendance.updateMany.mockResolvedValue({ count: 0 });
      await expect(service.studentCheckOut(student, reg1, at('16:30'))).rejects.toBeInstanceOf(
        ConflictException
      );
    });

    it("refuses a register that is not today's", async () => {
      prisma.studentAttendanceRegister.findUnique.mockResolvedValue({
        ...todayRegister,
        attendanceDate: new Date('2026-11-25'),
      });
      prisma.studentAttendance.findUnique.mockResolvedValue(mark());
      await expect(service.studentCheckOut(student, reg1, at('16:30'))).rejects.toBeInstanceOf(
        BadRequestException
      );
    });

    it('shows check-in and check-out times and whether Check Out is offered', async () => {
      prisma.studentAttendanceRegister.findMany.mockResolvedValue([
        {
          id: 'reg-1',
          rosterSnapshot: ['stu-1'],
          selfCheckInOpenedAt: at('09:00'),
          selfCheckInClosedAt: at('10:00'),
          class: { name: 'GST Batch A' },
          attendanceRecords: [mark()],
        },
        {
          id: 'reg-2',
          rosterSnapshot: ['stu-1'],
          selfCheckInOpenedAt: at('09:00'),
          selfCheckInClosedAt: null,
          class: { name: 'Income Tax B' },
          // Checked in before check-in times were stored: the time is in markedAt
          attendanceRecords: [mark({ checkInAt: null, checkOutAt: at('15:00') })],
        },
      ]);
      const today = await service.studentToday(student, at('16:00'));
      expect(today.classes.map((c) => [c.checkInAt, c.checkOutAt, c.canCheckOut])).toEqual([
        [at('09:05'), null, true],
        [at('09:05'), at('15:00'), false],
      ]);
    });
  });

  it('reopening check-in keeps the first opening time, so Late still counts from then', async () => {
    const register = {
      id: 'reg-1',
      attendanceDate: new Date('2026-11-26'),
      selfCheckInOpenedAt: at('09:00'),
      selfCheckInClosedAt: at('10:00'),
      rosterSnapshot: [],
      class: { name: 'GST Batch A' },
      attendanceRecords: [],
    };
    prisma.studentAttendanceRegister.findUnique.mockResolvedValue(register);
    await service.startClassCheckIn('reg-1', at('10:30'));
    expect(prisma.studentAttendanceRegister.update.mock.calls[0][0].data).toEqual({
      selfCheckInClosedAt: null,
    });

    prisma.studentAttendanceRegister.findUnique.mockResolvedValue({
      ...register,
      selfCheckInOpenedAt: null,
      selfCheckInClosedAt: null,
    });
    await service.startClassCheckIn('reg-1', at('09:00'));
    expect(prisma.studentAttendanceRegister.update.mock.calls[1][0].data).toEqual({
      selfCheckInOpenedAt: at('09:00'),
      selfCheckInClosedAt: null,
    });
  });

  it('closing check-in marks students without a mark Absent', async () => {
    prisma.studentAttendanceRegister.findUnique.mockResolvedValue({
      id: 'reg-1',
      classId: 'class-1',
      attendanceDate: new Date('2026-11-26'),
      rosterSnapshot: ['stu-1', 'stu-2'],
      class: { name: 'GST Batch A' },
      attendanceRecords: [{ studentId: 'stu-1', status: 'PRESENT', source: 'SELF_QR' }],
    });
    await service.closeClassCheckIn('reg-1', 'u-teacher', at('10:00'));
    const absent = prisma.studentAttendance.createMany.mock.calls[0][0].data;
    expect(absent).toEqual([
      expect.objectContaining({
        studentId: 'stu-2',
        status: AttendanceStatus.ABSENT,
        markedBy: 'u-teacher',
      }),
    ]);
  });
});
