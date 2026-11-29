'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Download,
  GraduationCap,
  LogIn,
  LogOut,
  MapPin,
  RefreshCw,
  UserRound,
  Wifi,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useInstituteTimezone, useInstituteToday } from '@/lib/institute-time';
import { getApiErrorMessage } from '@/lib/lab-validation';
import { clockTime } from '@/lib/self-attendance';
import {
  CLASS_STATUS_LABEL,
  STAFF_STATUS_LABEL,
  trackerApi,
  trackerCsv,
  type TrackerClass,
  type TrackerDay,
  type TrackerStaff,
} from '@/lib/attendance-tracker';
import { cn } from '@/lib/utils';
import { InlineWave } from '@/components/ui/wave-loader';

const CLASS_PILL: Record<TrackerClass['status'], string> = {
  SAVED: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  IN_PROGRESS: 'bg-sky-50 text-sky-700 ring-sky-200',
  NOT_TAKEN: 'bg-amber-50 text-amber-800 ring-amber-200',
};
const STAFF_PILL: Record<TrackerStaff['status'], string> = {
  PRESENT: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  LATE: 'bg-amber-50 text-amber-800 ring-amber-200',
  ABSENT: 'bg-red-50 text-red-700 ring-red-200',
  NOT_IN: 'bg-slate-100 text-slate-600 ring-slate-200',
};

const pill =
  'inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset';
const select =
  'h-10 rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand';

/**
 * Attendance tracker (administrators): one day across every class and staff member, with the
 * students to follow up. Staff take attendance for the classes they teach (Classes → Teachers).
 */
export default function AttendanceTrackerPage() {
  const today = useInstituteToday();
  const timeZone = useInstituteTimezone();
  const [date, setDate] = useState('');
  const [classFilter, setClassFilter] = useState('');
  const [staffFilter, setStaffFilter] = useState('');
  const [data, setData] = useState<TrackerDay | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const day = date || today;

  const load = useCallback(async (d: string) => {
    setLoading(true);
    setError(null);
    try {
      setData(await trackerApi.day(d));
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not load attendance'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!day) return;
    let cancelled = false;
    trackerApi
      .day(day)
      .then((d) => !cancelled && (setData(d), setError(null)))
      .catch((err) => !cancelled && setError(getApiErrorMessage(err, 'Could not load attendance')))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [day]);

  // A staff filter shows that person and the classes they teach
  const classes = useMemo(
    () =>
      (data?.classes ?? []).filter(
        (c) =>
          (!classFilter || c.id === classFilter) &&
          (!staffFilter || c.teachers.some((t) => t.id === staffFilter))
      ),
    [data, classFilter, staffFilter]
  );
  const staff = useMemo(
    () => (data?.staff ?? []).filter((s) => !staffFilter || s.id === staffFilter),
    [data, staffFilter]
  );
  const isToday = day === today;
  const clock = (iso: string | null) => (iso ? clockTime(iso, timeZone) : '');
  const dateLabel = day
    ? new Intl.DateTimeFormat('en-IN', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(new Date(`${day}T00:00:00`))
    : '';

  const exportCsv = () => {
    if (!data) return;
    const blob = new Blob([trackerCsv(data, classes, staff, clock)], {
      type: 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `attendance-${data.date}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const t = data?.totals;

  return (
    <div className="container mx-auto max-w-7xl space-y-6 px-4 py-6 sm:py-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-xl font-bold sm:text-2xl">Attendance tracker</h1>
          <p className="text-sm text-gray-600">All classes and staff · {dateLabel}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="sr-only" htmlFor="tracker-date">
            Date
          </label>
          <input
            id="tracker-date"
            type="date"
            value={day}
            max={today || undefined}
            onChange={(e) => setDate(e.target.value)}
            className={select}
          />
          <label className="sr-only" htmlFor="tracker-class">
            Class
          </label>
          <select
            id="tracker-class"
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className={cn(select, 'max-w-[12rem]')}
          >
            <option value="">All classes</option>
            {(data?.classes ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <label className="sr-only" htmlFor="tracker-staff">
            Staff
          </label>
          <select
            id="tracker-staff"
            value={staffFilter}
            onChange={(e) => setStaffFilter(e.target.value)}
            className={cn(select, 'max-w-[12rem]')}
          >
            <option value="">All staff</option>
            {(data?.staff ?? []).map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <Button
            variant="outline"
            className="gap-2"
            onClick={() => load(day)}
            disabled={loading}
            aria-label="Refresh"
          >
            {loading ? <InlineWave /> : <RefreshCw className="h-4 w-4" />}
          </Button>
          <Button variant="outline" className="gap-2" onClick={exportCsv} disabled={!data}>
            <Download className="h-4 w-4" /> Export
          </Button>
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {/* Today's totals */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metric
          label="Students present"
          value={t?.attendancePercent !== null && t ? `${t.attendancePercent}%` : '—'}
          note={t ? `${t.studentsAttended} of ${t.studentsMarked} marked` : ''}
        />
        <Metric
          label="Classes taken"
          value={t ? `${t.classesTaken} of ${t.classes}` : '—'}
          note={
            t
              ? t.classesInProgress
                ? `${t.classesInProgress} in progress`
                : `${t.classes - t.classesTaken} not taken`
              : ''
          }
        />
        <Metric
          label="Staff checked in"
          value={t ? `${t.staffIn} of ${t.staff}` : '—'}
          note={t ? `${t.staffLate} late` : ''}
        />
        <Metric
          label="Needs attention"
          value={t ? String(t.needsAttention) : '—'}
          note="Absent 3 classes running"
          tone={t && t.needsAttention > 0 ? 'danger' : undefined}
        />
      </div>

      {/* Classes */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-lg">
            <GraduationCap className="h-5 w-5 text-gray-500" aria-hidden="true" /> Classes{' '}
            {isToday ? 'today' : 'on this day'}
          </CardTitle>
          <CardDescription>
            Teachers take attendance for their own classes. Assign them in Classes → Teachers.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading && !data ? (
            <Rows />
          ) : classes.length === 0 ? (
            <p className="py-6 text-center text-sm text-gray-500">No classes match.</p>
          ) : (
            <ul className="divide-y">
              {classes.map((c) => (
                <li
                  key={c.id}
                  className="grid gap-3 py-3 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1.3fr)_auto] sm:items-center"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-gray-900">{c.name}</p>
                    <p className="text-xs text-gray-500">
                      {c.checkInOpen
                        ? 'QR check-in open now'
                        : `${c.students} student${c.students === 1 ? '' : 's'}`}
                    </p>
                  </div>
                  <p
                    className={cn(
                      'flex min-w-0 items-center gap-1.5 text-sm',
                      c.teachers.length ? 'text-gray-700' : 'text-amber-700'
                    )}
                  >
                    <UserRound className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {c.teachers.length
                        ? c.teachers.map((x) => x.name).join(', ')
                        : 'No teacher assigned'}
                    </span>
                  </p>
                  <div>
                    <div
                      className="h-1.5 overflow-hidden rounded-full bg-gray-100"
                      aria-hidden="true"
                    >
                      <div
                        className={cn(
                          'h-full rounded-full',
                          c.status === 'IN_PROGRESS' ? 'bg-sky-500' : 'bg-emerald-500'
                        )}
                        style={{
                          width: `${c.students ? Math.round((c.marked / c.students) * 100) : 0}%`,
                        }}
                      />
                    </div>
                    <p className="mt-1 text-xs text-gray-600">
                      {c.status === 'NOT_TAKEN'
                        ? 'Not taken'
                        : `${c.present} present · ${c.late} late · ${c.absent} absent`}
                      {c.status !== 'NOT_TAKEN' &&
                        c.marked < c.students &&
                        ` · ${c.students - c.marked} not marked`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 sm:justify-end">
                    <span className={cn(pill, CLASS_PILL[c.status])}>
                      {CLASS_STATUS_LABEL[c.status]}
                    </span>
                    <Link
                      href={`/staff/attendance?class=${encodeURIComponent(c.id)}&date=${day}`}
                      className="inline-flex h-9 items-center gap-1 rounded-md px-2 text-sm font-medium text-brand-strong hover:bg-brand-soft"
                      aria-label={`Open the register for ${c.name}`}
                    >
                      Register <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        {/* Staff */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Staff {isToday ? 'today' : 'on this day'}</CardTitle>
            <CardDescription>
              Check-ins from My Attendance, and marks made in Staff Attendance.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading && !data ? (
              <Rows />
            ) : staff.length === 0 ? (
              <p className="py-6 text-center text-sm text-gray-500">No staff match.</p>
            ) : (
              <ul className="divide-y">
                {staff.map((s) => (
                  <li
                    key={s.id}
                    className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-gray-900">{s.name}</p>
                      <p className="text-xs text-gray-500">
                        {s.classes
                          ? `Teaches ${s.classes} class${s.classes === 1 ? '' : 'es'}`
                          : s.designation || 'No classes'}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-gray-600">
                      {s.checkInAt && (
                        <span className="inline-flex items-center gap-1">
                          <LogIn className="h-3.5 w-3.5" aria-hidden="true" /> {clock(s.checkInAt)}
                          {s.via === 'network' && (
                            <Wifi className="h-3.5 w-3.5" aria-label="on the institute Wi-Fi" />
                          )}
                          {s.via === 'location' && (
                            <MapPin
                              className="h-3.5 w-3.5"
                              aria-label="at the institute location"
                            />
                          )}
                        </span>
                      )}
                      {s.checkOutAt && (
                        <span className="inline-flex items-center gap-1">
                          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />{' '}
                          {clock(s.checkOutAt)}
                        </span>
                      )}
                      <span className={cn(pill, STAFF_PILL[s.status])}>
                        {s.status === 'NOT_IN' && !isToday
                          ? 'No record'
                          : STAFF_STATUS_LABEL[s.status]}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Students to follow up */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-lg">
              <AlertTriangle className="h-5 w-5 text-amber-600" aria-hidden="true" /> Needs
              attention
            </CardTitle>
            <CardDescription>Students marked Absent in their last 3 classes.</CardDescription>
          </CardHeader>
          <CardContent>
            {loading && !data ? (
              <Rows count={2} />
            ) : !data?.attention.length ? (
              <p className="py-6 text-center text-sm text-gray-500">No one to follow up. Good.</p>
            ) : (
              <ul className="divide-y">
                {data.attention.map((a) => (
                  <li key={a.studentId} className="flex items-center justify-between gap-3 py-2.5">
                    <span className="min-w-0">
                      <Link
                        href={`/admin/students/${a.studentId}`}
                        className="block truncate text-sm font-medium text-gray-900 hover:underline"
                      >
                        {a.name}
                      </Link>
                      <span className="block truncate text-xs text-gray-500">{a.className}</span>
                    </span>
                    <span className={cn(pill, 'bg-red-50 text-red-700 ring-red-200')}>
                      {a.absentInARow} absent
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Metric({
  label,
  value,
  note,
  tone,
}: {
  label: string;
  value: string;
  note: string;
  tone?: 'danger';
}) {
  return (
    <div className="rounded-xl border bg-white p-4">
      <p className="text-sm text-gray-600">{label}</p>
      <p
        className={cn(
          'mt-1 text-2xl font-bold',
          tone === 'danger' ? 'text-red-700' : 'text-gray-900'
        )}
      >
        {value}
      </p>
      <p className="mt-0.5 text-xs text-gray-500">{note}</p>
    </div>
  );
}

function Rows({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-3" aria-busy="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="h-12 animate-pulse rounded-lg bg-gray-100" />
      ))}
    </div>
  );
}
