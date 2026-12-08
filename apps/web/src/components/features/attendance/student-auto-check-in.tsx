'use client';

import { useEffect, useRef } from 'react';
import { useToast } from '@/hooks/use-toast';
import { getApiErrorMessage } from '@/lib/lab-validation';
import { selfAttendanceApi } from '@/lib/self-attendance';
import { studentCheckInHere } from '@/lib/student-check-in';

/** How often to look for a class whose check-in has opened, while the app is on screen */
const POLL_MS = 30_000;
/** After a failed automatic check-in (e.g. not on the institute Wi-Fi), wait this long to try again */
const RETRY_MS = 2 * 60_000;

const statusLabel = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();

/**
 * Automatic student check-in (setting "Automatic student check-in"). While the app is open on any
 * student screen and a teacher has check-in open for one of the student's classes, it checks the
 * student in, the same as pressing Check in: the server still applies the institute Wi-Fi /
 * location rule and the Late rule, and keeps only one mark per student per class per day.
 * Renders nothing; the Check in button stays as the backup.
 */
export function StudentAutoCheckIn() {
  const { toast } = useToast();
  const busy = useRef(false);
  /** registerId → when the last attempt failed (a success is never retried) */
  const failedAt = useRef(new Map<string, number>());
  const done = useRef(new Set<string>());

  useEffect(() => {
    let stopped = false;

    const run = async () => {
      if (busy.current || stopped || document.visibilityState !== 'visible') return;
      busy.current = true;
      try {
        const today = await selfAttendanceApi.studentToday();
        if (!today.autoCheckIn) return;
        const now = Date.now();
        const due = today.classes.filter((c) => {
          if (!c.open || c.status || done.current.has(c.registerId)) return false;
          const failed = failedAt.current.get(c.registerId);
          return failed === undefined || now - failed >= RETRY_MS;
        });
        for (const c of due) {
          if (stopped) return;
          const firstTry = !failedAt.current.has(c.registerId);
          try {
            const result = await studentCheckInHere(c.registerId, today.usesLocation);
            done.current.add(c.registerId);
            failedAt.current.delete(c.registerId);
            if (!result.alreadyMarked) {
              toast({
                title: `Checked in: ${result.className}`,
                description: `Marked ${statusLabel(result.status)} automatically.`,
              });
            }
          } catch (err) {
            failedAt.current.set(c.registerId, Date.now());
            // Say why once; later retries stay quiet so the student is not nagged
            if (firstTry) {
              toast({
                variant: 'destructive',
                title: `Could not check you in to ${c.className}`,
                description: `${getApiErrorMessage(err)} You can also press Check in on the Check-in page.`,
              });
            }
          }
        }
      } catch {
        // Quiet: the next poll tries again
      } finally {
        busy.current = false;
      }
    };

    run();
    const timer = setInterval(run, POLL_MS);
    document.addEventListener('visibilitychange', run);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', run);
    };
  }, [toast]);

  return null;
}
