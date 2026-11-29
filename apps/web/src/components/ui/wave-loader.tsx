'use client';

import { useEffect, useState } from 'react';
import { subscribeActivity } from '@/lib/activity';
import { cn } from '@/lib/utils';

/**
 * TAXBROS loading animations. Every loading state in the app uses one of these, never a spinner:
 *
 * - `WaveLoader`: the brand mark floating in a teal disc that fills with moving water, with
 *   ripples spreading out. For a page or a panel that has nothing to show yet.
 * - `PageLoader`: a WaveLoader centred in the available space, with a label.
 * - `InlineWave`: a small row of bars rising and falling in a wave. Fits inside buttons and
 *   next to text, in the current text colour.
 * - `ActivityWaveBar`: a thin wave line under the top bar while any request is in flight.
 *
 * Styles and keyframes live in globals.css (`.tb-wave*`); all of them stop under reduced motion.
 */

/** One wave crest every 50 units; the path is 200 wide so sliding it by half loops seamlessly. */
const WAVE_PATH =
  'M0 10 Q12.5 2 25 10 T50 10 T75 10 T100 10 T125 10 T150 10 T175 10 T200 10 V40 H0 Z';

const SIZES = {
  sm: { disc: 40, mark: 18 },
  md: { disc: 72, mark: 30 },
  lg: { disc: 104, mark: 44 },
} as const;

export function WaveLoader({
  size = 'md',
  label,
  className,
}: {
  size?: keyof typeof SIZES;
  /** Read out to screen readers and shown under the disc (md and lg) */
  label?: string;
  className?: string;
}) {
  const { disc, mark } = SIZES[size];
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn('inline-flex flex-col items-center gap-4', className)}
    >
      <div className="tb-wave" style={{ width: disc, height: disc }} aria-hidden="true">
        <span className="tb-wave__ripple" />
        <span className="tb-wave__ripple tb-wave__ripple--late" />
        <div className="tb-wave__disc">
          <div className="tb-wave__water">
            <svg
              className="tb-wave__layer tb-wave__layer--back"
              viewBox="0 0 200 40"
              preserveAspectRatio="none"
            >
              <path d={WAVE_PATH} />
            </svg>
            <svg
              className="tb-wave__layer tb-wave__layer--front"
              viewBox="0 0 200 40"
              preserveAspectRatio="none"
            >
              <path d={WAVE_PATH} />
            </svg>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element -- tiny static mark; must render instantly */}
          <img
            src="/logo-mark.webp"
            alt=""
            width={mark}
            height={mark}
            className="tb-wave__mark"
            style={{ width: mark }}
          />
        </div>
      </div>
      {label && size !== 'sm' ? (
        <p className="tb-wave__label text-sm font-medium text-slate-600">{label}</p>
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
