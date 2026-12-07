import { AttendanceStatus } from '@prisma/client';

/**
 * Attendance insight rules, kept free of the database so they are easy to test.
 * Attendance % = 100 × (present + late) / (present + late + absent), as in the monthly reports;
 * days without a mark do not count.
 */

/** A student is flagged after this many marked classes in a row as Absent (as on the tracker) */
export const ABSENT_STREAK = 3;
/** How many recent marks the dot strip shows */
export const RECENT_MARKS = 10;
/** Default range: the last 30 days */
export const DEFAULT_RANGE_DAYS = 30;
/** The longest range one request may cover */
export const MAX_RANGE_DAYS = 366;

const DAY_MS = 24 * 60 * 60 * 1000;

export interface Mark {
  /** YYYY-MM-DD */
  date: string;
  status: AttendanceStatus;
}

export interface Totals {
  present: number;
  late: number;
  absent: number;
  marked: number;
  /** null when nothing was marked */
  percent: number | null;
}

export function totals(marks: Pick<Mark, 'status'>[]): Totals {
  const count = (s: AttendanceStatus) => marks.filter((m) => m.status === s).length;
  const present = count(AttendanceStatus.PRESENT);
  const late = count(AttendanceStatus.LATE);
  const absent = count(AttendanceStatus.ABSENT);
  const marked = present + late + absent;
  return {
    present,
    late,
    absent,
    marked,
    percent: marked === 0 ? null : Math.round(((present + late) / marked) * 1000) / 10,
  };
}

/** Newest first, at most `limit` */
export function recent(marks: Mark[], limit = RECENT_MARKS): Mark[] {
  return [...marks]
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
    .slice(0, limit);
}

/** Whether the newest ABSENT_STREAK marks are all Absent */
export function absentStreak(newestFirst: Mark[]): boolean {
  return (
    newestFirst.length >= ABSENT_STREAK &&
    newestFirst.slice(0, ABSENT_STREAK).every((m) => m.status === AttendanceStatus.ABSENT)
  );
}

const isDay = (v: unknown): v is string =>
  typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v));

export const addDays = (day: string, n: number) =>
  new Date(Date.parse(day) + n * DAY_MS).toISOString().slice(0, 10);

/**
 * The date range to report on: given dates, or the last 30 days up to `today`.
 * Returns null when the dates are invalid, reversed or too far apart.
 */
export function resolveRange(
  from: string | undefined,
  to: string | undefined,
  today: string
): { from: string; to: string } | null {
  const end = to ?? today;
  const start = from ?? addDays(end, -(DEFAULT_RANGE_DAYS - 1));
  if (!isDay(start) || !isDay(end) || start > end) return null;
  if ((Date.parse(end) - Date.parse(start)) / DAY_MS > MAX_RANGE_DAYS) return null;
  return { from: start, to: end };
}

/** "09:05" from minutes after midnight */
export const clockOf = (minutes: number) => {
  const m = Math.round(minutes);
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};
