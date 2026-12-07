'use client';

import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { MarkStatus } from '@/lib/attendance-insights';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DAY_STYLE: Record<MarkStatus, string> = {
  PRESENT: 'bg-emerald-500 text-white',
  LATE: 'bg-amber-400 text-amber-950',
  ABSENT: 'bg-red-500 text-white',
};
const LABEL: Record<MarkStatus, string> = { PRESENT: 'Present', LATE: 'Late', ABSENT: 'Absent' };
/** A day with several classes shows its worst mark */
const RANK: Record<MarkStatus, number> = { ABSENT: 3, LATE: 2, PRESENT: 1 };

const monthKey = (day: string) => day.slice(0, 7);
const monthLabel = (key: string) =>
  new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${key}-01T00:00:00Z`)
  );
const shiftMonth = (key: string, n: number) => {
  const d = new Date(`${key}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 7);
};

/**
 * Month calendar of attendance marks, one month at a time within the range (newest month first).
 * Days outside the range are dimmed; days without a mark stay blank.
 */
export function AttendanceCalendar({
  from,
  to,
  marks,
}: {
  from: string;
  to: string;
  marks: Array<{ date: string; status: MarkStatus }>;
}) {
  const byDay = useMemo(() => {
    const m = new Map<string, MarkStatus>();
    for (const x of marks) {
      const prev = m.get(x.date);
      if (!prev || RANK[x.status] > RANK[prev]) m.set(x.date, x.status);
    }
    return m;
  }, [marks]);
  const [month, setMonth] = useState(monthKey(to));
  const first = monthKey(from);
  const last = monthKey(to);
  const shown = month < first || month > last ? last : month;

  const cells = useMemo(() => {
    const start = new Date(`${shown}-01T00:00:00Z`);
    const lead = (start.getUTCDay() + 6) % 7; // Monday first
    const days = new Date(
      Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0)
    ).getUTCDate();
    return [
      ...Array.from({ length: lead }, () => null),
      ...Array.from({ length: days }, (_, i) => `${shown}-${String(i + 1).padStart(2, '0')}`),
    ];
  }, [shown]);

  return (
    <div className="rounded-xl border bg-white p-3">
      <div className="mb-2 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setMonth(shiftMonth(shown, -1))}
          disabled={shown <= first}
          className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
          aria-label="Previous month"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <p className="text-sm font-semibold text-slate-900" aria-live="polite">
          {monthLabel(shown)}
        </p>
        <button
          type="button"
          onClick={() => setMonth(shiftMonth(shown, 1))}
          disabled={shown >= last}
          className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
          aria-label="Next month"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-slate-400">
        {WEEKDAYS.map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((day, i) => {
          if (!day) return <span key={`blank-${i}`} />;
          const status = byDay.get(day);
          const outside = day < from || day > to;
          return (
            <span
              key={day}
              title={status ? `${day}: ${LABEL[status]}` : day}
              aria-label={status ? `${day}: ${LABEL[status]}` : `${day}: no mark`}
              className={cn(
                'flex h-9 items-center justify-center rounded-md text-xs',
                status ? DAY_STYLE[status] : 'bg-slate-50 text-slate-500',
                outside && 'opacity-30'
              )}
            >
              {Number(day.slice(8))}
            </span>
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-600">
        {(Object.keys(LABEL) as MarkStatus[]).map((s) => (
          <span key={s} className="inline-flex items-center gap-1.5">
            <span className={cn('h-3 w-3 rounded-sm', DAY_STYLE[s])} aria-hidden="true" />
            {LABEL[s]}
          </span>
        ))}
        <span className="inline-flex items-center gap-1.5">
          <span
            className="h-3 w-3 rounded-sm bg-slate-50 ring-1 ring-slate-200"
            aria-hidden="true"
          />
          No mark
        </span>
      </div>
    </div>
  );
}
