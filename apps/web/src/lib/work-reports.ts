import { apiClient } from './api';
import type { TaskStatus } from './work-tracker';

export interface WorkReport {
  range: { from: string; to: string; timezone: string };
  scope: 'institute' | 'team' | 'mine';
  generatedAt: string;
  overview: {
    assigned: number;
    completed: number;
    underReview: number;
    awaitingApproval: number;
    overdue: number;
    open: number;
    pendingCorrections: number;
    returned: number;
    onTimeRate: number | null;
    avgQuality: number | null;
    avgReviewHours: number | null;
    daily: Array<{ day: string; assigned: number; completed: number }>;
    byDepartment: Array<{ department: string; assigned: number; completed: number }>;
    byStatus: Array<{ status: TaskStatus; count: number }>;
  };
  students: Array<{
    id: string;
    name: string;
    admissionId: string;
    supervisor: string | null;
    assigned: number;
    completed: number;
    pending: number;
    overdue: number;
    returned: number;
    onTimeRate: number | null;
    avgQuality: number | null;
    attendanceRate: number | null;
    score: number | null;
  }>;
  staff: Array<{
    id: string;
    name: string;
    staffCode: string;
    role: 'STAFF' | 'MANAGER';
    manager: string | null;
    studentsSupervised: number;
    tasksAssigned: number;
    reviewsCompleted: number;
    avgTurnaroundHours: number | null;
    correctionsIdentified: number;
    returnsToStudent: number;
    managerRejectionRate: number | null;
    pendingReviews: number;
    score: number | null;
  }>;
  managers: Array<{
    id: string;
    name: string;
    approved: number;
    returned: number;
    avgApprovalHours: number | null;
    outstanding: number;
  }>;
}

export const workReportsApi = {
  get: async (from: string, to: string) =>
    (await apiClient.get<WorkReport>('/work-reports', { params: { from, to } })).data,
  sendDaily: async () =>
    (
      await apiClient.post<{ sent: boolean; message: string }>('/work-reports/daily/send', {
        force: true,
      })
    ).data,
};

/** YYYY-MM-DD in the browser's local calendar */
export function localDate(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function shiftDate(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number);
  return localDate(new Date(y, m - 1, d + days));
}

export type RangePreset = 'today' | '7d' | '30d' | 'month' | 'custom';

export function presetRange(
  p: Exclude<RangePreset, 'custom'>,
  today = localDate()
): { from: string; to: string } {
  if (p === 'today') return { from: today, to: today };
  if (p === '7d') return { from: shiftDate(today, -6), to: today };
  if (p === 'month') return { from: `${today.slice(0, 8)}01`, to: today };
  return { from: shiftDate(today, -29), to: today };
}

export function fmt(v: number | null | undefined, suffix = ''): string {
  return v === null || v === undefined ? '—' : `${v}${suffix}`;
}
