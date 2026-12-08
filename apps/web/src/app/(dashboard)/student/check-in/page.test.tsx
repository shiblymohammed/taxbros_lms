import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { StudentToday } from '@/lib/self-attendance';
import { AttendanceStatus } from '@/lib/api';

vi.mock('@/lib/institute-time', () => ({ useInstituteTimezone: () => 'Asia/Kolkata' }));

const studentToday = vi.fn();
const studentCheckIn = vi.fn();
vi.mock('@/lib/self-attendance', async (original) => ({
  ...(await original<typeof import('@/lib/self-attendance')>()),
  selfAttendanceApi: {
    studentToday: () => studentToday(),
    studentCheckIn: (...args: unknown[]) => studentCheckIn(...args),
  },
}));

import StudentCheckInPage from './page';

const today = (classes: Partial<StudentToday['classes'][number]>[]): StudentToday => ({
  date: '2026-12-04',
  requiresPlace: false,
  autoCheckIn: false,
  usesLocation: false,
  classes: classes.map((c, i) => ({
    registerId: `reg-${i + 1}`,
    className: `Batch ${i + 1}`,
    open: true,
    status: null,
    markedAt: null,
    selfMarked: false,
    ...c,
  })),
});

const checkInButton = (name = 'Batch 1') =>
  screen.queryByRole('button', { name: `Check in to ${name}` });

describe('Student check-in page', () => {
  beforeEach(() => {
    studentToday.mockReset();
    studentCheckIn.mockReset();
  });

  it('shows a Check in button for an open class, and no code box or QR scanner', async () => {
    studentToday.mockResolvedValue(today([{}]));
    render(<StudentCheckInPage />);
    expect(await screen.findByRole('button', { name: 'Check in to Batch 1' })).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.queryByText(/scan|qr|code/i)).not.toBeInTheDocument();
  });

  it('checks in with one press, then hides the button', async () => {
    studentToday.mockResolvedValueOnce(today([{}]));
    studentToday.mockResolvedValue(
      today([
        { status: AttendanceStatus.PRESENT, markedAt: '2026-12-04T04:00:00Z', selfMarked: true },
      ])
    );
    studentCheckIn.mockResolvedValue({
      className: 'Batch 1',
      date: '2026-12-04',
      status: 'PRESENT',
      markedAt: '2026-12-04T04:00:00Z',
      alreadyMarked: false,
    });
    render(<StudentCheckInPage />);
    const button = await screen.findByRole('button', { name: 'Check in to Batch 1' });
    await act(async () => {
      fireEvent.click(button);
    });

    expect(studentCheckIn).toHaveBeenCalledWith('reg-1', null);
    await waitFor(() => expect(checkInButton()).not.toBeInTheDocument());
    expect(screen.getByText(/you are checked in: present/i)).toBeInTheDocument();
  });

  it('shows no Check in button once the student is marked', async () => {
    studentToday.mockResolvedValue(
      today([{ status: AttendanceStatus.LATE, markedAt: '2026-12-04T04:30:00Z', selfMarked: true }])
    );
    render(<StudentCheckInPage />);
    expect(await screen.findByText('Late')).toBeInTheDocument();
    expect(checkInButton()).not.toBeInTheDocument();
    expect(
      screen.getByText(/your attendance is marked for the classes open now/i)
    ).toBeInTheDocument();
  });

  it('shows no button while the teacher has not opened check-in', async () => {
    studentToday.mockResolvedValue(today([{ open: false }]));
    render(<StudentCheckInPage />);
    expect(await screen.findByText('Waiting')).toBeInTheDocument();
    expect(checkInButton()).not.toBeInTheDocument();
  });

  it('shows the button by itself once the teacher opens check-in', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      studentToday.mockResolvedValueOnce(today([{ open: false }]));
      studentToday.mockResolvedValue(today([{}]));
      render(<StudentCheckInPage />);
      expect(await screen.findByText('Waiting')).toBeInTheDocument();
      expect(checkInButton()).not.toBeInTheDocument();

      await act(async () => {
        await vi.advanceTimersByTimeAsync(5000);
      });
      expect(checkInButton()).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps the button for a second open class that is not marked yet', async () => {
    studentToday.mockResolvedValue(
      today([
        { status: AttendanceStatus.PRESENT, markedAt: '2026-12-04T04:00:00Z', selfMarked: true },
        {},
      ])
    );
    render(<StudentCheckInPage />);
    expect(await screen.findByRole('button', { name: 'Check in to Batch 2' })).toBeInTheDocument();
    expect(checkInButton('Batch 1')).not.toBeInTheDocument();
  });

  it('shows the reason when check-in is refused', async () => {
    studentToday.mockResolvedValue(today([{}]));
    studentCheckIn.mockRejectedValue({
      response: { data: { message: 'You need to be at the institute to check in.' } },
    });
    render(<StudentCheckInPage />);
    const button = await screen.findByRole('button', { name: 'Check in to Batch 1' });
    await act(async () => {
      fireEvent.click(button);
    });
    expect(await screen.findByRole('alert')).toHaveTextContent(/at the institute/i);
  });
});
