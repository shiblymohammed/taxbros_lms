/** Seconds left of a sign-in wait, as the sign-in screen shows it: "25 seconds", "4:05", "1:00:00" */
export function formatWait(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  if (s < 60) return `${s} second${s === 1 ? '' : 's'}`;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}

/** "Incorrect email or password." plus a warning when a wait is close */
export function wrongPasswordText(attemptsLeft: unknown): string {
  const base = 'Incorrect email or password.';
  if (typeof attemptsLeft !== 'number' || attemptsLeft > 1) return base;
  const tries = attemptsLeft + 1;
  return `${base} ${tries} ${tries === 1 ? 'try' : 'tries'} left before you have to wait.`;
}
