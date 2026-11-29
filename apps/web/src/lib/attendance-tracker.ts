import { apiClient } from './api';

/** One day of attendance across every class and staff member (administrators). */
export interface TrackerDay {
  date: string;
  totals: {
    studentsMarked: number;
    studentsAttended: number;
    attendancePercent: number | null;
    classes: number;
    classesTaken: number;
    classesInProgress: number;
    staff: number;
    staffIn: number;
    staffLate: number;
    needsAttention: number;
  };
  classes: TrackerClass[];
  staff: TrackerStaff[];
  attention: Array<{ studentId: string; name: string; className: string; absentInARow: number }>;
}

export interface TrackerClass {
  id: string;
  name: string;
  teachers: Array<{ id: string; name: string }>;
  students: number;
  registerId: string | null;
  status: 'NOT_TAKEN' | 'IN_PROGRESS' | 'SAVED';
  checkInOpen: boolean;
  present: number;
  late: number;
  absent: number;
  marked: number;
}

export interface TrackerStaff {
  id: string;
  name: string;
  designation: string;
  classes: number;
  status: 'PRESENT' | 'LATE' | 'ABSENT' | 'NOT_IN';
  checkInAt: string | null;
  checkOutAt: string | null;
  via: 'network' | 'location' | null;
  selfCheckIn: boolean;
}

export const trackerApi = {
  day: async (date?: string): Promise<TrackerDay> =>
    (await apiClient.get('/attendance/tracker', { params: date ? { date } : {} })).data,
};

const csvCell = (value: string | number | null | undefined) => {
  const text = value === null || value === undefined ? '' : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

/** The day as a spreadsheet (CSV): classes, then staff, then students to follow up. */
export function trackerCsv(
  day: TrackerDay,
  classes: TrackerClass[],
  staff: TrackerStaff[],
  clock: (iso: string | null) => string
): string {
  const rows: Array<Array<string | number | null>> = [
    [`Attendance on ${day.date}`],
    [],
    ['Class', 'Teachers', 'Status', 'Students', 'Present', 'Late', 'Absent', 'Not marked'],
    ...classes.map((c) => [
      c.name,
      c.teachers.map((t) => t.name).join('; '),
      CLASS_STATUS_LABEL[c.status],
      c.students,
      c.present,
      c.late,
      c.absent,
      Math.max(0, c.students - c.marked),
    ]),
    [],
    [
      'Staff',
      'Designation',
      'Status',
      'Checked in',
      'Checked out',
      'Confirmed by',
      'Classes taught',
    ],
    ...staff.map((s) => [
      s.name,
      s.designation,
      STAFF_STATUS_LABEL[s.status],
      clock(s.checkInAt),
      clock(s.checkOutAt),
      s.via === 'network'
        ? 'Wi-Fi'
        : s.via === 'location'
          ? 'Location'
          : s.selfCheckIn
            ? 'Self check-in'
            : s.status === 'NOT_IN'
              ? ''
              : 'Marked by admin',
      s.classes,
    ]),
  ];
  if (day.attention.length) {
    rows.push(
      [],
      ['Absent several classes in a row', 'Class'],
      ...day.attention.map((a) => [a.name, a.className])
    );
  }
  return rows.map((r) => r.map(csvCell).join(',')).join('\r\n');
}

export const CLASS_STATUS_LABEL: Record<TrackerClass['status'], string> = {
  SAVED: 'Saved',
  IN_PROGRESS: 'In progress',
  NOT_TAKEN: 'Not taken',
};

export const STAFF_STATUS_LABEL: Record<TrackerStaff['status'], string> = {
  PRESENT: 'Present',
  LATE: 'Late',
  ABSENT: 'Absent',
  NOT_IN: 'Not in yet',
};
