'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { fmt, presetRange, workReportsApi, type WorkReport } from '@/lib/work-reports';
import { workTasksApi, type TaskListItem, type TaskSummary } from '@/lib/work-tracker';
import { StatTile, TaskCards } from './task-ui';

/**
 * Student home: the work tracker section of the student dashboard (spec: total, completed,
 * pending, corrections, then "My assigned tasks"). Hidden until the student has a task.
 */
export function StudentWorkSection() {
  const [summary, setSummary] = useState<TaskSummary | null>(null);
  const [tasks, setTasks] = useState<TaskListItem[]>([]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([workTasksApi.summary(), workTasksApi.list({ open: 'true', limit: 3 })])
      .then(([s, l]) => {
        if (cancelled) return;
        setSummary(s);
        setTasks(l.items);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  if (!summary || summary.total === 0) return null;
  return (
    <section aria-label="My work" className="rounded-[1.25rem] border bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-base font-bold text-slate-900 sm:text-lg">My work</h2>
        <Link
          href="/student/tasks"
          className="inline-flex items-center gap-1 text-sm font-medium text-brand-strong hover:underline"
        >
          All tasks <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
      <div className="mb-4 grid grid-cols-2 gap-3 2xl:grid-cols-4">
        <StatTile label="Total tasks" value={summary.total} />
        <StatTile label="Completed" value={summary.completed} tone="good" />
        <StatTile label="Pending" value={summary.waitingOnMe} />
        <StatTile label="Corrections" value={summary.corrections} tone="warn" />
      </div>
      {tasks.length === 0 ? (
        <p className="text-sm text-slate-500">Nothing to do right now. Well done!</p>
      ) : (
        <TaskCards tasks={tasks} hrefFor={(t) => `/student/tasks/${t.id}`} showStudent={false} />
      )}
    </section>
  );
}

/** Student "My performance" card over the last 30 days (their own row of the report) */
export function StudentPerformanceCard() {
  const [report, setReport] = useState<WorkReport | null>(null);
  useEffect(() => {
    const { from, to } = presetRange('30d');
    workReportsApi
      .get(from, to)
      .then(setReport)
      .catch(() => setReport(null));
  }, []);
  const me = report?.students[0];
  if (!me) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">My performance · last 30 days</CardTitle>
        <CardDescription>
          Score: 35% review quality, 25% on-time submission, 20% done right first time, 20%
          completion of tasks due (higher priority counts more).
        </CardDescription>
      </CardHeader>
      <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-6">
        <StatTile label="Score" value={fmt(me.score)} tone="good" />
        <StatTile label="Completed" value={me.completed} />
        <StatTile label="On time" value={fmt(me.onTimeRate, '%')} />
        <StatTile label="Average quality" value={fmt(me.avgQuality, ' / 5')} />
        <StatTile label="Returned for correction" value={me.returned} tone="warn" />
        <StatTile label="Attendance" value={fmt(me.attendanceRate, '%')} />
      </CardContent>
    </Card>
  );
}

/**
 * Admin dashboard: the work tracker at a glance (spec: overall productivity, pending tasks,
 * quality, staff performance and student progress), linking to the full reports.
 */
export function AdminWorkOverview() {
  const [summary, setSummary] = useState<TaskSummary | null>(null);
  const [report, setReport] = useState<WorkReport | null>(null);
  useEffect(() => {
    const { from, to } = presetRange('30d');
    workTasksApi
      .summary()
      .then(setSummary)
      .catch(() => undefined);
    workReportsApi
      .get(from, to)
      .then(setReport)
      .catch(() => undefined);
  }, []);
  if (!summary) return null;

  const o = report?.overview;
  const topStaff = report?.staff
    .filter((s) => s.score !== null)
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))[0];
  const needsHelp = report?.students.filter((s) => s.overdue > 0 || s.returned > 1).length ?? 0;

  return (
    <Card className="mb-6 shadow-sm">
      <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
        <div>
          <CardTitle className="text-lg">Work tracker</CardTitle>
          <CardDescription>Open work now, and the last 30 days</CardDescription>
        </div>
        <div className="flex shrink-0 gap-3 text-sm">
          <Link href="/staff/approvals" className="font-medium text-brand-strong hover:underline">
            Approvals
          </Link>
          <Link
            href="/staff/reports"
            className="inline-flex items-center gap-1 font-medium text-brand-strong hover:underline"
          >
            Reports <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatTile label="Open tasks" value={summary.open} />
          <StatTile label="Under review" value={summary.waitingOnMe} />
          <StatTile label="Awaiting approval" value={summary.awaitingApproval} tone="warn" />
          <StatTile label="Overdue" value={summary.overdue} tone="warn" />
        </div>
        {o && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile label="Completed (30 days)" value={o.completed} tone="good" />
            <StatTile label="On-time submissions" value={fmt(o.onTimeRate, '%')} />
            <StatTile label="Average quality" value={fmt(o.avgQuality, ' / 5')} />
            <StatTile label="Average review time" value={fmt(o.avgReviewHours, ' h')} />
          </div>
        )}
        {report && (
          <p className="text-sm text-slate-600">
            {topStaff ? (
              <>
                Top staff score:{' '}
                <span className="font-semibold text-slate-900">{topStaff.name}</span> (
                {topStaff.score}).{' '}
              </>
            ) : null}
            {needsHelp > 0 ? (
              <>
                <span className="font-semibold text-amber-700">{needsHelp}</span> student(s) have
                overdue work or repeated corrections.
              </>
            ) : (
              'No students with overdue work or repeated corrections.'
            )}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
