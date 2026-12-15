import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AttendanceSource, AttendanceStatus, RegisterStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';
import { minutesOfDayInTimezone } from '../common/dates/institute-dates';
import { parseTime, parseTimeWindow } from '../settings/settings.definitions';
import { AttendanceService } from './attendance.service';
import {
  AUTO_ABSENT_REMARK,
  isAutoAbsent,
  checkInTime,
  checkPlace,
  placeRules,
  type Coordinates,
  type PlaceCheck,
} from './self-check';

/** "07:30" from minutes after midnight. */
const clock = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/** YYYY-MM-DD of a @db.Date column. */
const dateOnly = (d: Date) => d.toISOString().slice(0, 10);

/** Present or Late: the student was in class, so they can check out. */
const attended = (status: AttendanceStatus) =>
  status === AttendanceStatus.PRESENT || status === AttendanceStatus.LATE;

/**
 * Self attendance:
 * - Staff check in and out themselves from anywhere, within the check-in hours.
 * - A teacher starts self check-in on today's class register; while it is open, students on the
 *   register press Check in (with the place check when that setting is on). Closing check-in marks
 *   everyone else Absent.
 * Teachers and administrators can still correct any mark in the register.
 */
@Injectable()
export class SelfAttendanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
    private readonly attendance: AttendanceService
  ) {}

  // ---------------------------------------------------------------- place

  private placeError(check: Exclude<PlaceCheck, { ok: true }>): HttpException {
    switch (check.reason) {
      case 'NOT_SET_UP':
        return new ForbiddenException({
          statusCode: 403,
          code: 'SELF_CHECK_IN_NOT_SET_UP',
          message:
            'Self check-in is not set up yet. An administrator needs to add the institute network or location in Settings.',
        });
      case 'NEED_LOCATION':
        return new BadRequestException({
          statusCode: 400,
          code: 'LOCATION_REQUIRED',
          message: 'Allow location access, or connect to the institute Wi-Fi, to check in.',
        });
      default:
        return new ForbiddenException({
          statusCode: 403,
          code: 'NOT_AT_INSTITUTE',
          message:
            check.distanceMeters !== undefined
              ? `You seem to be about ${check.distanceMeters} m from the institute. Check in when you are there, or connect to the institute Wi-Fi.`
              : 'Connect to the institute Wi-Fi to check in.',
        });
    }
  }

  // ---------------------------------------------------------------- staff

  private async staffIdOf(user: { staffId?: string; role: string }): Promise<string> {
    if (!user.staffId) {
      throw new ForbiddenException(
        'Only staff accounts check in. Administrators without a staff profile have no attendance.'
      );
    }
    return user.staffId;
  }

  /**
   * Today's record and the check-in hours (staff "My attendance" screen). Staff check in from
   * anywhere (no institute Wi-Fi or location needed); only the check-in hours apply.
   */
  async staffToday(user: { staffId?: string; role: string }, now = new Date()) {
    const staffId = await this.staffIdOf(user);
    const values = await this.settings.values();
    const timezone = values.timezone;
    const date = await this.settings.today(now);
    const record = await this.prisma.staffAttendance.findUnique({
      where: { staffId_attendanceDate: { staffId, attendanceDate: new Date(date) } },
    });
    const window = parseTimeWindow(values.staffCheckInWindow)!;
    const minute = minutesOfDayInTimezone(timezone, now);
    return {
      date,
      record: record && this.staffRecordView(record),
      window: { start: clock(window.start), end: clock(window.end) },
      lateAfter: values.staffLateAfter,
      open: minute >= window.start && minute <= window.end,
    };
  }

  async staffCheckIn(user: { userId: string; staffId?: string; role: string }, now = new Date()) {
    const staffId = await this.staffIdOf(user);
    const values = await this.settings.values();
    const timezone = values.timezone;
    const date = await this.settings.today(now);
    const attendanceDate = new Date(date);

    const existing = await this.prisma.staffAttendance.findUnique({
      where: { staffId_attendanceDate: { staffId, attendanceDate } },
    });
    if (existing?.checkInAt) return this.staffRecordView(existing);
    if (existing) {
      throw new ConflictException(
        'Your attendance for today was already marked by an administrator.'
      );
    }

    const window = parseTimeWindow(values.staffCheckInWindow)!;
    const minute = minutesOfDayInTimezone(timezone, now);
    if (minute < window.start || minute > window.end) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'OUTSIDE_CHECK_IN_HOURS',
        message: `Check-in is open from ${clock(window.start)} to ${clock(window.end)}. Ask an administrator to mark you if you missed it.`,
      });
    }

    const lateAfter = parseTime(values.staffLateAfter) ?? window.end;
    const record = await this.prisma.staffAttendance.create({
      data: {
        staffId,
        attendanceDate,
        status: minute > lateAfter ? AttendanceStatus.LATE : AttendanceStatus.PRESENT,
        markedBy: user.userId,
        markedAt: now,
        source: AttendanceSource.SELF_CHECK_IN,
        checkInAt: now,
      },
    });
    return this.staffRecordView(record);
  }

  async staffCheckOut(user: { userId: string; staffId?: string; role: string }, now = new Date()) {
    const staffId = await this.staffIdOf(user);
    const date = await this.settings.today(now);
    const record = await this.prisma.staffAttendance.findUnique({
      where: { staffId_attendanceDate: { staffId, attendanceDate: new Date(date) } },
    });
    if (!record?.checkInAt) throw new BadRequestException('Check in first.');
    if (record.checkOutAt) return this.staffRecordView(record);

    const updated = await this.prisma.staffAttendance.update({
      where: { id: record.id },
      data: { checkOutAt: now },
    });
    return this.staffRecordView(updated);
  }

  private staffRecordView(r: {
    attendanceDate: Date;
    status: AttendanceStatus;
    source: AttendanceSource;
    checkInAt: Date | null;
    checkOutAt: Date | null;
    checkInVia: string | null;
    remarks: string | null;
  }) {
    return {
      date: dateOnly(r.attendanceDate),
      status: r.status,
      source: r.source,
      checkInAt: r.checkInAt,
      checkOutAt: r.checkOutAt,
      checkInVia: r.checkInVia,
      remarks: r.remarks,
    };
  }

  // ---------------------------------------------------------------- teacher: class check-in

  private async todaysRegister(registerId: string, now = new Date()) {
    const register = await this.prisma.studentAttendanceRegister.findUnique({
      where: { id: registerId },
      include: {
        class: { select: { name: true } },
        attendanceRecords: {
          select: { studentId: true, status: true, markedAt: true, source: true },
        },
      },
    });
    if (!register) throw new NotFoundException(`Register with ID ${registerId} not found`);
    const today = await this.settings.today(now);
    return { register, today, isToday: dateOnly(register.attendanceDate) === today };
  }

  /**
   * Start (or reopen) student self check-in on today's register. Reopening keeps the first
   * opening time, so the Late rule still counts from when class check-in first opened.
   */
  async startClassCheckIn(registerId: string, now = new Date()) {
    const { register, isToday } = await this.todaysRegister(registerId, now);
    if (!isToday) throw new BadRequestException("Self check-in only works on today's register.");
    await this.prisma.studentAttendanceRegister.update({
      where: { id: registerId },
      data: {
        ...(!register.selfCheckInOpenedAt && { selfCheckInOpenedAt: now }),
        selfCheckInClosedAt: null,
      },
    });
    return this.classCheckInState(registerId, now);
  }

  /** The teacher's view: whether check-in is open and who has checked in. */
  async classCheckInState(registerId: string, now = new Date()) {
    const { register } = await this.todaysRegister(registerId, now);
    const open = !!register.selfCheckInOpenedAt && !register.selfCheckInClosedAt;
    const roster = register.rosterSnapshot as string[];
    const values = await this.settings.values();
    return {
      registerId,
      className: register.class.name,
      date: dateOnly(register.attendanceDate),
      open,
      openedAt: register.selfCheckInOpenedAt,
      closedAt: register.selfCheckInClosedAt,
      lateAfterMinutes: Number(values.studentLateAfterMinutes),
      total: roster.length,
      checkedIn: register.attendanceRecords.filter((r) => r.source === AttendanceSource.SELF_QR)
        .length,
      marked: register.attendanceRecords.length,
    };
  }

  /** Stop check-in; students who have no mark yet become Absent. Returns the register. */
  async closeClassCheckIn(registerId: string, closedByUserId: string, now = new Date()) {
    const { register } = await this.todaysRegister(registerId, now);
    const roster = register.rosterSnapshot as string[];
    const marked = new Set(register.attendanceRecords.map((r) => r.studentId));
    const missing = roster.filter((id) => !marked.has(id));

    await this.prisma.$transaction([
      this.prisma.studentAttendanceRegister.update({
        where: { id: registerId },
        data: { selfCheckInClosedAt: now, status: RegisterStatus.SAVED },
      }),
      ...(missing.length > 0
        ? [
            this.prisma.studentAttendance.createMany({
              data: missing.map((studentId) => ({
                registerId,
                studentId,
                status: AttendanceStatus.ABSENT,
                remarks: AUTO_ABSENT_REMARK,
                markedBy: closedByUserId,
                markedAt: now,
                source: AttendanceSource.MARKED,
              })),
              skipDuplicates: true,
            }),
          ]
        : []),
    ]);

    return this.attendance.openRegister({
      classId: register.classId,
      attendanceDate: dateOnly(register.attendanceDate),
    });
  }

  // ---------------------------------------------------------------- student

  private studentIdOf(user: { studentId?: string; role: string }): string {
    if (user.role !== 'STUDENT' || !user.studentId)
      throw new ForbiddenException('Only students check in to classes.');
    return user.studentId;
  }

  /** Today's registers for this student's classes, with their own mark (student check-in screen). */
  async studentToday(user: { studentId?: string; role: string }, now = new Date()) {
    const studentId = this.studentIdOf(user);
    const today = await this.settings.today(now);
    const values = await this.settings.values();
    const registers = await this.prisma.studentAttendanceRegister.findMany({
      where: { attendanceDate: new Date(today) },
      include: {
        class: { select: { name: true } },
        attendanceRecords: {
          where: { studentId },
          select: {
            status: true,
            markedAt: true,
            source: true,
            remarks: true,
            checkInAt: true,
            checkOutAt: true,
          },
        },
      },
    });
    const mine = registers.filter((r) => (r.rosterSnapshot as string[]).includes(studentId));
    // While check-in is open again, an automatic "did not check in" Absent shows as not checked in yet
    const markOf = (r: (typeof mine)[number]) => {
      const mark = r.attendanceRecords[0];
      const open = !!r.selfCheckInOpenedAt && !r.selfCheckInClosedAt;
      return mark && open && isAutoAbsent(mark) ? undefined : mark;
    };
    return {
      date: today,
      requiresPlace: values.studentNetworkCheck === 'on',
      autoCheckIn: values.studentAutoCheckIn === 'on',
      usesLocation: values.studentNetworkCheck === 'on' && !!placeRules(values).location,
      classes: mine.map((r) => {
        const mark = markOf(r);
        return {
          registerId: r.id,
          className: r.class.name,
          open: !!r.selfCheckInOpenedAt && !r.selfCheckInClosedAt,
          status: mark?.status ?? null,
          markedAt: mark?.markedAt ?? null,
          selfMarked: mark?.source === AttendanceSource.SELF_QR,
          checkInAt: mark ? checkInTime(mark) : null,
          checkOutAt: mark?.checkOutAt ?? null,
          canCheckOut: !!mark && attended(mark.status) && !mark.checkOutAt,
        };
      }),
    };
  }

  async studentCheckIn(
    user: { userId: string; studentId?: string; role: string },
    input: { registerId: string },
    ip: string,
    coords?: Coordinates | null,
    now = new Date()
  ) {
    const studentId = this.studentIdOf(user);
    const nowMs = now.getTime();

    const today = await this.settings.today(now);
    // Today's register for this class, with check-in open right now
    const [register] = await this.prisma.studentAttendanceRegister.findMany({
      where: {
        id: input.registerId,
        attendanceDate: new Date(today),
        selfCheckInOpenedAt: { not: null },
        selfCheckInClosedAt: null,
      },
      include: { class: { select: { name: true } } },
    });
    if (!register) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'CHECK_IN_CLOSED',
        message: 'Check-in for this class is not open right now. Your teacher opens it in class.',
      });
    }
    if (!(register.rosterSnapshot as string[]).includes(studentId)) {
      throw new ForbiddenException(`You are not on the register for ${register.class.name}.`);
    }

    const existing = await this.prisma.studentAttendance.findUnique({
      where: { registerId_studentId: { registerId: register.id, studentId } },
    });
    // An automatic Absent from closing check-in can still be replaced while check-in is open again
    const replacing = !!existing && isAutoAbsent(existing);
    if (existing && !replacing) {
      return {
        className: register.class.name,
        date: today,
        status: existing.status,
        markedAt: existing.markedAt,
        alreadyMarked: true,
      };
    }

    const values = await this.settings.values();
    if (values.studentNetworkCheck === 'on') {
      const check = checkPlace(placeRules(values), ip, coords);
      if (!check.ok) throw this.placeError(check);
    }

    const lateAfterMs = Number(values.studentLateAfterMinutes) * 60_000;
    const late = nowMs - register.selfCheckInOpenedAt!.getTime() > lateAfterMs;
    const mark = {
      status: late ? AttendanceStatus.LATE : AttendanceStatus.PRESENT,
      markedBy: user.userId,
      markedAt: now,
      source: AttendanceSource.SELF_QR,
      checkInAt: now,
    };
    if (replacing) {
      // Only if the automatic Absent is still there (the teacher may have changed it meanwhile)
      const { count } = await this.prisma.studentAttendance.updateMany({
        where: {
          id: existing!.id,
          status: AttendanceStatus.ABSENT,
          remarks: AUTO_ABSENT_REMARK,
          source: AttendanceSource.MARKED,
        },
        data: { ...mark, remarks: null },
      });
      const latest = await this.prisma.studentAttendance.findUnique({
        where: { registerId_studentId: { registerId: register.id, studentId } },
      });
      return {
        className: register.class.name,
        date: today,
        status: latest!.status,
        markedAt: latest!.markedAt,
        alreadyMarked: count === 0,
      };
    }
    let record;
    try {
      record = await this.prisma.studentAttendance.create({
        data: { registerId: register.id, studentId, ...mark },
      });
    } catch (err) {
      // Marked at the same moment (the teacher closed check-in or saved the register): keep that mark
      if ((err as { code?: string }).code !== 'P2002') throw err;
      const marked = await this.prisma.studentAttendance.findUnique({
        where: { registerId_studentId: { registerId: register.id, studentId } },
      });
      return {
        className: register.class.name,
        date: today,
        status: marked!.status,
        markedAt: marked!.markedAt,
        alreadyMarked: true,
      };
    }
    return {
      className: register.class.name,
      date: today,
      status: record.status,
      markedAt: record.markedAt,
      alreadyMarked: false,
    };
  }

  /**
   * Check out of today's class. Needs a Present or Late mark for today (the student's own
   * check-in, or the teacher's mark); a second check-out is refused. Check-in does not need to
   * be open, so students can check out after the teacher has closed it.
   */
  async studentCheckOut(
    user: { userId: string; studentId?: string; role: string },
    input: { registerId: string },
    now = new Date()
  ) {
    const studentId = this.studentIdOf(user);
    const today = await this.settings.today(now);
    const [register, record] = await Promise.all([
      this.prisma.studentAttendanceRegister.findUnique({
        where: { id: input.registerId },
        select: { id: true, attendanceDate: true, class: { select: { name: true } } },
      }),
      this.prisma.studentAttendance.findUnique({
        where: { registerId_studentId: { registerId: input.registerId, studentId } },
      }),
    ]);
    if (!register || dateOnly(register.attendanceDate) !== today) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'NOT_TODAY',
        message: "You can only check out of today's class.",
      });
    }
    if (!record || !attended(record.status)) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'NOT_CHECKED_IN',
        message: `Check in to ${register.class.name} first.`,
      });
    }
    if (record.checkOutAt) {
      throw new ConflictException({
        statusCode: 409,
        code: 'ALREADY_CHECKED_OUT',
        message: `You already checked out of ${register.class.name}.`,
        checkOutAt: record.checkOutAt,
      });
    }

    // Only if still not checked out and still Present/Late (two taps, or a teacher's change)
    const { count } = await this.prisma.studentAttendance.updateMany({
      where: {
        id: record.id,
        checkOutAt: null,
        status: { in: [AttendanceStatus.PRESENT, AttendanceStatus.LATE] },
      },
      data: { checkOutAt: now },
    });
    if (count === 0) {
      throw new ConflictException({
        statusCode: 409,
        code: 'ALREADY_CHECKED_OUT',
        message: `You already checked out of ${register.class.name}.`,
      });
    }
    return {
      className: register.class.name,
      date: today,
      status: record.status,
      checkInAt: checkInTime(record),
      checkOutAt: now,
    };
  }
}
