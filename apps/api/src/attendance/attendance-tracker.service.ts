import { BadRequestException, Injectable } from '@nestjs/common';
import {
  AttendanceStatus,
  ClassStatus,
  EnrollmentStatus,
  RegisterStatus,
  UserStatus,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';

const DAY_MS = 24 * 60 * 60 * 1000;
/** A student is flagged after this many marked classes in a row as Absent */
export const ABSENT_STREAK = 3;
/** How far back the absence check looks */
const STREAK_LOOKBACK_DAYS = 30;

export type ClassDayStatus = 'NOT_TAKEN' | 'IN_PROGRESS' | 'SAVED';
export type StaffDayStatus = 'PRESENT' | 'LATE' | 'ABSENT' | 'NOT_IN';

const fullName = (p: { firstName: string; lastName: string }) =>
  `${p.firstName} ${p.lastName}`.trim();
const dateOnly = (d: Date) => d.toISOString().slice(0, 10);

/**
 * Attendance tracker for administrators: one day across every class and every staff member.
 * Classes have no timetable, so every active class is listed with its register for the day (if any).
 */
@Injectable()
export class AttendanceTrackerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService
  ) {}

  async day(date?: string) {
    const day = date ?? (await this.settings.today());
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || isNaN(Date.parse(day))) {
      throw new BadRequestException('Invalid date format. Use YYYY-MM-DD');
    }
    const attendanceDate = new Date(day);
    const lookback = new Date(attendanceDate.getTime() - STREAK_LOOKBACK_DAYS * DAY_MS);

    const [classes, registers, staff, staffRecords, recent] = await Promise.all([
      this.prisma.class.findMany({
        where: { status: ClassStatus.ACTIVE },
        orderBy: { name: 'asc' },
        select: {
          id: true,
          name: true,
          _count: { select: { enrollments: { where: { status: EnrollmentStatus.ACTIVE } } } },
          teachers: {
            select: { staff: { select: { id: true, firstName: true, lastName: true } } },
          },
        },
      }),
      this.prisma.studentAttendanceRegister.findMany({
        where: { attendanceDate },
        select: {
          id: true,
          classId: true,
          status: true,
          rosterSnapshot: true,
          selfCheckInOpenedAt: true,
          selfCheckInClosedAt: true,
          attendanceRecords: { select: { status: true } },
        },
      }),
      this.prisma.staff.findMany({
        where: { user: { status: UserStatus.ACTIVE } },
        orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
        select: {
          id: true,
          firstName: true,
          lastName: true,
          designation: true,
          _count: { select: { classAssignments: true } },
        },
      }),
      this.prisma.staffAttendance.findMany({
        where: { attendanceDate },
        select: {
          staffId: true,
          status: true,
          source: true,
          checkInAt: true,
          checkOutAt: true,
          checkInVia: true,
        },
      }),
      // Recent marks, newest first, for the "absent several classes in a row" check
      this.prisma.studentAttendance.findMany({
        where: { register: { attendanceDate: { gt: lookback, lte: attendanceDate } } },
        orderBy: { register: { attendanceDate: 'desc' } },
        select: {
          studentId: true,
          status: true,
          register: { select: { attendanceDate: true, class: { select: { name: true } } } },
          student: { select: { firstName: true, lastName: true } },
        },
      }),
    ]);

    // ---- Classes
    const registerByClass = new Map(registers.map((r) => [r.classId, r]));
    const classRows = classes.map((c) => {
      const register = registerByClass.get(c.id);
      const count = (s: AttendanceStatus) =>
        register?.attendanceRecords.filter((r) => r.status === s).length ?? 0;
      const present = count(AttendanceStatus.PRESENT);
      const late = count(AttendanceStatus.LATE);
      const absent = count(AttendanceStatus.ABSENT);
      const roster = Array.isArray(register?.rosterSnapshot)
        ? (register!.rosterSnapshot as unknown[]).length
        : c._count.enrollments;
      const checkInOpen = !!register?.selfCheckInOpenedAt && !register.selfCheckInClosedAt;
      const status: ClassDayStatus = !register
        ? 'NOT_TAKEN'
        : register.status === RegisterStatus.SAVED && !checkInOpen
          ? 'SAVED'
          : 'IN_PROGRESS';
      return {
        id: c.id,
        name: c.name,
        teachers: c.teachers.map((t) => ({ id: t.staff.id, name: fullName(t.staff) })),
        students: roster,
        registerId: register?.id ?? null,
        status,
        checkInOpen,
        present,
        late,
        absent,
        marked: present + late + absent,
      };
    });

    // ---- Staff
    const recordByStaff = new Map(staffRecords.map((r) => [r.staffId, r]));
    const teaching = new Map<string, number>();
    for (const c of classRows)
      for (const t of c.teachers) teaching.set(t.id, (teaching.get(t.id) ?? 0) + 1);
    const staffRows = staff.map((s) => {
      const record = recordByStaff.get(s.id);
      const status: StaffDayStatus = !record
        ? 'NOT_IN'
        : record.status === AttendanceStatus.LATE
          ? 'LATE'
          : record.status === AttendanceStatus.ABSENT
            ? 'ABSENT'
            : 'PRESENT';
      return {
        id: s.id,
        name: fullName(s),
        designation: s.designation,
        classes: teaching.get(s.id) ?? 0,
        status,
        checkInAt: record?.checkInAt ?? null,
        checkOutAt: record?.checkOutAt ?? null,
        via: (record?.checkInVia as 'network' | 'location' | null) ?? null,
        selfCheckIn: record ? record.source !== 'MARKED' : false,
      };
    });

    // ---- Students absent from their last few marked classes
    const streaks = new Map<
      string,
      { name: string; className: string; marks: AttendanceStatus[]; lastPresent?: string }
    >();
    for (const r of recent) {
      const entry = streaks.get(r.studentId) ?? {
        name: fullName(r.student),
        className: r.register.class.name,
        marks: [],
      };
      if (entry.marks.length < ABSENT_STREAK) entry.marks.push(r.status);
      streaks.set(r.studentId, entry);
    }
    const attention = [...streaks.entries()]
      .filter(
        ([, e]) =>
          e.marks.length === ABSENT_STREAK && e.marks.every((m) => m === AttendanceStatus.ABSENT)
      )
      .map(([studentId, e]) => ({
        studentId,
        name: e.name,
        className: e.className,
        absentInARow: ABSENT_STREAK,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));

    // ---- Totals
    const marked = classRows.reduce((n, c) => n + c.marked, 0);
    const attended = classRows.reduce((n, c) => n + c.present + c.late, 0);
    return {
      date: dateOnly(attendanceDate),
      totals: {
        studentsMarked: marked,
        studentsAttended: attended,
        attendancePercent: marked ? Math.round((attended / marked) * 100) : null,
        classes: classRows.length,
        classesTaken: classRows.filter((c) => c.status === 'SAVED').length,
        classesInProgress: classRows.filter((c) => c.status === 'IN_PROGRESS').length,
        staff: staffRows.length,
        staffIn: staffRows.filter((s) => s.status === 'PRESENT' || s.status === 'LATE').length,
        staffLate: staffRows.filter((s) => s.status === 'LATE').length,
        needsAttention: attention.length,
      },
      classes: classRows,
      staff: staffRows,
      attention,
    };
  }
}
