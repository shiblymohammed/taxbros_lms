'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Plus, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { WaveLoader } from '@/components/ui/wave-loader';
import { getApiErrorMessage } from '@/lib/lab-validation';
import {
  STATUS_LABEL,
  departmentsApi,
  workTasksApi,
  type Department,
  type TaskListItem,
  type TaskListQuery,
  type TaskStatus,
  type TaskSummary,
} from '@/lib/work-tracker';
import { StatTile, TaskCards } from './task-ui';

export type TaskTab = { key: string; label: string; query: TaskListQuery };

interface Props {
  title: string;
  description: string;
  tabs: TaskTab[];
  /** Where a task opens, e.g. /staff/tasks/:id */
  basePath: string;
  canCreate?: boolean;
  showStudent?: boolean;
  /** Which headline numbers to show */
  stats: Array<{ key: keyof TaskSummary; label: string; tone?: 'default' | 'warn' | 'good' }>;
  emptyText: string;
}

const PAGE_SIZE = 20;

/** Task list with summary tiles, tabs and filters: used by students, staff and managers */
export function TaskListScreen({
  title,
  description,
  tabs,
  basePath,
  canCreate,
  showStudent = true,
  stats,
  emptyText,
}: Props) {
  const [tab, setTab] = useState(tabs[0].key);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<TaskStatus | 'ALL'>('ALL');
  const [departmentId, setDepartmentId] = useState<string>('ALL');
  const [departments, setDepartments] = useState<Department[]>([]);
  const [summary, setSummary] = useState<TaskSummary | null>(null);
  const [items, setItems] = useState<TaskListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const query = tabs.find((t) => t.key === tab)?.query ?? {};

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await workTasksApi.list({
        ...query,
        search: search.trim() || undefined,
        status: status === 'ALL' ? query.status : status,
        departmentId: departmentId === 'ALL' ? undefined : departmentId,
        page,
        limit: PAGE_SIZE,
      });
      setItems(res.items);
      setTotal(res.total);
      setError(null);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not load tasks'));
    } finally {
      setLoading(false);
    }
    // query is derived from tab
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, search, status, departmentId, page]);

  useEffect(() => {
    const t = setTimeout(load, search ? 300 : 0);
    return () => clearTimeout(t);
  }, [load, search]);

  useEffect(() => {
    workTasksApi
      .summary()
      .then(setSummary)
      .catch(() => setSummary(null));
    if (showStudent)
      departmentsApi
        .list()
        .then(setDepartments)
        .catch(() => setDepartments([]));
  }, [showStudent]);

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="container mx-auto max-w-5xl px-4 py-6 sm:py-8">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">{title}</h1>
          <p className="mt-1 text-sm text-slate-500">{description}</p>
        </div>
        {canCreate && (
          <Button asChild className="gap-2">
            <Link href={`${basePath}/new`}>
              <Plus className="h-4 w-4" /> Assign task
            </Link>
          </Button>
        )}
      </div>

      {summary && (
        <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {stats.map((s) => (
            <StatTile key={s.key} label={s.label} value={summary[s.key]} tone={s.tone} />
          ))}
        </div>
      )}

      {tabs.length > 1 && (
        <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="Task lists">
          {tabs.map((t) => (
            <Button
              key={t.key}
              role="tab"
              aria-selected={tab === t.key}
              variant={tab === t.key ? 'default' : 'outline'}
              size="sm"
              onClick={() => {
                setTab(t.key);
                setPage(1);
              }}
            >
              {t.label}
            </Button>
          ))}
        </div>
      )}

      <div className="mb-4 grid gap-2 sm:grid-cols-[1fr_200px_200px]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder={showStudent ? 'Search task, student or staff' : 'Search tasks'}
            className="pl-9"
            aria-label="Search tasks"
          />
        </div>
        <Select
          value={status}
          onValueChange={(v) => {
            setStatus(v as TaskStatus | 'ALL');
            setPage(1);
          }}
        >
          <SelectTrigger aria-label="Status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All statuses</SelectItem>
            {(Object.keys(STATUS_LABEL) as TaskStatus[])
              .filter((s) => s !== 'STAFF_REVIEW_COMPLETED' && s !== 'APPROVED')
              .map((s) => (
                <SelectItem key={s} value={s}>
                  {STATUS_LABEL[s]}
                </SelectItem>
              ))}
          </SelectContent>
        </Select>
        {showStudent && (
          <Select
            value={departmentId}
            onValueChange={(v) => {
              setDepartmentId(v);
              setPage(1);
            }}
          >
            <SelectTrigger aria-label="Department">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All departments</SelectItem>
              {departments.map((d) => (
                <SelectItem key={d.id} value={d.id}>
                  {d.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      {error ? (
        <p role="alert" className="rounded-md bg-red-50 p-4 text-sm text-red-800">
          {error}
        </p>
      ) : loading && items.length === 0 ? (
        <div className="flex justify-center py-16">
          <WaveLoader size="md" label="Loading tasks…" />
        </div>
      ) : items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white py-12 text-center text-sm text-slate-500">
          {emptyText}
        </p>
      ) : (
        <>
          <TaskCards
            tasks={items}
            hrefFor={(t) => `${basePath}/${t.id}`}
            showStudent={showStudent}
          />
          {pages > 1 && (
            <div className="mt-4 flex items-center justify-between text-sm text-slate-500">
              <span>
                Page {page} of {pages} · {total} tasks
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage(page - 1)}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= pages}
                  onClick={() => setPage(page + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
