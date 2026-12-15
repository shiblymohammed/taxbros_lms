import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import type { StudentToday } from '@/lib/self-attendance';

const toast = vi.fn();
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast }) }));

const studentToday = vi.fn();
const studentCheckIn = vi.fn();
vi.mock('@/lib/self-attendance', async (original) => ({
  ...(await original<typeof import('@/lib/self-attendance')>()),
  selfAttendanceApi: {
    studentToday: () => studentToday(),
    studentCheckIn: (...args: unknown[]) => studentCheckIn(...args),
  },
}));

import { StudentAutoCheckIn } from './student-auto-check-in';

const today = (
  autoCheckIn: boolean,
  classes: Partial<StudentToday['classes'][number]>[]
): StudentToday => ({
  date: '2026-12-08',
  requiresPlace: true,
  autoCheckIn,
  usesLocation: false,
  classes: classes.map((c, i) => ({
    registerId: `reg-${i + 1}`,
    className: `Batch ${i + 1}`,
    open: true,
    status: null,
    markedAt: null,
    selfMarked: false,
    checkInAt: null,
    checkOutAt: null,
    canCheckOut: false,
    ...c,
  })),
});

const flush = () => new Promise((r) => setTimeout(r, 0));

describe('Automatic student check-in', () => {
  beforeEach(() => {
    toast.mockReset();
    studentToday.mockReset();
    studentCheckIn.mockReset();
  });

  it('checks the student in to an open class when the setting is on', async () => {
    studentToday.mockResolvedValue(today(true, [{}]));
    studentCheckIn.mockResolvedValue({
      className: 'Batch 1',
      date: '2026-12-08',
      status: 'PRESENT',
      markedAt: '2026-12-08T04:00:00Z',
      alreadyMarked: false,
    });
    render(<StudentAutoCheckIn />);
    await waitFor(() => expect(studentCheckIn).toHaveBeenCalledWith('reg-1', null));
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Checked in: Batch 1' }))
    );
  });

  it('does nothing when the setting is off', async () => {
    studentToday.mockResolvedValue(today(false, [{}]));
    render(<StudentAutoCheckIn />);
    await waitFor(() => expect(studentToday).toHaveBeenCalled());
    await flush();
    expect(studentCheckIn).not.toHaveBeenCalled();
  });

  it('skips classes that are closed or already marked', async () => {
    studentToday.mockResolvedValue(
      today(true, [
        { open: false },
        { status: 'PRESENT' as StudentToday['classes'][number]['status'] },
      ])
    );
    render(<StudentAutoCheckIn />);
    await waitFor(() => expect(studentToday).toHaveBeenCalled());
    await flush();
    expect(studentCheckIn).not.toHaveBeenCalled();
  });

  it('tells the student once when they are not at the institute', async () => {
    studentToday.mockResolvedValue(today(true, [{}]));
    studentCheckIn.mockRejectedValue({
      response: {
        data: { code: 'NOT_AT_INSTITUTE', message: 'Connect to the institute Wi-Fi to check in.' },
      },
    });
    render(<StudentAutoCheckIn />);
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Could not check you in to Batch 1',
          variant: 'destructive',
        })
      )
    );
    expect(studentCheckIn).toHaveBeenCalledTimes(1);
  });
});
