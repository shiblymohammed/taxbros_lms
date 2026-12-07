import { afterWrongPassword, liveCount, secondsLeft, waitSeconds, waitText } from './sign-in-limit';

describe('sign-in limit', () => {
  it('waits nothing for the first 3 wrong passwords, then 30 s rising to 1 h', () => {
    expect([1, 2, 3].map(waitSeconds)).toEqual([0, 0, 0]);
    expect([4, 5, 6, 7, 8, 9, 10, 25].map(waitSeconds)).toEqual([
      30, 60, 120, 300, 900, 1800, 3600, 3600,
    ]);
  });

  it('counts on from the stored run, or starts again after a day', () => {
    const now = new Date('2026-12-07T09:00:00Z');
    const recent = { count: 4, until: new Date(now.getTime() - 60_000) };
    expect(afterWrongPassword(recent, now)).toEqual({
      count: 5,
      until: new Date(now.getTime() + 60_000),
    });
    const old = { count: 9, until: new Date(now.getTime() - 25 * 3600_000) };
    expect(liveCount(old, now)).toBe(0);
    expect(afterWrongPassword(old, now)).toEqual({ count: 1, until: now });
  });

  it('rounds the time left up to whole seconds and words it', () => {
    const now = new Date('2026-12-07T09:00:00Z');
    expect(secondsLeft(new Date(now.getTime() + 1500), now)).toBe(2);
    expect(secondsLeft(now, now)).toBe(0);
    expect(secondsLeft(null, now)).toBe(0);
    expect([1, 30, 60, 90, 900, 3600].map(waitText)).toEqual([
      '1 second',
      '30 seconds',
      '1 minute',
      '2 minutes',
      '15 minutes',
      '1 hour',
    ]);
  });
});
