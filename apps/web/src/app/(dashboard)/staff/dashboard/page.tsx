'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { WaveLoader } from '@/components/ui/wave-loader';
import { getStoredUser } from '@/lib/auth';
import { getApiErrorMessage } from '@/lib/lab-validation';
import { cn } from '@/lib/utils';
import {
  workTasksApi,
  type StudentOverview,
  type TaskListItem,
  type TaskSummary,
} from '@/lib/work-tracker';
import { StatTile, TaskCards } from '@/components/features/work-tracker/task-ui';

/** Supervisor home: what waits on me, and how each of my students is doing */
export default function StaffDashboardPage() {
  const [isManager, setIsManager] = useState(false);
  const [summary, setSummary] = useState<TaskSummary | null>(null);
  const [queue, setQueue] = useState<TaskListItem[]>([]);
  const [approvals, setApprovals] = useState<TaskListItem[]>([]);
  const [students, setStudents] = useState<StudentOverview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const role = getStoredUser()?.role;
    const manager = role === 'MANAGER' || role === 'ADMINISTRATOR' || role === 'SUPER_ADMIN';
    setIsManager(manager);
    try {
      const [s, q, a, st] = await Promise.all([
        workTasksApi.summary(),
        workTasksApi.list({ view: 'review', limit: 5 }),
        manager ? workTasksApi.list({ view: 'approvals', limit: 5 }) : Promise.resolve(null),
        workTasksApi.studentsOverview(),
      ]);
      setSummary(s);
      setQueue(q.items);
      setApprovals(a?.items ?? []);
      setStudents(st);
      setError(null);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not load the dashboard'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <WaveLoader size="md" label="Loading dashboard…" />
      </div>
    );
  }

  return (
    <div className="container mx-auto max-w-6xl space-y-6 px-4 py-6 sm:py-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">Work dashboard</h1>
          <p className="mt-1 text-sm text-slate-500">
            {isManager
              ? 'Your team’s students, reviews and approvals.'
              : 'Your students, their tasks and your review queue.'}
          </p>
        </div>
        <Button asChild className="gap-2">
          <Link href="/staff/tasks/new">
            <Plus className="h-4 w-4" /> Assign task
          </Link>
        </Button>
      </div>

      {error && (
        <p role="alert" className="rounded-md bg-red-50 p-4 text-sm text-red-800">
          {error}
        </p>
      )}

      {summary && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {isManager ? (
            <>
              <StatTile label="Staff members" value={summary.staffMembers} />
              <StatTile label="Student tasks" value={summary.total} />
              <StatTile label="Pending approvals" value={summary.awaitingApproval} tone="warn" />
              <StatTile label="Approved by me" value={summary.approvedByMe} tone="good" />
            </>
          ) : (
            <>
              <StatTile label="Students assigned" value={summary.studentsSupervised} />
              <StatTile label="Tasks assigned" value={summary.assignedByMe} />
              <StatTile label="Pending reviews" value={summary.waitingOnMe} tone="warn" />
              <StatTile label="Reviewed" value={summary.reviewedByMe} tone="good" />
            </>
          )}
          <StatTile label="Overdue" value={summary.overdue} tone="warn" />
          <StatTile label="In correction" value={summary.corrections} />
        </div>
      )}

      <div className={cn('grid gap-6', isManager && 'lg:grid-cols-2')}>
        <QueueCard
          title="Pending student reviews"
          href="/staff/tasks"
          items={queue}
          base="/staff/tasks"
          empty="Nothing to review right now."
        />
        {isManager && (
          <QueueCard
            title="Awaiting my approval"
            href="/staff/approvals"
            items={approvals}
            base="/staff/approvals"
            empty="No reviews waiting for approval."
          />
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{isManager ? 'Team students' : 'My students'}</CardTitle>
        </CardHeader>
        <CardContent>
          {students.length === 0 ? (
            <p className="text-sm text-slate-500">
              No students are assigned to you yet. A manager or administrator assigns them under
              Supervision.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs uppercase tracking-wide text-slate-500">
                    <th className="py-2 pr-4">Student</th>
                    {isManager && <th className="py-2 pr-4">Supervisor</th>}
                    <th className="py-2 pr-4 text-right">Open</th>
                    <th className="py-2 pr-4 text-right">Corrections</th>
                    <th className="py-2 pr-4 text-right">Overdue</th>
                    <th className="py-2 text-right">Completed</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((s) => (
                    <tr key={s.id} className="border-b last:border-0">
                      <td className="py-2.5 pr-4">
                        <p className="font-medium text-slate-900">{s.name}</p>
                        <p className="text-xs text-slate-500">{s.admissionId}</p>
                      </td>
                      {isManager && (
                        <td className="py-2.5 pr-4 text-slate-600">{s.supervisorName}</td>
                      )}
                      <td className="py-2.5 pr-4 text-right tabular-nums">{s.open}</td>
                      <td
                        className={cn(
                          'py-2.5 pr-4 text-right tabular-nums',
                          s.corrections > 0 && 'text-amber-700'
                        )}
                      >
                        {s.corrections}
                      </td>
                      <td
                        className={cn(
                          'py-2.5 pr-4 text-right tabular-nums',
                          s.overdue > 0 && 'font-semibold text-red-700'
                        )}
                      >
                        {s.overdue}
                      </td>
                      <td className="py-2.5 text-right tabular-nums text-emerald-700">
                        {s.completed}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function QueueCard({
  title,
  href,
  items,
  base,
  empty,
}: {
  title: string;
  href: string;
  items: TaskListItem[];
  base: string;
  empty: string;
}) {
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base">{title}</CardTitle>
        <Link
          href={href}
          className="inline-flex items-center gap-1 text-sm text-brand-strong hover:underline"
        >
          See all <ArrowRight className="h-4 w-4" />
        </Link>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="text-sm text-slate-500">{empty}</p>
        ) : (
          <TaskCards tasks={items} hrefFor={(t) => `${base}/${t.id}`} />
        )}
      </CardContent>
    </Card>
  );
}
