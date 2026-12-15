'use client';

import { useEffect, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { WaveLoader } from '@/components/ui/wave-loader';
import { getApiErrorMessage } from '@/lib/lab-validation';
import { clockTime } from '@/lib/self-attendance';
import { useInstituteTimezone } from '@/lib/institute-time';
import {
  band,
  insightsApi,
  type MarkStatus,
  type Range,
  type StaffHistory,
  type StudentHistory,
  type Totals,
} from '@/lib/attendance-insights';
import { cn } from '@/lib/utils';
import { AttendanceCalendar } from './attendance-calendar';

export const STATUS_PILL: Record<MarkStatus, string> = {
  PRESENT: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  LATE: 'bg-amber-50 text-amber-800 ring-amber-200',
  ABSENT: 'bg-red-50 text-red-700 ring-red-200',
};
export const STATUS_LABEL: Record<MarkStatus, string> = {
  PRESENT: 'Present',
  LATE: 'Late',
  ABSENT: 'Absent',
};
export const BAND_TEXT = {
  risk: 'text-red-700',
  watch: 'text-amber-700',
  ok: 'text-emerald-700',
  none: 'text-slate-400',
} as const;

const pill =
  'inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset';
const prettyDay = (d: string) =>
  new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(`${d}T00:00:00Z`));

function TotalsRow({ t }: { t: Totals }) {
  const tiles: Array<[string, string | number, string]> = [
    ['Attendance', t.percent === null ? '—' : `${t.percent}%`, BAND_TEXT[band(t.percent)]],
    ['Present', t.present, 'text-emerald-700'],
    ['Late', t.late, 'text-amber-700'],
    ['Absent', t.absent, 'text-red-700'],
  ];
  return (
    <dl className="grid grid-cols-4 gap-2">
      {tiles.map(([label, value, tone]) => (
        <div key={label} className="rounded-lg border bg-white p-2 text-center">
          <dt className="text-[11px] font-medium text-slate-500">{label}</dt>
          <dd className={cn('text-lg font-bold', tone)}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** One student's or staff member's attendance in the range: totals, month calendar, day list. */
export function AttendanceHistoryDialog({
  kind,
  id,
  range,
  onClose,
}: {
  kind: 'student' | 'staff';
  /** Student or staff profile id; null closes the dialog */
  id: string | null;
  range: Required<Range>;
  onClose: () => void;
}) {
  const timeZone = useInstituteTimezone();
  const [data, setData] = useState<StudentHistory | StaffHistory | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    setData(null);
    setError(null);
    (kind === 'student' ? insightsApi.student(id, range) : insightsApi.staffMember(id, range))
      .then((d) => !cancelled && setData(d))
      .catch((err) => !cancelled && setError(getApiErrorMessage(err)));
    return () => {
      cancelled = true;
    };
  }, [kind, id, range]);

  const person = data && ('student' in data ? data.student : data.staff);
  const subtitle =
    data && 'student' in data
      ? [data.student.admissionId, data.student.classes.join(', ')].filter(Boolean).join(' · ')
      : data && 'staff' in data
        ? [data.staff.code, data.staff.designation].filter(Boolean).join(' · ')
        : '';

  return (
    <Dialog open={!!id} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{person?.name ?? 'Attendance'}</DialogTitle>
          <DialogDescription>
            {subtitle ? `${subtitle} · ` : ''}
            {prettyDay(range.from)} to {prettyDay(range.to)}
          </DialogDescription>
        </DialogHeader>

        {error ? (
          <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        ) : !data ? (
          <div className="flex justify-center py-10">
            <WaveLoader size="sm" label="Loading attendance…" />
          </div>
        ) : (
          <div className="space-y-4">
            <TotalsRow t={data} />
            <AttendanceCalendar from={data.from} to={data.to} marks={data.days} />
            <section>
              <h3 className="mb-2 text-sm font-semibold text-slate-900">Day by day</h3>
              {data.days.length === 0 ? (
                <p className="rounded-lg bg-slate-50 p-4 text-center text-sm text-slate-500">
                  No attendance was marked in these dates.
                </p>
              ) : (
                <ul className="divide-y rounded-lg border">
                  {'student' in data
                    ? data.days.map((d, i) => (
                        <li
                          key={`${d.date}-${i}`}
                          className="flex items-start justify-between gap-3 p-3"
                        >
                          <span className="min-w-0">
                            <span className="block text-sm font-medium text-slate-900">
                              {prettyDay(d.date)} · {d.className}
                            </span>
                            <span className="block text-xs text-slate-500">
                              {d.checkInAt
                                ? `In ${clockTime(d.checkInAt, timeZone)}${d.checkOutAt ? ` · Out ${clockTime(d.checkOutAt, timeZone)}` : ' · not checked out'}${d.selfCheckIn ? '' : ` · corrected by ${d.markedBy ?? 'staff'}`}`
                                : `Marked by ${d.markedBy ?? 'staff'} · ${clockTime(d.markedAt, timeZone)}`}
                              {d.remarks ? ` · ${d.remarks}` : ''}
                            </span>
                          </span>
                          <span className={cn(pill, STATUS_PILL[d.status])}>
                            {STATUS_LABEL[d.status]}
                          </span>
                        </li>
                      ))
                    : data.days.map((d) => (
                        <li key={d.date} className="flex items-start justify-between gap-3 p-3">
                          <span className="min-w-0">
                            <span className="block text-sm font-medium text-slate-900">
                              {prettyDay(d.date)}
                            </span>
                            <span className="block text-xs text-slate-500">
                              {d.checkInAt
                                ? `In ${clockTime(d.checkInAt, timeZone)}${d.checkOutAt ? ` · Out ${clockTime(d.checkOutAt, timeZone)}` : ' · not checked out'}`
                                : 'Marked by an administrator'}
                              {d.remarks ? ` · ${d.remarks}` : ''}
                            </span>
                          </span>
                          <span className={cn(pill, STATUS_PILL[d.status])}>
                            {STATUS_LABEL[d.status]}
                          </span>
                        </li>
                      ))}
                </ul>
              )}
            </section>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
