'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  LayoutDashboard,
  LogIn,
  LogOut,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PageContainer } from '@/components/layout/page-header';
import { getApiErrorMessage } from '@/lib/lab-validation';
import { useInstituteTimezone } from '@/lib/institute-time';
import {
  clockTime,
  selfAttendanceApi,
  type StudentCheckInResult,
  type StudentCheckOutResult,
  type StudentToday,
} from '@/lib/self-attendance';
import { studentCheckInHere } from '@/lib/student-check-in';
import { cn } from '@/lib/utils';
import { InlineWave, WaveLoader } from '@/components/ui/wave-loader';

const STATUS_STYLE: Record<string, string> = {
  PRESENT: 'border border-emerald-200 bg-emerald-50 text-emerald-700',
  LATE: 'border border-amber-200 bg-amber-50 text-amber-700',
  ABSENT: 'border border-red-200 bg-red-50 text-red-700',
};
const statusLabel = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();

/** How often the class list refreshes while the page is open */
const REFRESH_MS = 5000;

function formatTodayHeading(isoDate: string | undefined, timeZone: string): string {
  const d = isoDate ? new Date(`${isoDate}T12:00:00Z`) : new Date();
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone,
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

export default function StudentCheckInPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center py-16">
          <WaveLoader size="md" label="Loading…" />
        </div>
      }
    >
      <CheckIn />
    </Suspense>
  );
}

/**
 * Student class check-in: once the teacher opens check-in, the class shows a Check in button.
 * After the student is marked (by checking in, or by the teacher), the button is gone.
 */
function CheckIn() {
  const timeZone = useInstituteTimezone();
  const [today, setToday] = useState<StudentToday | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<StudentCheckInResult | null>(null);
  const [nowTime, setNowTime] = useState(() => new Date().toISOString());
  const [doneOut, setDoneOut] = useState<StudentCheckOutResult | null>(null);

  const load = useCallback(async (showSpinner = false) => {
    if (showSpinner) {
      setRefreshing(true);
      setError(null);
    }
    try {
      setToday(await selfAttendanceApi.studentToday());
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      if (showSpinner) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Keep the list fresh so the Check in button appears as soon as the teacher opens check-in.
  // Quiet refresh: a failed poll keeps what is on screen. Paused while the tab is hidden, and
  // refreshed straight away when the student comes back to it.
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState !== 'visible') return;
      setNowTime(new Date().toISOString());
      selfAttendanceApi
        .studentToday()
        .then(setToday)
        .catch(() => undefined);
    };
    const timer = setInterval(refresh, REFRESH_MS);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  const usesLocation = today?.usesLocation ?? false;
  const checkIn = async (registerId: string) => {
    setBusyId(registerId);
    setError(null);
    try {
      setDone(await studentCheckInHere(registerId, usesLocation));
      setDoneOut(null);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setBusyId(null);
      await load();
    }
  };

  const checkOut = async (registerId: string) => {
    setBusyId(registerId);
    setError(null);
    try {
      setDoneOut(await selfAttendanceApi.studentCheckOut(registerId));
      setDone(null);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setBusyId(null);
      await load();
    }
  };

  /** "Checked in 9:05 am · Checked out 4:30 pm" */
  const timesOf = (c: StudentToday['classes'][number]) =>
    [
      c.checkInAt
        ? `Checked in ${clockTime(c.checkInAt, timeZone)}`
        : `Marked by teacher · ${clockTime(c.markedAt, timeZone)}`,
      c.checkOutAt && `Checked out ${clockTime(c.checkOutAt, timeZone)}`,
    ]
      .filter(Boolean)
      .join(' · ');

  const classes = today?.classes ?? [];
  const waiting = classes.filter((c) => c.open && !c.status);
  const markedClasses = classes.filter((c) => Boolean(c.status));
  const upcomingClasses = classes.filter((c) => !c.open && !c.status);
  const checkedIn = !!today && waiting.length === 0 && markedClasses.length > 0;

  const formattedDate = useMemo(
    () => formatTodayHeading(today?.date, timeZone),
    [today?.date, timeZone]
  );

  return (
    <PageContainer className="max-w-5xl space-y-6">
      {/* Top Hero Banner */}
      <section className="rounded-2xl border border-slate-200/80 bg-gradient-to-br from-[#0f3d4c] via-[#134e5e] to-[#1a5f72] p-6 text-white shadow-sm">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-white/95 backdrop-blur-xs">
              <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{formattedDate || 'Today'}</span>
            </div>
            <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
              Class check-in
            </h1>
            <p className="max-w-xl text-sm text-white/85">
              {checkedIn
                ? 'Your attendance is marked for the classes open now.'
                : today?.autoCheckIn
                  ? 'When your teacher opens check-in, you are checked in automatically. If that does not work, press Check in.'
                  : 'When your teacher opens check-in, press Check in for your class.'}
            </p>
          </div>

          <div className="flex items-center gap-3 self-start sm:self-center">
            <div className="rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-right backdrop-blur-xs">
              <div className="text-[11px] font-medium uppercase tracking-wider text-white/75">
                Current time
              </div>
              <div className="mt-0.5 text-lg font-bold tabular-nums">
                {clockTime(nowTime, timeZone)}
              </div>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="icon"
              onClick={() => load(true)}
              disabled={refreshing}
              aria-label="Refresh classes"
              className="h-11 w-11 rounded-xl border border-white/20 bg-white/15 text-white hover:bg-white/25"
            >
              <RefreshCw
                className={cn('h-4 w-4', refreshing && 'animate-spin')}
                aria-hidden="true"
              />
            </Button>
          </div>
        </div>
      </section>

      {/* Summary Stats Row */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Today&apos;s classes
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
              <CalendarDays className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums">
            {today ? classes.length : '—'}
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            {upcomingClasses.length > 0
              ? `${upcomingClasses.length} waiting for teacher to open`
              : 'Scheduled for your enrolled batches'}
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200/70 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
              Checked in
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-2 text-2xl font-extrabold text-emerald-700 tabular-nums">
            {today ? markedClasses.length : '—'}
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            {markedClasses.length > 0 ? 'Attendance recorded today' : 'No classes marked yet'}
          </p>
        </div>

        <div className="rounded-2xl border border-teal-200/70 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-[#0f4c5c]">
              Open now
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-[#0f4c5c]">
              <LogIn className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-2 text-2xl font-extrabold text-[#0f4c5c] tabular-nums">
            {today ? waiting.length : '—'}
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            {waiting.length > 0 ? 'Ready for your check-in' : 'All open classes handled'}
          </p>
        </div>
      </section>

      {/* Main 2-Column Content */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left 8 Columns: Status Banners + Today's Classes List */}
        <div className="space-y-4 lg:col-span-8">
          {done && (
            <section
              role="status"
              className="flex items-start gap-3.5 rounded-2xl border border-emerald-200 bg-emerald-50/90 p-5 shadow-xs"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-base font-bold text-emerald-950">
                  {done.alreadyMarked ? 'Already marked' : 'You are checked in'}:{' '}
                  {statusLabel(done.status)}
                </p>
                <p className="mt-0.5 text-sm text-emerald-800">
                  {done.className} · {clockTime(done.markedAt, timeZone)}
                </p>
              </div>
            </section>
          )}

          {doneOut && (
            <section
              role="status"
              className="flex items-start gap-3.5 rounded-2xl border border-sky-200 bg-sky-50/90 p-5 shadow-xs"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-700">
                <LogOut className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-base font-bold text-sky-950">You are checked out</p>
                <p className="mt-0.5 text-sm text-sky-800">
                  {doneOut.className}
                  {doneOut.checkInAt ? ` · In ${clockTime(doneOut.checkInAt, timeZone)}` : ''} · Out{' '}
                  {clockTime(doneOut.checkOutAt, timeZone)}
                </p>
              </div>
            </section>
          )}

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
            >
              {error}
            </p>
          )}

          <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">Today&apos;s classes</h2>
                <p className="text-xs text-slate-500">
                  Updates automatically when your teacher opens or closes check-in
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                Live
              </span>
            </div>

            {!today ? (
              <div className="flex justify-center py-12">
                <WaveLoader size="sm" />
              </div>
            ) : classes.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                  <Clock className="h-6 w-6" aria-hidden="true" />
                </div>
                <p className="mt-3 text-sm font-semibold text-slate-800">
                  No open registers right now
                </p>
                <p className="mt-1 max-w-sm text-sm text-slate-500">
                  No class register is open for you today yet. Your teacher opens it in class.
                </p>
              </div>
            ) : (
              <ul className="mt-4 space-y-3">
                {classes.map((c) => {
                  const isOpen = c.open && !c.status;
                  return (
                    <li
                      key={c.registerId}
                      className={cn(
                        'flex flex-col gap-3 rounded-xl border p-4 transition-colors sm:flex-row sm:items-center sm:justify-between',
                        c.status
                          ? 'border-emerald-200/70 bg-emerald-50/30'
                          : isOpen
                            ? 'border-teal-200 bg-teal-50/35'
                            : 'border-slate-200/80 bg-slate-50/40'
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-3.5">
                        <div
                          className={cn(
                            'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
                            c.status
                              ? 'bg-emerald-100 text-emerald-700'
                              : isOpen
                                ? 'bg-[#0f4c5c] text-white'
                                : 'bg-slate-200/70 text-slate-500'
                          )}
                        >
                          {c.status ? (
                            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                          ) : isOpen ? (
                            <LogIn className="h-5 w-5" aria-hidden="true" />
                          ) : (
                            <Clock className="h-5 w-5" aria-hidden="true" />
                          )}
                        </div>
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-bold text-slate-900">
                            {c.className}
                          </span>
                          <span className="mt-0.5 block text-xs text-slate-500">
                            {c.status
                              ? timesOf(c)
                              : c.open
                                ? 'Check-in is open now'
                                : 'Check-in not open yet'}
                          </span>
                        </span>
                      </div>

                      <div className="flex shrink-0 items-center justify-end gap-2">
                        {c.status ? (
                          <>
                            <span
                              className={cn(
                                'rounded-full px-3 py-1 text-xs font-semibold',
                                STATUS_STYLE[c.status]
                              )}
                            >
                              {statusLabel(c.status)}
                            </span>
                            {c.canCheckOut && (
                              <Button
                                variant="outline"
                                className="h-10 gap-2 px-4"
                                onClick={() => checkOut(c.registerId)}
                                disabled={busyId !== null}
                                aria-label={`Check out of ${c.className}`}
                              >
                                {busyId === c.registerId ? (
                                  <InlineWave />
                                ) : (
                                  <LogOut className="h-4 w-4" aria-hidden="true" />
                                )}
                                Check out
                              </Button>
                            )}
                          </>
                        ) : c.open ? (
                          <Button
                            className="h-10 w-full gap-2 px-5 sm:w-auto"
                            onClick={() => checkIn(c.registerId)}
                            disabled={busyId !== null}
                            aria-label={`Check in to ${c.className}`}
                          >
                            {busyId === c.registerId ? (
                              <InlineWave />
                            ) : (
                              <LogIn className="h-4 w-4" aria-hidden="true" />
                            )}
                            Check in
                          </Button>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-500">
                            <Clock className="h-3 w-3" aria-hidden="true" /> Waiting
                          </span>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            {today?.requiresPlace && waiting.length > 0 && (
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200/80 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-900">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                <p>You need to be at the institute (on its Wi-Fi, or with location turned on).</p>
              </div>
            )}
          </section>
        </div>

        {/* Right 4 Columns: Check-in Info, Guidelines & Quick Links */}
        <aside className="space-y-4 lg:col-span-4">
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <h2 className="text-sm font-bold text-slate-900">Check-in details</h2>
            <dl className="mt-3.5 space-y-3 text-xs">
              <div className="flex items-start gap-2.5">
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#0f4c5c]" aria-hidden="true" />
                <div>
                  <dt className="font-semibold text-slate-700">Check-in mode</dt>
                  <dd className="mt-0.5 text-slate-500">
                    {today?.autoCheckIn
                      ? 'Automatic when class check-in is open'
                      : 'One-tap manual check-in'}
                  </dd>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <ShieldCheck
                  className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                  aria-hidden="true"
                />
                <div>
                  <dt className="font-semibold text-slate-700">Verification</dt>
                  <dd className="mt-0.5 text-slate-500">
                    {today?.requiresPlace
                      ? 'Institute Wi-Fi or device location'
                      : 'Direct student portal check-in'}
                  </dd>
                </div>
              </div>
            </dl>
          </section>

          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <h2 className="text-sm font-bold text-slate-900">How check-in works</h2>
            <ol className="mt-3 space-y-2.5 text-xs text-slate-600">
              <li className="flex gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[11px] font-bold text-slate-700">
                  1
                </span>
                <span>Your teacher opens the register when class starts.</span>
              </li>
              <li className="flex gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[11px] font-bold text-slate-700">
                  2
                </span>
                <span>Press Check in as soon as the button appears for your batch.</span>
              </li>
              <li className="flex gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[11px] font-bold text-slate-700">
                  3
                </span>
                <span>Your Present or Late status is saved immediately to your record.</span>
              </li>
            </ol>
          </section>

          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <h2 className="text-sm font-bold text-slate-900">Quick links</h2>
            <div className="mt-3 space-y-1.5">
              {[
                { href: '/student/dashboard', label: 'Back to Dashboard', icon: LayoutDashboard },
                { href: '/student/courses', label: 'My Courses', icon: BookOpen },
                { href: '/student/tasks', label: 'My Work Tasks', icon: ClipboardList },
              ].map(({ href, label, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  className="flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-[#0f4c5c]"
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 text-slate-400" aria-hidden="true" />
                    {label}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                </Link>
              ))}
            </div>
          </section>
        </aside>
      </div>
    </PageContainer>
  );
}
