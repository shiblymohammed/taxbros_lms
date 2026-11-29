'use client';

import { useEffect, useState } from 'react';
import { subscribeActivity } from '@/lib/activity';
import { cn } from '@/lib/utils';

/**
 * TAXBROS loading animations. Every loading state in the app uses one of these, never a spinner:
 *
 * - `WaveLoader`: the TAXBROS logo on its own, exactly as drawn (never rotated or stretched),
 *   floating up and down while a band of light passes over it, with a soft shadow underneath
 *   that shrinks and fades as the logo lifts.
 * - `PageLoader`: a WaveLoader centred in the available space, with a label.
 * - `InlineWave`: a small row of bars rising and falling in a wave. Fits inside buttons and
 *   next to text, in the current text colour.
 * - `ActivityWaveBar`: a thin wave line under the top bar while any request is in flight.
 *
 * Styles and keyframes live in globals.css (`.tb-logo-loader*`, `.tb-inline-wave`, `.tb-activity`);
 * all of them stop under reduced motion.
 */

/** Logo width in pixels for each size */
const SIZES = {
  sm: 28,
  md: 56,
  lg: 80,
} as const;

export function WaveLoader({
  size = 'md',
  label,
  className,
}: {
  size?: keyof typeof SIZES;
  /** Read out to screen readers and shown under the logo (md and lg) */
  label?: string;
  className?: string;
}) {
  const mark = SIZES[size];
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'inline-flex flex-col items-center',
        size === 'sm' ? 'gap-1' : 'gap-3',
        className
      )}
    >
      <div
        className="tb-logo-loader"
        style={{ width: mark, height: Math.round(mark * 1.25) }}
        aria-hidden="true"
      >
        <span className="tb-logo-loader__body" style={{ width: mark }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- tiny static mark; must render instantly */}
          <img
            src="/logo-mark.webp"
            alt=""
            width={mark}
            height={mark}
            className="tb-logo-loader__mark"
            style={{ width: mark }}
          />
          <span className="tb-logo-loader__shine" />
        </span>
        <span className="tb-logo-loader__shadow" />
      </div>
      {label && size !== 'sm' ? (
        <p className="tb-logo-loader__label text-sm font-medium text-slate-600">{label}</p>
      ) : (
        <span className="sr-only">{label ?? 'Loading'}</span>
      )}
    </div>
  );
}

/** Centred loader for a page or section that has nothing to show yet. */
export function PageLoader({
  label = 'Loading…',
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <div
      className={cn('flex min-h-[50vh] w-full items-center justify-center px-4 py-12', className)}
    >
      <WaveLoader size="md" label={label} />
    </div>
  );
}

/** Small wave of bars for buttons and inline text. Inherits the text colour. */
export function InlineWave({ className, label }: { className?: string; label?: string }) {
  return (
    <span
      className={cn('tb-inline-wave', className)}
      role={label ? 'status' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <i />
      <i />
      <i />
      <i />
    </span>
  );
}

/**
 * Thin moving wave pinned to the top of the screen while the app waits on the server. It only
 * appears after a short delay, so quick requests don't flash it, and never blocks the page.
 */
export function ActivityWaveBar() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let showTimer: ReturnType<typeof setTimeout> | undefined;
    let hideTimer: ReturnType<typeof setTimeout> | undefined;
    const unsubscribe = subscribeActivity((pending) => {
      if (pending > 0) {
        clearTimeout(hideTimer);
        if (!showTimer) showTimer = setTimeout(() => setVisible(true), 250);
      } else {
        clearTimeout(showTimer);
        showTimer = undefined;
        // Linger briefly so the bar finishes its sweep instead of blinking out
        hideTimer = setTimeout(() => setVisible(false), 200);
      }
    });
    return () => {
      unsubscribe();
      clearTimeout(showTimer);
      clearTimeout(hideTimer);
    };
  }, []);

  return (
    <div className={cn('tb-activity', visible && 'tb-activity--on')} aria-hidden="true">
      <svg viewBox="0 0 200 6" preserveAspectRatio="none" className="tb-activity__wave">
        <path d="M0 3 Q12.5 0 25 3 T50 3 T75 3 T100 3 T125 3 T150 3 T175 3 T200 3" />
      </svg>
    </div>
  );
}
