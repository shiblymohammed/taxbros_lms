'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

const DEFAULT_IDLE_MS = 5 * 60 * 1000; // 5 minutes
const DEFAULT_JITTER_MS = 15_000; // 0-15s jitter to avoid 130 office PCs reloading in lockstep
const CHECK_INTERVAL_MS = 15_000;

const ACTIVITY_EVENTS: ReadonlyArray<keyof WindowEventMap> = [
  'mousemove',
  'mousedown',
  'keydown',
  'touchstart',
  'scroll',
  'wheel',
  'input',
];

/** Routes where an automatic reload would interrupt sign-in or discard an active exam */
export function shouldSkipAutoRefresh(pathname: string | null): boolean {
  if (!pathname) return false;
  if (pathname === '/login' || pathname.startsWith('/change-password')) return true;
  // Active quiz taking (/student/quizzes/<id>), but allow the list and results pages
  if (/^\/student\/quizzes\/[^/]+$/.test(pathname)) return true;
  return false;
}

interface IdleAutoRefreshProps {
  idleMs?: number;
  jitterMs?: number;
  onReload?: () => void;
}

/**
 * Automatically reloads the page after 5 minutes of inactivity so dashboards, task lists
 * and registers stay fresh without manual refreshes.
 *
 * - Resets on any user interaction (mouse, keyboard, touch, scroll, input).
 * - Never reloads while a tab is hidden in the background; instead reloads as soon as the
 *   user switches back after 5+ minutes idle.
 * - Skips active quiz-taking screens and open modal dialogs to avoid discarding unsaved work.
 */
export function IdleAutoRefresh({
  idleMs = DEFAULT_IDLE_MS,
  jitterMs = DEFAULT_JITTER_MS,
  onReload,
}: IdleAutoRefreshProps) {
  const pathname = usePathname();

  useEffect(() => {
    if (shouldSkipAutoRefresh(pathname)) return;

    const jitter = jitterMs > 0 ? Math.floor(Math.random() * jitterMs) : 0;
    const threshold = idleMs + jitter;
    let lastActivity = Date.now();
    let reloaded = false;

    const markActive = () => {
      lastActivity = Date.now();
    };

    const maybeReload = () => {
      if (reloaded) return;
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      // Don't interrupt an open confirmation/form modal
      if (typeof document !== 'undefined' && document.querySelector('[role="dialog"]')) return;
      if (Date.now() - lastActivity < threshold) return;
      reloaded = true;
      if (onReload) {
        onReload();
      } else if (typeof window !== 'undefined') {
        window.location.reload();
      }
    };

    for (const evt of ACTIVITY_EVENTS) {
      window.addEventListener(evt, markActive, { passive: true });
    }
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') maybeReload();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    const timer = window.setInterval(maybeReload, Math.min(CHECK_INTERVAL_MS, Math.max(1000, idleMs)));

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      for (const evt of ACTIVITY_EVENTS) {
        window.removeEventListener(evt, markActive);
      }
    };
  }, [pathname, idleMs, jitterMs, onReload]);

  return null;
}
