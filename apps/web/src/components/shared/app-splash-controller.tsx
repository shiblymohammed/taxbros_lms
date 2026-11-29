'use client';

import { useEffect } from 'react';

/** Shortest time the splash stays up, counted from the start of the launch */
const MIN_SHOWN_MS = 1800;
const FADE_MS = 550;

type CapacitorWindow = Window & {
  Capacitor?: {
    Plugins?: { SplashScreen?: { hide?: (options?: { fadeOutDuration?: number }) => unknown } };
  };
};

/**
 * Closes the native launch screen (the branded splash underneath looks the same, so the hand-over
 * is invisible), then fades the splash out once the page has loaded.
 */
export function AppSplashController() {
  useEffect(() => {
    try {
      (window as CapacitorWindow).Capacitor?.Plugins?.SplashScreen?.hide?.({
        fadeOutDuration: 150,
      });
    } catch {
      // Not inside the Android app
    }

    const root = document.documentElement;
    if (!root.classList.contains('tb-splash')) return;

    let showTimer: ReturnType<typeof setTimeout> | undefined;
    let fadeTimer: ReturnType<typeof setTimeout> | undefined;
    const finish = () => {
      root.classList.add('tb-splash-out');
      fadeTimer = setTimeout(() => {
        root.classList.remove('tb-splash', 'tb-splash-out');
        try {
          sessionStorage.setItem('tb-splash', '1');
        } catch {
          // Private mode: it just shows again next time
        }
      }, FADE_MS);
    };
    const start = () => {
      showTimer = setTimeout(finish, Math.max(300, MIN_SHOWN_MS - performance.now()));
    };

    if (document.readyState === 'complete') start();
    else window.addEventListener('load', start, { once: true });
    return () => {
      window.removeEventListener('load', start);
      clearTimeout(showTimer);
      clearTimeout(fadeTimer);
    };
  }, []);

  return null;
}
