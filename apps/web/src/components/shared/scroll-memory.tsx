'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

/**
 * Brings people back to where they were on a page.
 *
 * The browser's own scroll restoration gives up on these screens: they load their data after the
 * page opens, so when you go back the page is still short and the browser scrolls to the top.
 * This remembers each page's position and, when you return (Back, or a "Back to …" link that calls
 * `returnTo`), waits until the page is tall enough again before scrolling there.
 */

const KEY = 'tb-scroll-positions';
const RETURN_KEY = 'tb-scroll-return';
/** Give up waiting for content after this long */
const RESTORE_TIMEOUT_MS = 4000;

function readPositions(): Record<string, number> {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? '{}') as Record<string, number>;
  } catch {
    return {};
  }
}

function savePosition(path: string, y: number) {
  try {
    const all = readPositions();
    all[path] = Math.round(y);
    sessionStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    // Storage full or blocked: positions just aren't remembered
  }
}

/** Call before navigating "back" to a page with a link, so it reopens at its last position. */
export function returnTo(path: string) {
  try {
    sessionStorage.setItem(RETURN_KEY, path.split(/[?#]/)[0]);
  } catch {
    // ignore
  }
}

export function ScrollMemory() {
  const pathname = usePathname();
  const cameBack = useRef(false);

  // Back/forward buttons
  useEffect(() => {
    const onPop = () => {
      cameBack.current = true;
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Remember this page's position as the user scrolls
  useEffect(() => {
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => savePosition(pathname, window.scrollY));
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
    };
  }, [pathname]);

  // Arriving on a page: restore its position if we came back to it
  useEffect(() => {
    let requested = false;
    try {
      requested = sessionStorage.getItem(RETURN_KEY) === pathname;
      if (requested) sessionStorage.removeItem(RETURN_KEY);
    } catch {
      // ignore
    }
    const restore = cameBack.current || requested;
    cameBack.current = false;
    const target = readPositions()[pathname];
    if (!restore || !target) return;

    const started = performance.now();
    let frame = 0;
    let userScrolled = false;
    const stop = () => {
      userScrolled = true;
    };
    window.addEventListener('wheel', stop, { passive: true, once: true });
    window.addEventListener('touchstart', stop, { passive: true, once: true });
    window.addEventListener('keydown', stop, { once: true });

    const attempt = () => {
      if (userScrolled) return;
      const reachable = document.documentElement.scrollHeight - window.innerHeight >= target - 4;
      if (reachable) {
        window.scrollTo({ top: target, behavior: 'instant' as ScrollBehavior });
        return;
      }
      if (performance.now() - started < RESTORE_TIMEOUT_MS) frame = requestAnimationFrame(attempt);
    };
    frame = requestAnimationFrame(attempt);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('wheel', stop);
      window.removeEventListener('touchstart', stop);
      window.removeEventListener('keydown', stop);
    };
  }, [pathname]);

  return null;
}
