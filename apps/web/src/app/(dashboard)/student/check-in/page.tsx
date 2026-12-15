'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Clock, LogIn, LogOut } from 'lucide-react';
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
  PRESENT: 'bg-emerald-50 text-emerald-700',
  LATE: 'bg-amber-50 text-amber-700',
  ABSENT: 'bg-red-50 text-red-700',
};
const statusLabel = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();

/** How often the class list refreshes while the page is open */
const REFRESH_MS = 5000;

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
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<StudentCheckInResult | null>(null);
  const [doneOut, setDoneOut] = useState<StudentCheckOutResult | null>(null);

  const load = useCallback(async () => {
    try {
      setToday(await selfAttendanceApi.studentToday());
    } catch (err) {
      setError(getApiErrorMessage(err));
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
  const checkedIn = !!today && waiting.length === 0 && classes.some((c) => c.status);

  return (
    <PageContainer className="max-w-xl space-y-5">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-slate-900">Class check-in</h1>
        <p className="text-sm text-slate-500">
          {checkedIn
            ? 'Your attendance is marked for the classes open now.'
            : today?.autoCheckIn
              ? 'When your teacher opens check-in, you are checked in automatically. If that does not work, press Check in.'
              : 'When your teacher opens check-in, press Check in for your class.'}
        </p>
      </div>

      {done && (
        <section
          role="status"
          className="flex items-start gap-3 rounded-[1.25rem] border border-emerald-200 bg-emerald-50 p-4"
        >
          <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" aria-hidden="true" />
          <div>
            <p className="font-semibold text-emerald-900">
              {done.alreadyMarked ? 'Already marked' : 'You are checked in'}:{' '}
              {statusLabel(done.status)}
            </p>
            <p className="text-sm text-emerald-800">
              {done.className} · {clockTime(done.markedAt, timeZone)}
            </p>
          </div>
        </section>
      )}

      {doneOut && (
        <section
          role="status"
          className="flex items-start gap-3 rounded-[1.25rem] border border-sky-200 bg-sky-50 p-4"
        >
          <LogOut className="mt-0.5 h-6 w-6 shrink-0 text-sky-600" aria-hidden="true" />
          <div>
            <p className="font-semibold text-sky-900">You are checked out</p>
            <p className="text-sm text-sky-800">
              {doneOut.className}
              {doneOut.checkInAt ? ` · In ${clockTime(doneOut.checkInAt, timeZone)}` : ''} · Out{' '}
              {clockTime(doneOut.checkOutAt, timeZone)}
            </p>
          </div>
        </section>
      )}

      {error && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      <section className="rounded-[1.25rem] border bg-white p-5 shadow-sm">
        <h2 className="text-base font-bold text-slate-900">Today&apos;s classes</h2>
        {!today ? (
          <div className="flex justify-center py-6">
            <WaveLoader size="sm" />
          </div>
        ) : classes.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">
            No class register is open for you today yet. Your teacher opens it in class.
          </p>
        ) : (
          <ul className="mt-2 divide-y">
            {classes.map((c) => (
              <li key={c.registerId} className="flex items-center justify-between gap-3 py-3">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-slate-900">
                    {c.className}
                  </span>
                  <span className="block text-xs text-slate-500">
                    {c.status
                      ? timesOf(c)
                      : c.open
                        ? 'Check-in is open now'
                        : 'Check-in not open yet'}
                  </span>
                </span>
                {c.status ? (
                  <span className="flex shrink-0 items-center gap-2">
                    <span
                      className={cn(
                        'rounded-full px-2.5 py-1 text-xs font-semibold',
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
                  </span>
                ) : c.open ? (
                  <Button
                    className="h-10 shrink-0 gap-2 px-4"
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
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-500">
                    <Clock className="h-3 w-3" aria-hidden="true" /> Waiting
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
        {today?.requiresPlace && waiting.length > 0 && (
          <p className="mt-3 text-xs text-slate-500">
            You need to be at the institute (on its Wi-Fi, or with location turned on).
          </p>
        )}
      </section>
    </PageContainer>
  );
}
