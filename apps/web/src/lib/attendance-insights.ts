import { apiClient } from './api';

/** Attendance over a date range: students (search, totals, history, alerts) and staff. */

export type MarkStatus = 'PRESENT' | 'LATE' | 'ABSENT';

export interface Totals {
  present: number;
  late: number;
  absent: number;
  marked: number;
  /** null when nothing was marked in the range */
  percent: number | null;
}

export interface RecentMark {
  date: string;
  status: MarkStatus;
}

export interface StudentRow extends Totals {
  studentId: string;
  name: string;
  admissionId: string;
  classes: string[];
  /** Newest first, at most 10 */
  recent: RecentMark[];
  /** Absent in the last 3 marked classes */
  absentStreak: boolean;
}

export interface StudentList {
  from: string;
  to: string;
  /** "mine": only students in the classes this staff member teaches */
  scope: 'all' | 'mine';
  canNotify: boolean;
  truncated: boolean;
  classes: Array<{ id: string; name: string }>;
  rows: StudentRow[];
}

export interface StudentHistory extends Totals {
  from: string;
  to: string;
  student: { id: string; name: string; admissionId: string; classes: string[] };
  days: Array<{
    date: string;
    className: string;
    status: MarkStatus;
    markedAt: string;
    selfCheckIn: boolean;
    markedBy: string | null;
    /** The student's own check-in and check-out (null when they did not) */
    checkInAt: string | null;
    checkOutAt: string | null;
    remarks: string | null;
  }>;
}

export interface StaffRow extends Totals {
  staffId: string;
  code: string;
  name: string;
  designation: string;
  department: string;
  selfCheckIns: number;
  /** "09:12", institute time */
  averageCheckIn: string | null;
  lastCheckIn: string | null;
  recent: RecentMark[];
}

export interface StaffHistory extends Totals {
  from: string;
  to: string;
  staff: { id: string; code: string; name: string; designation: string };
  days: Array<{
    date: string;
    status: MarkStatus;
    checkInAt: string | null;
    checkOutAt: string | null;
    selfCheckIn: boolean;
    remarks: string | null;
  }>;
}

export interface Range {
  from?: string;
  to?: string;
}

const clean = <T extends object>(o: T) =>
  Object.fromEntries(
    Object.entries(o).filter(([, v]) => v !== undefined && v !== '')
  ) as Partial<T>;

export const insightsApi = {
  students: async (q: Range & { search?: string; classId?: string }): Promise<StudentList> =>
    (await apiClient.get('/attendance/insights/students', { params: clean(q) })).data,
  student: async (id: string, q: Range): Promise<StudentHistory> =>
    (await apiClient.get(`/attendance/insights/students/${id}`, { params: clean(q) })).data,
  notify: async (
    studentIds: string[],
    q: Range
  ): Promise<{ sent: number; skipped: number; emailed: boolean }> =>
    (await apiClient.post('/attendance/insights/students/notify', { studentIds, ...clean(q) }))
      .data,
  staff: async (
    q: Range & { search?: string }
  ): Promise<{ from: string; to: string; rows: StaffRow[] }> =>
    (await apiClient.get('/attendance/insights/staff', { params: clean(q) })).data,
  staffMember: async (id: string, q: Range): Promise<StaffHistory> =>
    (await apiClient.get(`/attendance/insights/staff/${id}`, { params: clean(q) })).data,
};

/** Below this % is red, below WATCH_BELOW amber */
export const RISK_BELOW = 75;
export const WATCH_BELOW = 85;

export type Band = 'risk' | 'watch' | 'ok' | 'none';
export function band(percent: number | null): Band {
  if (percent === null) return 'none';
  if (percent < RISK_BELOW) return 'risk';
  if (percent < WATCH_BELOW) return 'watch';
  return 'ok';
}

/** YYYY-MM-DD, n days after `day` */
export function shiftDay(day: string, n: number): string {
  return new Date(Date.parse(day) + n * 86_400_000).toISOString().slice(0, 10);
}

/** Quick ranges ending today */
export function presetRange(
  preset: 'week' | 'month' | '30' | '90',
  today: string
): Required<Range> {
  if (preset === 'week') {
    const dow = new Date(`${today}T00:00:00Z`).getUTCDay(); // 0 = Sunday
    return { from: shiftDay(today, -((dow + 6) % 7)), to: today };
  }
  if (preset === 'month') return { from: `${today.slice(0, 8)}01`, to: today };
  return { from: shiftDay(today, preset === '30' ? -29 : -89), to: today };
}

const csvCell = (v: string | number | null) => {
  const s = v === null ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
export const toCsv = (rows: Array<Array<string | number | null>>) =>
  rows.map((r) => r.map(csvCell).join(',')).join('\n');

export function studentsCsv(list: Pick<StudentList, 'from' | 'to'>, rows: StudentRow[]): string {
  return toCsv([
    [`Student attendance ${list.from} to ${list.to}`],
    [],
    [
      'Student',
      'Admission ID',
      'Classes',
      'Present',
      'Late',
      'Absent',
      'Marked',
      'Attendance %',
      'Absent 3 in a row',
    ],
    ...rows.map((r) => [
      r.name,
      r.admissionId,
      r.classes.join('; '),
      r.present,
      r.late,
      r.absent,
      r.marked,
      r.percent,
      r.absentStreak ? 'Yes' : '',
    ]),
  ]);
}

export function staffCsv(list: { from: string; to: string }, rows: StaffRow[]): string {
  return toCsv([
    [`Staff attendance ${list.from} to ${list.to}`],
    [],
    [
      'Staff',
      'Staff ID',
      'Designation',
      'Present',
      'Late',
      'Absent',
      'Attendance %',
      'Self check-ins',
      'Average check-in',
    ],
    ...rows.map((r) => [
      r.name,
      r.code,
      r.designation,
      r.present,
      r.late,
      r.absent,
      r.percent,
      r.selfCheckIns,
      r.averageCheckIn,
    ]),
  ]);
}

export function downloadCsv(name: string, csv: string) {
  const blob = new Blob([`﻿${csv}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
