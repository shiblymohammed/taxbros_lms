'use client';

import Link from 'next/link';
import { AlertTriangle, CalendarClock, ChevronRight, RotateCcw, Send } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  PRIORITY_LABEL,
  PRIORITY_TONE,
  STATUS_LABEL,
  STATUS_TONE,
  formatDateTime,
  formatDue,
  type TaskListItem,
  type TaskPriority,
  type TaskStatus,
} from '@/lib/work-tracker';

/** Stages where the reviewer or manager is working from a submission */
const SUBMITTED_STAGES = ['SUBMITTED', 'STAFF_REVIEW', 'STAFF_CORRECTION', 'MANAGER_REVIEW'];

export function StatusPill({ status, className }: { status: TaskStatus; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset',
        STATUS_TONE[status],
        className
      )}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}

export function OverduePill() {
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700 ring-1 ring-inset ring-red-600/20">
      <AlertTriangle className="h-3 w-3" aria-hidden="true" /> Overdue
    </span>
  );
}

export function PriorityText({ priority }: { priority: TaskPriority }) {
  return (
    <span className={cn('text-xs font-semibold uppercase tracking-wide', PRIORITY_TONE[priority])}>
      {PRIORITY_LABEL[priority]}
    </span>
  );
}

export function ProgressBar({ value }: { value: number }) {
  return (
    <div
      className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100"
      role="progressbar"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label="Progress"
    >
      <div
        className="h-full rounded-full bg-brand transition-[width]"
        style={{ width: `${value}%` }}
      />
    </div>
  );
}

/** One headline number */
export function StatTile({
  label,
  value,
  tone = 'default',
}: {
  label: string;
  value: number | string;
  tone?: 'default' | 'warn' | 'good';
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <p
        className={cn(
          'text-2xl font-bold tabular-nums',
          tone === 'warn'
            ? 'text-amber-700'
            : tone === 'good'
              ? 'text-emerald-700'
              : 'text-slate-900'
        )}
      >
        {value}
      </p>
      <p className="mt-1 text-xs font-medium text-slate-500">{label}</p>
    </div>
  );
}

/** Responsive task cards (they read better than a table on phones) */
export function TaskCards({
  tasks,
  hrefFor,
  showStudent = true,
}: {
  tasks: TaskListItem[];
  hrefFor: (t: TaskListItem) => string;
  showStudent?: boolean;
}) {
  return (
    <ul className="space-y-3">
      {tasks.map((t) => (
        <li key={t.id}>
          <Link
            href={hrefFor(t)}
            className="group flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-brand/40 hover:shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <StatusPill status={t.status} />
                {t.isOverdue && <OverduePill />}
                <PriorityText priority={t.priority} />
                <span className="text-xs text-slate-400">{t.department.name}</span>
              </div>
              <p className="mt-2 truncate font-semibold text-slate-900">{t.title}</p>
              <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                {showStudent && t.student && (
                  <span>
                    Student: <span className="font-medium text-slate-700">{t.student.name}</span>
                  </span>
                )}
                {showStudent && !t.student && t.assigneeStaff && (
                  <span>
                    Staff:{' '}
                    <span className="font-medium text-slate-700">{t.assigneeStaff.name}</span>
                  </span>
                )}
                {t.reviewer ? (
                  <span>
                    Reviewer: <span className="font-medium text-slate-700">{t.reviewer.name}</span>
                  </span>
                ) : (
                  <span>
                    Approval:{' '}
                    <span className="font-medium text-slate-700">
                      {t.manager?.name ?? 'Manager / Admin'}
                    </span>
                  </span>
                )}
                {t.submittedAt && SUBMITTED_STAGES.includes(t.status) && (
                  <span className="inline-flex items-center gap-1 font-medium text-indigo-700">
                    <Send className="h-3.5 w-3.5" aria-hidden="true" /> Submitted{' '}
                    {formatDateTime(t.submittedAt)}
                  </span>
                )}
                <span className="inline-flex items-center gap-1">
                  <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" /> Due{' '}
                  {formatDue(t.dueAt)}
                </span>
                {t.correctionCount > 0 && (
                  <span className="inline-flex items-center gap-1 text-amber-700">
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> {t.correctionCount}{' '}
                    correction{t.correctionCount === 1 ? '' : 's'}
                  </span>
                )}
              </p>
              {['ASSIGNED', 'IN_PROGRESS', 'STUDENT_CORRECTION'].includes(t.status) && (
                <div className="mt-3 flex items-center gap-2">
                  <ProgressBar value={t.progressPercent} />
                  <span className="w-10 text-right text-xs tabular-nums text-slate-500">
                    {t.progressPercent}%
                  </span>
                </div>
              )}
            </div>
            <ChevronRight
              className="h-5 w-5 shrink-0 text-slate-300 transition group-hover:text-brand"
              aria-hidden="true"
            />
          </Link>
        </li>
      ))}
    </ul>
  );
}
