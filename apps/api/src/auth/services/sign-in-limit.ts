/**
 * Sign-in limit against password guessing: a few wrong passwords are free, then each
 * further wrong password makes the account wait longer, starting with seconds.
 * A correct password (or an administrator's password reset) starts the count again.
 */

/** Wrong passwords allowed before the first wait */
export const FREE_ATTEMPTS = 3;
/** Wait after the 4th, 5th, ... wrong password in a row, in seconds; the last step repeats */
export const WAIT_STEPS_SECONDS = [30, 60, 120, 300, 900, 1800, 3600];
/** A run of wrong passwords is forgotten after a day without another one */
export const FORGET_AFTER_MS = 24 * 60 * 60 * 1000;
/** Held while one sign-in is being checked, so parallel guesses cannot skip the count */
export const CHECK_HOLD_MS = 15_000;

/** LOGIN_LOCKOUT=off turns the sign-in limit off (e.g. for automated demos) */
export const signInLimitOff = () => process.env.LOGIN_LOCKOUT === 'off';

/** Seconds to wait after this many wrong passwords in a row */
export function waitSeconds(failures: number): number {
  if (failures <= FREE_ATTEMPTS) return 0;
  const step = Math.min(failures - FREE_ATTEMPTS - 1, WAIT_STEPS_SECONDS.length - 1);
  return WAIT_STEPS_SECONDS[step];
}

/**
 * The stored state: `count` wrong passwords in a row; `until` is when the current wait ends,
 * and also marks the last wrong password (it equals that moment when there is no wait).
 */
export interface FailureState {
  count: number;
  until: Date | null;
}

/** Wrong passwords that still count at `now` (an old run is forgotten) */
export function liveCount(state: FailureState, now: Date): number {
  if (!state.until || state.count <= 0) return 0;
  return now.getTime() - state.until.getTime() > FORGET_AFTER_MS ? 0 : state.count;
}

/** Whole seconds left to wait at `now`; 0 when sign-in is allowed */
export function secondsLeft(until: Date | null, now: Date): number {
  if (!until) return 0;
  return Math.max(0, Math.ceil((until.getTime() - now.getTime()) / 1000));
}

/** State after one more wrong password at `now` */
export function afterWrongPassword(state: FailureState, now: Date): FailureState {
  const count = liveCount(state, now) + 1;
  return { count, until: new Date(now.getTime() + waitSeconds(count) * 1000) };
}

/** "30 seconds", "1 minute", "15 minutes", "1 hour" */
export function waitText(seconds: number): string {
  if (seconds < 60) return `${seconds} second${seconds === 1 ? '' : 's'}`;
  if (seconds < 3600) {
    const m = Math.ceil(seconds / 60);
    return `${m} minute${m === 1 ? '' : 's'}`;
  }
  const h = Math.ceil(seconds / 3600);
  return `${h} hour${h === 1 ? '' : 's'}`;
}
