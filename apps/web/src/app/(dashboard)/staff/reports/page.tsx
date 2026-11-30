'use client';

import { useCallback, useEffect, useState } from 'react';
import { Download, Info, Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { WaveLoader } from '@/components/ui/wave-loader';
import { useToast } from '@/hooks/use-toast';
import { getStoredUser } from '@/lib/auth';
import { exportToCSV } from '@/lib/csv-export';
import { getApiErrorMessage } from '@/lib/lab-validation';
import { cn } from '@/lib/utils';
import { STATUS_LABEL } from '@/lib/work-tracker';
import {
  fmt,
  localDate,
  presetRange,
  workReportsApi,
  type RangePreset,
  type WorkReport,
} from '@/lib/work-reports';
import { StatTile } from '@/components/features/work-tracker/task-ui';
import {
  DailyTrendChart,
  HBarChart,
  LegendKey,
  VIZ,
} from '@/components/features/work-tracker/report-charts';

type Tab = 'overview' | 'students' | 'staff' | 'managers';

const PRESETS: Array<{ key: Exclude<RangePreset, 'custom'>; label: string }> = [
  { key: 'today', label: 'Today' },
  { key: '7d', label: 'Last 7 days' },
  { key: '30d', label: 'Last 30 days' },
  { key: 'month', label: 'This month' },
];

/** Daily, weekly and monthly work reports with performance of students, staff and managers */
export default function WorkReportsPage() {
  const { toast } = useToast();
  const [preset, setPreset] = useState<RangePreset>('30d');
  const [range, setRange] = useState(() => presetRange('30d'));
  const [tab, setTab] = useState<Tab>('overview');
  const [report, setReport] = useState<WorkReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [sending, setSending] = useState(false);

  // A link from the daily report email carries ?from=&to=
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const from = p.get('from');
    const to = p.get('to');
    if (from && to && /^\d{4}-\d{2}-\d{2}$/.test(from) && /^\d{4}-\d{2}-\d{2}$/.test(to)) {
      setRange({ from, to });
      setPreset(from === to && to === localDate() ? 'today' : 'custom');
    }
    const role = getStoredUser()?.role;
    setIsAdmin(role === 'ADMINISTRATOR' || role === 'SUPER_ADMIN');
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setReport(await workReportsApi.get(range.from, range.to));
      setError(null);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not load the report'));
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => {
    load();
  }, [load]);

  const choose = (p: Exclude<RangePreset, 'custom'>) => {
    setPreset(p);
    setRange(presetRange(p));
  };

  const sendDaily = async () => {
    setSending(true);
    try {
      const res = await workReportsApi.sendDaily();
      toast({ title: res.message });
    } catch (err) {
      toast({ variant: 'destructive', title: 'Not sent', description: getApiErrorMessage(err) });
    } finally {
      setSending(false);
    }
  };

  const tabs: Array<{ key: Tab; label: string }> = [
    { key: 'overview', label: 'Overview' },
    { key: 'students', label: 'Students' },
    { key: 'staff', label: 'Staff' },
    ...(report && report.managers.length > 0
      ? [{ key: 'managers' as Tab, label: 'Managers' }]
      : []),
  ];
  const fileRange = `${range.from}_to_${range.to}`;

  return (
    <div className="container mx-auto max-w-7xl space-y-6 px-4 py-6 sm:py-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">Work reports</h1>
          <p className="mt-1 text-sm text-slate-500">
            {report?.scope === 'institute'
              ? 'Everyone in the institute.'
              : report?.scope === 'team'
                ? 'Your team: the staff who report to you and their students.'
                : 'Your students and your reviews.'}
          </p>
        </div>
        {isAdmin && (
          <Button variant="outline" className="gap-2" onClick={sendDaily} disabled={sending}>
            <Mail className="h-4 w-4" /> Send today&apos;s daily report now
          </Button>
        )}
      </div>

      {/* Filters: one row, date range first; they scope everything below */}
      <div className="flex flex-wrap items-end gap-2">
        <div
          className="flex flex-wrap gap-1 rounded-lg border border-slate-200 bg-white p-1"
          role="group"
          aria-label="Date range"
        >
          {PRESETS.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => choose(p.key)}
              aria-pressed={preset === p.key}
              className={cn(
                'rounded-md px-3 py-1.5 text-sm transition-colors',
                preset === p.key
                  ? 'bg-brand-strong font-semibold text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-1 text-xs text-slate-500">
          From
          <Input
            type="date"
            value={range.from}
            max={range.to}
            onChange={(e) => {
              if (!e.target.value) return;
              setPreset('custom');
              setRange((r) => ({ ...r, from: e.target.value }));
            }}
            className="h-9 w-40"
          />
        </label>
        <label className="flex items-center gap-1 text-xs text-slate-500">
          To
          <Input
            type="date"
            value={range.to}
            min={range.from}
            max={localDate()}
            onChange={(e) => {
              if (!e.target.value) return;
              setPreset('custom');
              setRange((r) => ({ ...r, to: e.target.value }));
            }}
            className="h-9 w-40"
          />
        </label>
      </div>

      {error && (
        <p role="alert" className="rounded-md bg-red-50 p-4 text-sm text-red-800">
          {error}
        </p>
      )}

      {!report && loading ? (
        <div className="flex justify-center py-24">
          <WaveLoader size="md" label="Building the report…" />
        </div>
      ) : report ? (
        // Refetch keeps the frame: the previous report stays, dimmed
        <div
          className={cn('space-y-6 transition-opacity', loading && 'opacity-60')}
          aria-busy={loading}
        >
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 2xl:grid-cols-8">
            <StatTile label="Assigned" value={report.overview.assigned} />
            <StatTile label="Completed" value={report.overview.completed} tone="good" />
            <StatTile label="Under review now" value={report.overview.underReview} />
            <StatTile label="Overdue now" value={report.overview.overdue} tone="warn" />
            <StatTile label="Returned for correction" value={report.overview.returned} />
            <StatTile label="On-time submissions" value={fmt(report.overview.onTimeRate, '%')} />
            <StatTile label="Average quality" value={fmt(report.overview.avgQuality, ' / 5')} />
            <StatTile
              label="Average review time"
              value={fmt(report.overview.avgReviewHours, ' h')}
            />
          </div>

          <div
            className="flex flex-wrap gap-2 border-b border-slate-200"
            role="tablist"
            aria-label="Report sections"
          >
            {tabs.map((t) => (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={tab === t.key}
                onClick={() => setTab(t.key)}
                className={cn(
                  '-mb-px border-b-2 px-3 py-2 text-sm font-medium',
                  tab === t.key
                    ? 'border-brand-strong text-slate-900'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === 'overview' && <Overview report={report} />}
          {tab === 'students' && (
            <ReportTable
              title="Student performance"
              note="Score: 35% review quality, 25% on-time submission, 20% first-pass (no corrections), 20% completion of tasks due in the range, weighted by priority."
              csvName={`student-performance_${fileRange}.csv`}
              rows={report.students.map((s) => ({
                Student: s.name,
                'Admission ID': s.admissionId,
                Supervisor: s.supervisor ?? '',
                Assigned: s.assigned,
                Completed: s.completed,
                Pending: s.pending,
                Overdue: s.overdue,
                Returned: s.returned,
                'On time %': s.onTimeRate,
                'Avg quality': s.avgQuality,
                'Attendance %': s.attendanceRate,
                Score: s.score,
              }))}
              numeric={[
                'Assigned',
                'Completed',
                'Pending',
                'Overdue',
                'Returned',
                'On time %',
                'Avg quality',
                'Attendance %',
                'Score',
              ]}
              highlight={(row) => (Number(row.Overdue) > 0 ? 'Overdue' : null)}
            />
          )}
          {tab === 'staff' && (
            <ReportTable
              title="Staff performance"
              note="Score: 50% manager acceptance (reviews not returned by the manager), 50% reviews done within the escalation window. Review time runs from submission (or a manager's return) to the staff decision."
              csvName={`staff-performance_${fileRange}.csv`}
              rows={report.staff.map((s) => ({
                Staff: s.name,
                Role: s.role === 'MANAGER' ? 'Manager' : 'Staff',
                'Reports to': s.manager ?? '',
                Students: s.studentsSupervised,
                'Tasks assigned': s.tasksAssigned,
                'Reviews done': s.reviewsCompleted,
                'Avg review (h)': s.avgTurnaroundHours,
                'Mistakes found': s.correctionsIdentified,
                'Returned to student': s.returnsToStudent,
                'Manager rejection %': s.managerRejectionRate,
                'Pending reviews': s.pendingReviews,
                Score: s.score,
              }))}
              numeric={[
                'Students',
                'Tasks assigned',
                'Reviews done',
                'Avg review (h)',
                'Mistakes found',
                'Returned to student',
                'Manager rejection %',
                'Pending reviews',
                'Score',
              ]}
              highlight={(row) => (Number(row['Pending reviews']) > 0 ? 'Pending reviews' : null)}
            />
          )}
          {tab === 'managers' && (
            <ReportTable
              title="Manager performance"
              note="Approval time runs from the staff forwarding the review to the manager's decision."
              csvName={`manager-performance_${fileRange}.csv`}
              rows={report.managers.map((m) => ({
                Manager: m.name,
                Approved: m.approved,
                Returned: m.returned,
                'Avg approval (h)': m.avgApprovalHours,
                'Awaiting decision': m.outstanding,
              }))}
              numeric={['Approved', 'Returned', 'Avg approval (h)', 'Awaiting decision']}
              highlight={(row) =>
                Number(row['Awaiting decision']) > 0 ? 'Awaiting decision' : null
              }
            />
          )}
        </div>
      ) : null}
    </div>
  );
}

function Overview({ report }: { report: WorkReport }) {
  const [showTable, setShowTable] = useState(false);
  const o = report.overview;
  const series = [
    { key: 'assigned', label: 'Assigned', color: VIZ.s1 },
    { key: 'completed', label: 'Completed', color: VIZ.s2 },
  ];
  return (
    <div className="grid gap-6 grid-cols-1">
      <Card>
        <CardHeader className="flex-row items-start justify-between space-y-0">
          <div>
            <CardTitle className="text-base">Tasks per day</CardTitle>
            <CardDescription>Assigned and completed each day</CardDescription>
          </div>
          <div className="flex gap-3">
            {series.map((s) => (
              <LegendKey key={s.key} color={s.color} label={s.label} />
            ))}
          </div>
        </CardHeader>
        <CardContent>
          {o.daily.length < 2 ? (
            <p className="py-10 text-center text-sm text-slate-500">
              Pick a range of two days or more to see the trend.
            </p>
          ) : (
            <DailyTrendChart data={o.daily} series={series} />
          )}
          <button
            type="button"
            onClick={() => setShowTable((v) => !v)}
            className="mt-3 text-xs text-brand-strong hover:underline"
          >
            {showTable ? 'Hide table' : 'Show as table'}
          </button>
          {showTable && (
            <div className="mt-2 max-h-64 overflow-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-slate-500">
                    <th className="py-1">Day</th>
                    <th className="py-1 text-right">Assigned</th>
                    <th className="py-1 text-right">Completed</th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {o.daily.map((d) => (
                    <tr key={d.day} className="border-t border-slate-100">
                      <td className="py-1">{d.day}</td>
                      <td className="py-1 text-right">{d.assigned}</td>
                      <td className="py-1 text-right">{d.completed}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader className="space-y-2">
            <CardTitle className="text-base">By department</CardTitle>
            <div className="flex gap-3">
              <LegendKey color={VIZ.s1} label="Assigned" kind="rect" />
              <LegendKey color={VIZ.s2} label="Completed" kind="rect" />
            </div>
          </CardHeader>
          <CardContent>
            {o.byDepartment.length === 0 ? (
              <p className="text-sm text-slate-500">No tasks in this range.</p>
            ) : (
              <HBarChart
                rows={o.byDepartment.map((d) => ({
                  label: d.department,
                  values: [d.assigned, d.completed],
                }))}
                series={[
                  { key: 'assigned', label: 'Assigned', color: VIZ.s1 },
                  { key: 'completed', label: 'Completed', color: VIZ.s2 },
                ]}
              />
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Open tasks by stage (now)</CardTitle>
          </CardHeader>
          <CardContent>
            {o.byStatus.length === 0 ? (
              <p className="text-sm text-slate-500">No open tasks.</p>
            ) : (
              <HBarChart
                rows={o.byStatus.map((s) => ({ label: STATUS_LABEL[s.status], values: [s.count] }))}
                series={[{ key: 'count', label: 'Open tasks', color: VIZ.s1 }]}
              />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

type Row = Record<string, string | number | null>;

function ReportTable({
  title,
  note,
  rows,
  numeric,
  csvName,
  highlight,
}: {
  title: string;
  note: string;
  rows: Row[];
  numeric: string[];
  csvName: string;
  highlight?: (row: Row) => string | null;
}) {
  const cols = rows[0] ? Object.keys(rows[0]) : [];
  const [sortBy, setSortBy] = useState<string | null>('Score');
  const [desc, setDesc] = useState(true);
  const sorted = [...rows].sort((a, b) => {
    if (!sortBy) return 0;
    const av = a[sortBy];
    const bv = b[sortBy];
    if (av === bv) return 0;
    if (av === null || av === '') return 1;
    if (bv === null || bv === '') return -1;
    const r =
      typeof av === 'number' && typeof bv === 'number'
        ? av - bv
        : String(av).localeCompare(String(bv));
    return desc ? -r : r;
  });

  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
        <div>
          <CardTitle className="text-base">{title}</CardTitle>
          <CardDescription className="mt-1 flex gap-1.5">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" /> {note}
          </CardDescription>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="shrink-0 gap-1.5"
          disabled={rows.length === 0}
          onClick={() => exportToCSV(rows, csvName)}
        >
          <Download className="h-4 w-4" /> CSV
        </Button>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">Nothing to show for this range.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs uppercase tracking-wide text-slate-500">
                  {cols.map((c) => (
                    <th
                      key={c}
                      className={cn(
                        'whitespace-nowrap px-2 py-2',
                        numeric.includes(c) && 'text-right'
                      )}
                    >
                      <button
                        type="button"
                        className="uppercase hover:text-slate-900"
                        onClick={() => {
                          if (sortBy === c) setDesc(!desc);
                          else {
                            setSortBy(c);
                            setDesc(numeric.includes(c));
                          }
                        }}
                        aria-sort={sortBy === c ? (desc ? 'descending' : 'ascending') : undefined}
                      >
                        {c}
                        {sortBy === c ? (desc ? ' ↓' : ' ↑') : ''}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sorted.map((row, i) => {
                  const warn = highlight?.(row);
                  return (
                    <tr key={i} className="border-b last:border-0">
                      {cols.map((c, ci) => (
                        <td
                          key={c}
                          className={cn(
                            'whitespace-nowrap px-2 py-2',
                            numeric.includes(c) && 'text-right tabular-nums',
                            ci === 0 && 'font-medium text-slate-900',
                            warn === c && 'font-semibold text-amber-700',
                            c === 'Score' && 'font-semibold'
                          )}
                        >
                          {row[c] === null || row[c] === '' ? '—' : row[c]}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
