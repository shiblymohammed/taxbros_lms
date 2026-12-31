import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';

let mockPathname = '/staff/tasks';
vi.mock('next/navigation', () => ({
  usePathname: () => mockPathname,
}));

import { IdleAutoRefresh, shouldSkipAutoRefresh } from './idle-auto-refresh';

describe('IdleAutoRefresh', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    mockPathname = '/staff/tasks';
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      value: 'visible',
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('reloads after 5 minutes of inactivity', () => {
    const onReload = vi.fn();
    render(<IdleAutoRefresh idleMs={5 * 60_000} jitterMs={0} onReload={onReload} />);

    vi.advanceTimersByTime(4 * 60_000 + 45_000);
    expect(onReload).not.toHaveBeenCalled();

    vi.advanceTimersByTime(30_000);
    expect(onReload).toHaveBeenCalledTimes(1);
  });

  it('resets the timer on user activity', () => {
    const onReload = vi.fn();
    render(<IdleAutoRefresh idleMs={5 * 60_000} jitterMs={0} onReload={onReload} />);

    vi.advanceTimersByTime(4 * 60_000);
    window.dispatchEvent(new Event('keydown'));

    vi.advanceTimersByTime(4 * 60_000);
    expect(onReload).not.toHaveBeenCalled();

    vi.advanceTimersByTime(60_000);
    expect(onReload).toHaveBeenCalledTimes(1);
  });

  it('skips login, change-password, and active quiz-taking screens', () => {
    expect(shouldSkipAutoRefresh('/login')).toBe(true);
    expect(shouldSkipAutoRefresh('/change-password')).toBe(true);
    expect(shouldSkipAutoRefresh('/student/quizzes/abc-123')).toBe(true);
    expect(shouldSkipAutoRefresh('/student/quizzes')).toBe(false);
    expect(shouldSkipAutoRefresh('/student/quizzes/abc-123/results/r1')).toBe(false);
    expect(shouldSkipAutoRefresh('/staff/tasks')).toBe(false);
  });
});
