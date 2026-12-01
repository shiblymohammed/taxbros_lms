'use client';

import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Loading indicators: the classic spinner (the customer preferred it to the 29 Nov wave and
 * floating-logo loaders). The component names are kept so every screen that uses them keeps
 * working unchanged:
 *
 * - `WaveLoader`: a spinner with an optional label underneath (md and lg).
 * - `PageLoader`: a spinner centred in the available space, with a label.
 * - `InlineWave`: a small spinner for buttons and next to text, in the current text colour.
 * - `ActivityWaveBar`: no longer shows anything.
 */

/** Spinner size for each loader size */
const SIZES = {
  sm: 'h-5 w-5',
  md: 'h-8 w-8',
  lg: 'h-10 w-10',
} as const;

export function WaveLoader({
  size = 'md',
  label,
  className,
}: {
  size?: keyof typeof SIZES;
  /** Read out to screen readers and shown under the spinner (md and lg) */
  label?: string;
  className?: string;
}) {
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
      <Loader2 className={cn('animate-spin text-gray-500', SIZES[size])} aria-hidden="true" />
      {label && size !== 'sm' ? (
        <p className="text-sm text-slate-600">{label}</p>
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

/** Small spinner for buttons and inline text. Inherits the text colour. */
export function InlineWave({ className, label }: { className?: string; label?: string }) {
  return (
    <Loader2
      className={cn('inline h-4 w-4 shrink-0 animate-spin', className)}
      role={label ? 'status' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    />
  );
}

/** The top activity bar was part of the wave design; kept as a no-op for existing imports. */
export function ActivityWaveBar() {
  return null;
}
