import { describe, expect, it } from 'vitest';
import { formatWait, wrongPasswordText } from './sign-in-wait';

describe('sign-in wait', () => {
  it('shows seconds, then minutes and hours as a clock', () => {
    expect(formatWait(1)).toBe('1 second');
    expect(formatWait(29.2)).toBe('30 seconds');
    expect(formatWait(60)).toBe('1:00');
    expect(formatWait(245)).toBe('4:05');
    expect(formatWait(3600)).toBe('1:00:00');
  });

  it('warns only when one or two tries are left', () => {
    expect(wrongPasswordText(2)).toBe('Incorrect email or password.');
    expect(wrongPasswordText(undefined)).toBe('Incorrect email or password.');
    expect(wrongPasswordText(1)).toBe(
      'Incorrect email or password. 2 tries left before you have to wait.'
    );
    expect(wrongPasswordText(0)).toBe(
      'Incorrect email or password. 1 try left before you have to wait.'
    );
  });
});
