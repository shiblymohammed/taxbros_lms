'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { DoorOpen, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useToast } from '@/hooks/use-toast';
import type { AttendanceRegister } from '@/lib/api';
import { getApiErrorMessage } from '@/lib/lab-validation';
import { selfAttendanceApi, type ClassCheckInState } from '@/lib/self-attendance';
import { InlineWave } from '@/components/ui/wave-loader';

/** How often the live "checked in" count refreshes while check-in is open */
const POLL_MS = 5000;

/**
 * Student self check-in for today's register: the teacher opens check-in, students press Check in
 * on their own phone, and closing check-in marks everyone without a mark Absent. The register below
 * stays editable for corrections.
 */
export function ClassCheckIn({
  register,
  isToday,
  onRegisterChanged,
}: {
  register: AttendanceRegister;
  isToday: boolean;
  /** Called with the fresh register after check-in closes, or when students' marks come in */
  onRegisterChanged: (updated?: AttendanceRegister) => void;
}) {
  const { toast } = useToast();
  const [state, setState] = useState<ClassCheckInState | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);

  // Is check-in already running on this register (e.g. started on another device)?
  useEffect(() => {
    if (!isToday) return;
    let cancelled = false;
    selfAttendanceApi
      .classState(register.id)
      .then((s) => !cancelled && setState(s))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [register.id, isToday]);

  const refresh = useCallback(async () => {
    try {
      setState(await selfAttendanceApi.classState(register.id));
    } catch {
      // Keep the last count on screen; the next poll retries
    }
  }, [register.id]);

  // While check-in is open: keep the live count fresh
  const running = !!state?.open;
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(refresh, POLL_MS);
    return () => clearInterval(timer);
  }, [running, refresh]);

  // A student checked in: show their mark in the register below straight away
  const markedCount = state?.marked;
  const lastMarked = useRef<number | undefined>(undefined);
  const onChangedRef = useRef(onRegisterChanged);
  useEffect(() => {
    onChangedRef.current = onRegisterChanged;
  });
  useEffect(() => {
    if (markedCount === undefined) return;
    if (lastMarked.current !== undefined && markedCount !== lastMarked.current)
      onChangedRef.current();
    lastMarked.current = markedCount;
  }, [markedCount]);

  if (!isToday) return null;

  const start = async () => {
    setBusy(true);
    try {
      setState(await selfAttendanceApi.startClass(register.id));
      toast({
        title: 'Check-in is open',
        description: 'Students can now press Check in on their phone.',
      });
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Could not start check-in',
        description: getApiErrorMessage(err),
      });
    } finally {
      setBusy(false);
    }
  };

  const close = async () => {
    setBusy(true);
    try {
      const updated = await selfAttendanceApi.closeClass(register.id);
      setConfirmClose(false);
      setState((s) => (s ? { ...s, open: false, closedAt: new Date().toISOString() } : s));
      onRegisterChanged(updated);
      toast({
        title: 'Check-in closed',
        description:
          'Students who did not check in are marked Absent. You can still correct any mark.',
      });
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Could not close check-in',
        description: getApiErrorMessage(err),
      });
    } finally {
      setBusy(false);
    }
  };

  const unmarked = state ? state.total - state.marked : 0;

  return (
    <>
      <div className="mb-4 flex flex-col gap-3 rounded-lg border border-brand/30 bg-brand-soft/40 p-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-gray-700">
          <span className="font-semibold text-gray-900">Student self check-in.</span>{' '}
          {running ? (
            <span className="inline-flex items-center gap-1.5" aria-live="polite">
              <Users className="h-4 w-4 text-brand" aria-hidden="true" />
              Open · {state!.checkedIn} of {state!.total} checked in · Late after{' '}
              {state!.lateAfterMinutes} minutes
            </span>
          ) : (
            'Open check-in and students press Check in on their phone; anyone who does not is marked Absent when you close it.'
          )}
        </p>
        <div className="flex shrink-0 gap-2">
          {running ? (
            <Button variant="outline" onClick={() => setConfirmClose(true)} disabled={busy}>
              Close check-in
            </Button>
          ) : (
            <Button onClick={start} disabled={busy} className="gap-2">
              {busy ? <InlineWave /> : <DoorOpen className="h-4 w-4" />}
              {state?.closedAt ? 'Reopen check-in' : 'Open check-in'}
            </Button>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmClose}
        title="Close check-in?"
        description={
          unmarked > 0
            ? `${unmarked} student(s) have no mark yet and will be marked Absent. You can still correct any mark afterwards.`
            : 'Everyone has a mark. Students can no longer check in themselves.'
        }
        confirmLabel="Close check-in"
        destructive
        busy={busy}
        onConfirm={close}
        onCancel={() => setConfirmClose(false)}
      />
    </>
  );
}
