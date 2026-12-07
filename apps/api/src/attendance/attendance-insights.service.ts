import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AttendanceSource,
  AttendanceStatus,
  ClassStatus,
  EnrollmentStatus,
  Prisma,
  StaffPermissionType,
  UserRole,
  UserStatus,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';
import { StaffAccessService, type AccessUser } from '../auth/staff-access.service';
import { NotificationsService, type Recipient } from '../notifications/notifications.service';
import { renderEmail } from '../notifications/email-template';
import { minutesOfDayInTimezone } from '../common/dates/institute-dates';
import {
  absentStreak,
  addDays,
  clockOf,
  recent,
  resolveRange,
  totals,
  type Mark,
} from './attendance-insights';

const fullName = (p: { firstName: string; lastName: string }) =>
  `${p.firstName} ${p.lastName}`.trim();
const dateOnly = (d: Date) => d.toISOString().slice(0, 10);
const isAdmin = (role: UserRole) =>
  role === UserRole.ADMINISTRATOR || role === UserRole.SUPER_ADMIN;

/** How far back the recent-marks strip and the absence streak look */
const RECENT_LOOKBACK_DAYS = 90;
/** Most students one list returns */
const MAX_STUDENTS = 500;
/** Most students one alert may go to */
export const MAX_NOTIFY = 200;
/** Permissions that open every student's attendance (others see the students they teach or supervise) */
const SEE_ALL: StaffPermissionType[] = [
  StaffPermissionType.VIEW_REPORTS,
  StaffPermissionType.MANAGE_STUDENTS,
];

export interface InsightUser extends AccessUser {
  studentId?: string | null;
}

/** Students' and staff members' attendance over a date range: search, totals, history, alerts. */
@Injectable()
export class AttendanceInsightsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
    private readonly access: StaffAccessService,
    private readonly notifications: NotificationsService
  ) {}

  private async range(from?: string, to?: string) {
    const r = resolveRange(from, to, await this.settings.today());
    if (!r)
      throw new BadRequestException(
        'Use dates like 2026-12-01, with the start before the end (at most a year).'
      );
    return r;
  }

  /**
   * Which students this user may list: null = all (administrators, staff with View reports or
   * Manage students); otherwise those in classes they teach or whose work they supervise.
   */
  private async scope(user: InsightUser): Promise<Prisma.StudentWhereInput | null> {
    if (isAdmin(user.role)) return null;
    if (user.role === UserRole.STUDENT || !user.staffId)
      throw new ForbiddenException('Access denied');
    const held = await this.access.permissionsOf(user);
    if (SEE_ALL.some((p) => held.includes(p))) return null;
    return {
      OR: [
        { primarySupervisorId: user.staffId },
        {
          classEnrollments: { some: { class: { teachers: { some: { staffId: user.staffId } } } } },
        },
      ],
    };
  }

  /** Can this user send low-attendance alerts? */
  async canNotify(user: InsightUser): Promise<boolean> {
    if (isAdmin(user.role)) return true;
    if (!user.staffId) return false;
    return await this.access.has(user, StaffPermissionType.VIEW_REPORTS);
  }

  // ---------------------------------------------------------------- students

  async students(
    user: InsightUser,
    q: { search?: string; classId?: string; from?: string; to?: string }
  ) {
    const { from, to } = await this.range(q.from, q.to);
    const scope = await this.scope(user);
    const words = (q.search ?? '').trim().split(/\s+/).filter(Boolean).slice(0, 4);

    const where: Prisma.StudentWhereInput = {
      user: { status: { not: UserStatus.INACTIVE } },
      AND: [
        q.classId
          ? { classEnrollments: { some: { classId: q.classId, status: EnrollmentStatus.ACTIVE } } }
          : { classEnrollments: { some: {} } },
        ...(scope ? [scope] : []),
        ...words.map((w) => ({
          OR: [
            { firstName: { contains: w, mode: Prisma.QueryMode.insensitive } },
            { lastName: { contains: w, mode: Prisma.QueryMode.insensitive } },
            { admissionId: { contains: w, mode: Prisma.QueryMode.insensitive } },
          ],
        })),
      ],
    };
    const students = await this.prisma.student.findMany({
      where,
      orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
      take: MAX_STUDENTS + 1,
      select: {
        id: true,
        firstName: true,
        lastName: true,
        admissionId: true,
        classEnrollments: {
          where: { status: EnrollmentStatus.ACTIVE },
          select: { class: { select: { id: true, name: true } } },
        },
      },
    });
    const truncated = students.length > MAX_STUDENTS;
    const list = students.slice(0, MAX_STUDENTS);

    const lookback = addDays(to, -RECENT_LOOKBACK_DAYS);
    const marks = list.length
      ? await this.prisma.studentAttendance.findMany({
          where: {
            studentId: { in: list.map((s) => s.id) },
            register: {
              attendanceDate: {
                gte: new Date(from < lookback ? from : lookback),
                lte: new Date(to),
              },
              ...(q.classId && { classId: q.classId }),
            },
          },
          select: { studentId: true, status: true, register: { select: { attendanceDate: true } } },
        })
      : [];
    const byStudent = new Map<string, Mark[]>();
    for (const m of marks) {
      const arr = byStudent.get(m.studentId) ?? [];
      arr.push({ date: dateOnly(m.register.attendanceDate), status: m.status });
      byStudent.set(m.studentId, arr);
    }

    const rows = list.map((s) => {
      const all = byStudent.get(s.id) ?? [];
      const inRange = all.filter((m) => m.date >= from && m.date <= to);
      const newest = recent(all.filter((m) => m.date >= lookback));
      return {
        studentId: s.id,
        name: fullName(s),
        admissionId: s.admissionId,
        classes: s.classEnrollments.map((e) => e.class.name),
        ...totals(inRange),
        recent: newest,
        absentStreak: absentStreak(newest),
      };
    });

    // Classes for the filter: every active class, or the ones this staff member teaches
    const classes = await this.prisma.class.findMany({
      where: {
        status: ClassStatus.ACTIVE,
        ...(scope && { teachers: { some: { staffId: user.staffId! } } }),
      },
      orderBy: { name: 'asc' },
      select: { id: true, name: true },
    });

    return {
      from,
      to,
      scope: scope ? ('mine' as const) : ('all' as const),
      classes,
      canNotify: await this.canNotify(user),
      truncated,
      rows,
    };
  }

  /** One student's marks, day by day, with who marked them. */
  async studentHistory(user: InsightUser, studentId: string, q: { from?: string; to?: string }) {
    await this.access.assertCanViewStudent(user, studentId, SEE_ALL);
    const { from, to } = await this.range(q.from, q.to);
    const student = await this.prisma.student.findUnique({
      where: { id: studentId },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        admissionId: true,
        classEnrollments: {
          where: { status: EnrollmentStatus.ACTIVE },
          select: { class: { select: { name: true } } },
        },
      },
    });
    if (!student) throw new NotFoundException('Student not found');

    const marks = await this.prisma.studentAttendance.findMany({
      where: {
        studentId,
        register: { attendanceDate: { gte: new Date(from), lte: new Date(to) } },
      },
      orderBy: [{ register: { attendanceDate: 'desc' } }, { markedAt: 'desc' }],
      select: {
        status: true,
        remarks: true,
        markedAt: true,
        markedBy: true,
        source: true,
        register: { select: { attendanceDate: true, class: { select: { name: true } } } },
      },
    });

    // Names of the people who marked them
    const markerIds = [
      ...new Set(marks.filter((m) => m.source === AttendanceSource.MARKED).map((m) => m.markedBy)),
    ];
    const markers = markerIds.length
      ? await this.prisma.user.findMany({
          where: { id: { in: markerIds } },
          select: {
            id: true,
            email: true,
            role: true,
            staffProfile: { select: { firstName: true, lastName: true } },
          },
        })
      : [];
    const markerName = new Map(
      markers.map((u) => [
        u.id,
        u.staffProfile ? fullName(u.staffProfile) : isAdmin(u.role) ? 'Administrator' : u.email,
      ])
    );

    const days = marks.map((m) => ({
      date: dateOnly(m.register.attendanceDate),
      className: m.register.class.name,
      status: m.status,
      markedAt: m.markedAt,
      selfCheckIn: m.source === AttendanceSource.SELF_QR,
      markedBy: m.source === AttendanceSource.SELF_QR ? null : (markerName.get(m.markedBy) ?? null),
      remarks: m.remarks,
    }));

    return {
      from,
      to,
      student: {
        id: student.id,
        name: fullName(student),
        admissionId: student.admissionId,
        classes: student.classEnrollments.map((e) => e.class.name),
      },
      ...totals(days),
      days,
    };
  }

  /**
   * Low-attendance alert: an in-app notification (and email, when emails are on) to each student,
   * with their attendance for the range. Students the user may not see are skipped.
   */
  async notifyStudents(user: InsightUser, studentIds: string[], q: { from?: string; to?: string }) {
    if (!(await this.canNotify(user))) {
      throw new ForbiddenException('Access denied. Required permission: VIEW_REPORTS');
    }
    const ids = [...new Set(studentIds)].slice(0, MAX_NOTIFY);
    if (ids.length === 0) throw new BadRequestException('Choose at least one student');
    const { from, to } = await this.range(q.from, q.to);
    const scope = await this.scope(user);

    const students = await this.prisma.student.findMany({
      where: { id: { in: ids }, ...(scope ?? {}) },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        user: { select: { id: true, email: true, status: true } },
        attendanceRecords: {
          where: { register: { attendanceDate: { gte: new Date(from), lte: new Date(to) } } },
          select: { status: true },
        },
      },
    });
    const values = await this.settings.values();
    const emailsOn = await this.notifications.emailsOn();
    const pretty = (d: string) =>
      new Intl.DateTimeFormat('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(new Date(d));

    let sent = 0;
    let skipped = 0;
    for (const s of students) {
      const t = totals(s.attendanceRecords);
      if (t.percent === null) {
        skipped++;
        continue;
      }
      const name = fullName(s);
      const attended = t.present + t.late;
      const body = `Your attendance from ${pretty(from)} to ${pretty(to)} is ${t.percent}% (${attended} of ${t.marked} classes). Please attend your classes regularly, and talk to your teacher if something is stopping you.`;
      const link = '/student/check-in';
      const { html, text } = renderEmail(
        {
          greeting: `Hello ${s.firstName},`,
          intro: body,
          details: [
            ['Attendance', `${t.percent}%`],
            ['Present', String(t.present)],
            ['Late', String(t.late)],
            ['Absent', String(t.absent)],
          ],
          action: { label: 'Open your attendance', url: `${this.notifications.appUrl}${link}` },
        },
        values.instituteName
      );
      const r: Recipient = { userId: s.user.id, email: s.user.email, name, status: s.user.status };
      sent += await this.notifications.notify(
        this.prisma,
        [r],
        {
          type: 'LOW_ATTENDANCE',
          title: `Your attendance is ${t.percent}%`,
          body,
          link,
          email: { subject: `Your attendance is ${t.percent}%`, html, text },
        },
        emailsOn
      );
    }
    return { sent, skipped: skipped + (ids.length - students.length), emailed: emailsOn };
  }

  // ---------------------------------------------------------------- staff (administrators)

  async staff(q: { search?: string; from?: string; to?: string }) {
    const { from, to } = await this.range(q.from, q.to);
    const timezone = (await this.settings.values()).timezone;
    const words = (q.search ?? '').trim().split(/\s+/).filter(Boolean).slice(0, 4);
    const staff = await this.prisma.staff.findMany({
      where: {
        user: { status: { not: UserStatus.INACTIVE } },
        AND: words.map((w) => ({
          OR: [
            { firstName: { contains: w, mode: Prisma.QueryMode.insensitive } },
            { lastName: { contains: w, mode: Prisma.QueryMode.insensitive } },
            { staffId: { contains: w, mode: Prisma.QueryMode.insensitive } },
            { designation: { contains: w, mode: Prisma.QueryMode.insensitive } },
          ],
        })),
      },
      orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
      take: MAX_STUDENTS,
      select: {
        id: true,
        staffId: true,
        firstName: true,
        lastName: true,
        designation: true,
        department: true,
      },
    });
    const records = staff.length
      ? await this.prisma.staffAttendance.findMany({
          where: {
            staffId: { in: staff.map((s) => s.id) },
            attendanceDate: { gte: new Date(from), lte: new Date(to) },
          },
          orderBy: { attendanceDate: 'desc' },
          select: {
            staffId: true,
            attendanceDate: true,
            status: true,
            checkInAt: true,
            checkOutAt: true,
            source: true,
          },
        })
      : [];
    const byStaff = new Map<string, typeof records>();
    for (const r of records) byStaff.set(r.staffId, [...(byStaff.get(r.staffId) ?? []), r]);

    const rows = staff.map((s) => {
      const mine = byStaff.get(s.id) ?? [];
      const checkIns = mine
        .filter((r) => r.checkInAt)
        .map((r) => minutesOfDayInTimezone(timezone, r.checkInAt!));
      return {
        staffId: s.id,
        code: s.staffId,
        name: fullName(s),
        designation: s.designation,
        department: s.department,
        ...totals(mine),
        selfCheckIns: mine.filter((r) => r.source === AttendanceSource.SELF_CHECK_IN).length,
        averageCheckIn: checkIns.length
          ? clockOf(checkIns.reduce((a, b) => a + b, 0) / checkIns.length)
          : null,
        lastCheckIn: mine.find((r) => r.checkInAt)?.checkInAt ?? null,
        recent: recent(mine.map((r) => ({ date: dateOnly(r.attendanceDate), status: r.status }))),
      };
    });
    return { from, to, rows };
  }

  /** One staff member's days in the range. */
  async staffHistory(staffId: string, q: { from?: string; to?: string }) {
    const { from, to } = await this.range(q.from, q.to);
    const staff = await this.prisma.staff.findUnique({
      where: { id: staffId },
      select: { id: true, staffId: true, firstName: true, lastName: true, designation: true },
    });
    if (!staff) throw new NotFoundException('Staff member not found');
    const records = await this.prisma.staffAttendance.findMany({
      where: { staffId, attendanceDate: { gte: new Date(from), lte: new Date(to) } },
      orderBy: { attendanceDate: 'desc' },
      select: {
        attendanceDate: true,
        status: true,
        checkInAt: true,
        checkOutAt: true,
        source: true,
        remarks: true,
      },
    });
    const days = records.map((r) => ({
      date: dateOnly(r.attendanceDate),
      status: r.status,
      checkInAt: r.checkInAt,
      checkOutAt: r.checkOutAt,
      selfCheckIn: r.source === AttendanceSource.SELF_CHECK_IN,
      remarks: r.remarks,
    }));
    return {
      from,
      to,
      staff: {
        id: staff.id,
        code: staff.staffId,
        name: fullName(staff),
        designation: staff.designation,
      },
      ...totals(days.map((d) => ({ status: d.status as AttendanceStatus }))),
      days,
    };
  }
}
