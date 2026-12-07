'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ArrowDown, ArrowUp, BellRing, Download, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { InlineWave, WaveLoader } from '@/components/ui/wave-loader';
import { useToast } from '@/hooks/use-toast';
import { getStoredUser } from '@/lib/auth';
import { getApiErrorMessage } from '@/lib/lab-validation';
import { useInstituteToday } from '@/lib/institute-time';
import {
  band,
  downloadCsv,
  insightsApi,
  presetRange,
  RISK_BELOW,
  staffCsv,
  studentsCsv,
  type MarkStatus,
  type RecentMark,
  type StaffRow,
  type StudentList,
  type StudentRow,
} from '@/lib/attendance-insights';
import { cn } from '@/lib/utils';
import {
  AttendanceHistoryDialog,
  BAND_TEXT,
} from '@/components/features/attendance/attendance-history-dialog';

type Preset = 'week' | 'month' | '30' | '90' | 'custom';
type SortKey = 'name' | 'present' | 'late' | 'absent' | 'percent';

const PRESETS: Array<[Preset, string]> = [
  ['week', 'This week'],
  ['month', 'This month'],
  ['30', 'Last 30 days'],
  ['90', 'Last 90 days'],
  ['custom', 'Custom dates'],
];
const DOT: Record<MarkStatus, string> = {
  PRESENT: 'bg-emerald-500',
  LATE: 'bg-amber-400',
  ABSENT: 'bg-red-500',
};
const BAND_BG = {
  risk: 'bg-red-50 ring-red-200',
  watch: 'bg-amber-50 ring-amber-200',
  ok: 'bg-emerald-50 ring-emerald-200',
  none: 'bg-slate-50 ring-slate-200',
} as const;

const control =
  'h-10 rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand';

function RecentDots({ marks }: { marks: RecentMark[] }) {
  if (marks.length === 0) return <span className="text-xs text-slate-400">No marks</span>;
  return (
    <span
      className="inline-flex items-center gap-1"
      aria-label={`Last ${marks.length} marks, newest first: ${marks.map((m) => m.status.toLowerCase()).join(', ')}`}
    >
      {marks.map((m, i) => (
        <span
          key={`${m.date}-${i}`}
          title={`${m.date}: ${m.status}`}
          className={cn('h-2.5 w-2.5 rounded-full', DOT[m.status])}
        />
      ))}
    </span>
  );
}

function Percent({ value }: { value: number | null }) {
  const b = band(value);
  return (
    <span
      className={cn(
        'inline-flex min-w-[3.5rem] justify-center rounded-full px-2 py-0.5 text-xs font-bold ring-1 ring-inset',
        BAND_BG[b],
        BAND_TEXT[b]
      )}
    >
      {value === null ? '—' : `${value}%`}
    </span>
  );
}

function SortHeader({
  label,
  k,
  sort,
  onSort,
  className,
}: {
  label: string;
  k: SortKey;
  sort: { key: SortKey; dir: 'asc' | 'desc' };
  onSort: (k: SortKey) => void;
  className?: string;
}) {
  const active = sort.key === k;
  return (
    <th
      scope="col"
      className={cn('px-3 py-2 font-semibold', className)}
      aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
    >
      <button
        type="button"
        onClick={() => onSort(k)}
        className="inline-flex items-center gap-1 uppercase tracking-wide hover:text-slate-900"
      >
        {label}
        {active &&
          (sort.dir === 'asc' ? (
            <ArrowUp className="h-3 w-3" />
          ) : (
            <ArrowDown className="h-3 w-3" />
          ))}
      </button>
    </th>
  );
}

function sortRows<
  T extends { name: string; present: number; late: number; absent: number; percent: number | null },
>(rows: T[], sort: { key: SortKey; dir: 'asc' | 'desc' }): T[] {
  const dir = sort.dir === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    if (sort.key === 'name') return a.name.localeCompare(b.name) * dir;
    // Rows without marks always go last
    const av = a[sort.key];
    const bv = b[sort.key];
    if (av === null && bv === null) return a.name.localeCompare(b.name);
    if (av === null) return 1;
    if (bv === null) return -1;
    return ((av as number) - (bv as number)) * dir || a.name.localeCompare(b.name);
  });
}

/**
 * Attendance over a date range, searchable. Students: everyone for administrators and staff with
 * View reports / Manage students; otherwise the students a staff member teaches or supervises.
 * Staff tab: administrators only.
 */
export default function StudentAttendancePage() {
  const today = useInstituteToday();
  const { toast } = useToast();
  const [isAdmin, setIsAdmin] = useState(false);
  useEffect(() => {
    const role = getStoredUser()?.role;
    setIsAdmin(role === 'ADMINISTRATOR' || role === 'SUPER_ADMIN');
  }, []);

  const [tab, setTab] = useState<'students' | 'staff'>('students');
  const [preset, setPreset] = useState<Preset>('30');
  const [custom, setCustom] = useState({ from: '', to: '' });
  const [searchText, setSearchText] = useState('');
  const [search, setSearch] = useState('');
  const [classId, setClassId] = useState('');
  const [status, setStatus] = useState<'' | MarkStatus>('');
  const [below, setBelow] = useState('');
  const [streakOnly, setStreakOnly] = useState(false);
  const [sort, setSort] = useState<{ key: SortKey; dir: 'asc' | 'desc' }>({
    key: 'percent',
    dir: 'asc',
  });

  const [students, setStudents] = useState<StudentList | null>(null);
  const [staff, setStaff] = useState<{ from: string; to: string; rows: StaffRow[] } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmNotify, setConfirmNotify] = useState(false);
  const [notifying, setNotifying] = useState(false);
  const [open, setOpen] = useState<{ kind: 'student' | 'staff'; id: string } | null>(null);

  // Search waits for a pause in typing
  useEffect(() => {
    const t = setTimeout(() => setSearch(searchText.trim()), 300);
    return () => clearTimeout(t);
  }, [searchText]);

  const range = useMemo(() => {
    if (!today) return null;
    if (preset !== 'custom') return presetRange(preset, today);
    if (!custom.from || !custom.to || custom.from > custom.to) return null;
    return { from: custom.from, to: custom.to };
  }, [preset, custom, today]);

  const load = useCallback(async () => {
    if (!range) return;
    setLoading(true);
    setError(null);
    try {
      if (tab === 'students') {
        setStudents(await insightsApi.students({ ...range, search, classId }));
        setSelected(new Set());
      } else {
        setStaff(await insightsApi.staff({ ...range, search }));
      }
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [tab, range, search, classId]);

  useEffect(() => {
    load();
  }, [load]);

  const onSort = (key: SortKey) =>
    setSort((s) =>
      s.key === key
        ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' }
        : { key, dir: key === 'name' ? 'asc' : key === 'percent' ? 'asc' : 'desc' }
    );

  const studentRows = useMemo(() => {
    let rows = students?.rows ?? [];
    if (status)
      rows = rows.filter((r) => r[status.toLowerCase() as 'present' | 'late' | 'absent'] > 0);
    if (below) rows = rows.filter((r) => r.percent !== null && r.percent < Number(below));
    if (streakOnly) rows = rows.filter((r) => r.absentStreak);
    return sortRows(rows, sort);
  }, [students, status, below, streakOnly, sort]);

  const staffRows = useMemo(() => {
    let rows = staff?.rows ?? [];
    if (status)
      rows = rows.filter((r) => r[status.toLowerCase() as 'present' | 'late' | 'absent'] > 0);
    if (below) rows = rows.filter((r) => r.percent !== null && r.percent < Number(below));
    return sortRows(rows, sort);
  }, [staff, status, below, sort]);

  const summary = useMemo(() => {
    const rows = students?.rows ?? [];
    const withMarks = rows.filter((r) => r.percent !== null);
    const attended = withMarks.reduce((a, r) => a + r.present + r.late, 0);
    const marked = withMarks.reduce((a, r) => a + r.marked, 0);
    return {
      total: rows.length,
      average: marked ? Math.round((attended / marked) * 1000) / 10 : null,
      atRisk: withMarks.filter((r) => r.percent! < RISK_BELOW).length,
      streak: rows.filter((r) => r.absentStreak).length,
    };
  }, [students]);

  const canNotify = tab === 'students' && !!students?.canNotify;
  const visibleIds = studentRows.filter((r) => r.percent !== null).map((r) => r.studentId);
  const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((id) => selected.has(id));
  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const notify = async () => {
    if (!range) return;
    setNotifying(true);
    try {
      const r = await insightsApi.notify([...selected], range);
      setConfirmNotify(false);
      setSelected(new Set());
      toast({
        title: `Alert sent to ${r.sent} student${r.sent === 1 ? '' : 's'}`,
        description: `${r.emailed ? 'In the app and by email.' : 'In the app (emails are turned off in Settings).'}${r.skipped ? ` ${r.skipped} skipped (no marks in these dates).` : ''}`,
      });
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Could not send the alert',
        description: getApiErrorMessage(err),
      });
    } finally {
      setNotifying(false);
    }
  };

  const exportCsv = () => {
    if (!range) return;
    if (tab === 'students' && students)
      downloadCsv(
        `student-attendance-${range.from}-to-${range.to}.csv`,
        studentsCsv(students, studentRows)
      );
    if (tab === 'staff' && staff)
      downloadCsv(`staff-attendance-${range.from}-to-${range.to}.csv`, staffCsv(staff, staffRows));
  };

  const thead = 'bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500';

  return (
    <div className="container mx-auto max-w-7xl space-y-5 px-4 py-6 sm:py-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-bold sm:text-2xl">Attendance records</h1>
          <p className="text-sm text-gray-600">
            Search attendance by {isAdmin ? 'student or staff member' : 'student'} over any dates.
            {students?.scope === 'mine' &&
              tab === 'students' &&
              ' Showing the students you teach or supervise.'}
          </p>
        </div>
        {isAdmin && (
          <div
            role="tablist"
            aria-label="Who to show"
            className="inline-flex rounded-lg border bg-white p-1"
          >
            {(['students', 'staff'] as const).map((t) => (
              <button
                key={t}
                role="tab"
                aria-selected={tab === t}
                onClick={() => {
                  setTab(t);
                  setSearchText('');
                  setStatus('');
                  setBelow('');
                }}
                className={cn(
                  'rounded-md px-4 py-1.5 text-sm font-semibold',
                  tab === t ? 'bg-brand text-white' : 'text-slate-600 hover:text-slate-900'
                )}
              >
                {t === 'students' ? 'Students' : 'Staff'}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-end gap-2 rounded-xl border bg-white p-3">
        <label className="relative min-w-[14rem] flex-1">
          <span className="sr-only">Search</span>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder={
              tab === 'students' ? 'Search name or admission ID' : 'Search name, staff ID or role'
            }
            className={cn(control, 'w-full pl-9')}
          />
        </label>
        {tab === 'students' && (
          <label>
            <span className="sr-only">Class</span>
            <select
              value={classId}
              onChange={(e) => setClassId(e.target.value)}
              className={cn(control, 'max-w-[13rem]')}
            >
              <option value="">All classes</option>
              {(students?.classes ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          <span className="sr-only">Dates</span>
          <select
            value={preset}
            onChange={(e) => setPreset(e.target.value as Preset)}
            className={control}
          >
            {PRESETS.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
        {preset === 'custom' && (
          <>
            <label>
              <span className="sr-only">From</span>
              <input
                type="date"
                value={custom.from}
                max={custom.to || today || undefined}
                onChange={(e) => setCustom((c) => ({ ...c, from: e.target.value }))}
                className={control}
              />
            </label>
            <label>
              <span className="sr-only">To</span>
              <input
                type="date"
                value={custom.to}
                min={custom.from || undefined}
                max={today || undefined}
                onChange={(e) => setCustom((c) => ({ ...c, to: e.target.value }))}
                className={control}
              />
            </label>
          </>
        )}
        <label>
          <span className="sr-only">Status</span>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as '' | MarkStatus)}
            className={control}
          >
            <option value="">Any status</option>
            <option value="PRESENT">Has Present days</option>
            <option value="LATE">Has Late days</option>
            <option value="ABSENT">Has Absent days</option>
          </select>
        </label>
        <label>
          <span className="sr-only">Attendance below</span>
          <select value={below} onChange={(e) => setBelow(e.target.value)} className={control}>
            <option value="">Any attendance</option>
            <option value="75">Below 75%</option>
            <option value="85">Below 85%</option>
            <option value="90">Below 90%</option>
          </select>
        </label>
        {tab === 'students' && (
          <button
            type="button"
            aria-pressed={streakOnly}
            onClick={() => setStreakOnly((v) => !v)}
            className={cn(
              'inline-flex h-10 items-center gap-1.5 rounded-md border px-3 text-sm font-medium',
              streakOnly
                ? 'border-red-300 bg-red-50 text-red-700'
                : 'bg-background text-slate-700 hover:bg-slate-50'
            )}
          >
            <AlertTriangle className="h-4 w-4" aria-hidden="true" /> Absent 3 in a row
          </button>
        )}
        <Button
          variant="outline"
          className="gap-2"
          onClick={exportCsv}
          disabled={loading || (tab === 'students' ? !students : !staff)}
        >
          <Download className="h-4 w-4" /> Export
        </Button>
      </div>

      {preset === 'custom' && !range && (
        <p className="text-sm text-slate-500">Choose a start and end date (start first).</p>
      )}
      {error && (
        <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {tab === 'students' && students && (
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ['Students', summary.total, 'text-slate-900'],
            [
              'Average attendance',
              summary.average === null ? '—' : `${summary.average}%`,
              BAND_TEXT[band(summary.average)],
            ],
            [
              `Below ${RISK_BELOW}%`,
              summary.atRisk,
              summary.atRisk ? 'text-red-700' : 'text-slate-900',
            ],
            [
              'Absent 3 in a row',
              summary.streak,
              summary.streak ? 'text-red-700' : 'text-slate-900',
            ],
          ].map(([label, value, tone]) => (
            <div key={label as string} className="rounded-xl border bg-white p-3">
              <dt className="text-xs font-medium text-slate-500">{label}</dt>
              <dd className={cn('text-2xl font-bold', tone as string)}>{value}</dd>
            </div>
          ))}
        </dl>
      )}

      {canNotify && selected.size > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand/30 bg-brand-soft/40 p-3">
          <p className="text-sm text-slate-800">
            <span className="font-semibold">{selected.size}</span> selected
          </p>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setSelected(new Set())}>
              Clear
            </Button>
            <Button className="gap-2" onClick={() => setConfirmNotify(true)}>
              <BellRing className="h-4 w-4" /> Send low-attendance alert
            </Button>
          </div>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border bg-white">
        {loading && !(tab === 'students' ? students : staff) ? (
          <div className="flex justify-center py-16">
            <WaveLoader size="md" label="Loading attendance…" />
          </div>
        ) : tab === 'students' ? (
          studentRows.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500">
              {students?.rows.length ? 'No students match these filters.' : 'No students found.'}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm">
                <thead className={thead}>
                  <tr>
                    {canNotify && (
                      <th scope="col" className="w-10 px-3 py-2">
                        <input
                          type="checkbox"
                          aria-label="Select all students shown"
                          checked={allVisibleSelected}
                          onChange={() =>
                            setSelected(allVisibleSelected ? new Set() : new Set(visibleIds))
                          }
                          className="h-4 w-4"
                        />
                      </th>
                    )}
                    <SortHeader label="Student" k="name" sort={sort} onSort={onSort} />
                    <th scope="col" className="px-3 py-2 font-semibold">
                      Class
                    </th>
                    <SortHeader
                      label="Present"
                      k="present"
                      sort={sort}
                      onSort={onSort}
                      className="text-right"
                    />
                    <SortHeader
                      label="Late"
                      k="late"
                      sort={sort}
                      onSort={onSort}
                      className="text-right"
                    />
                    <SortHeader
                      label="Absent"
                      k="absent"
                      sort={sort}
                      onSort={onSort}
                      className="text-right"
                    />
                    <SortHeader
                      label="Attendance"
                      k="percent"
                      sort={sort}
                      onSort={onSort}
                      className="text-center"
                    />
                    <th scope="col" className="px-3 py-2 font-semibold">
                      Last 10
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {studentRows.map((r: StudentRow) => (
                    <tr
                      key={r.studentId}
                      className="cursor-pointer hover:bg-slate-50"
                      onClick={() => setOpen({ kind: 'student', id: r.studentId })}
                    >
                      {canNotify && (
                        <td className="px-3 py-2" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            aria-label={`Select ${r.name}`}
                            disabled={r.percent === null}
                            checked={selected.has(r.studentId)}
                            onChange={() => toggle(r.studentId)}
                            className="h-4 w-4"
                          />
                        </td>
                      )}
                      <td className="px-3 py-2">
                        <button
                          type="button"
                          className="text-left"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpen({ kind: 'student', id: r.studentId });
                          }}
                        >
                          <span className="block font-semibold text-slate-900 hover:underline">
                            {r.name}
                          </span>
                          <span className="block text-xs text-slate-500">{r.admissionId}</span>
                        </button>
                      </td>
                      <td
                        className="max-w-[14rem] truncate px-3 py-2 text-slate-600"
                        title={r.classes.join(', ')}
                      >
                        {r.classes.join(', ') || '—'}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">{r.present}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{r.late}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{r.absent}</td>
                      <td className="px-3 py-2 text-center">
                        <Percent value={r.percent} />
                      </td>
                      <td className="px-3 py-2">
                        <span className="flex items-center gap-2">
                          <RecentDots marks={r.recent} />
                          {r.absentStreak && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700 ring-1 ring-inset ring-red-200">
                              <AlertTriangle className="h-3 w-3" aria-hidden="true" /> 3 absent
                            </span>
                          )}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : staffRows.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">
            {staff?.rows.length ? 'No staff match these filters.' : 'No staff found.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead className={thead}>
                <tr>
                  <SortHeader label="Staff" k="name" sort={sort} onSort={onSort} />
                  <th scope="col" className="px-3 py-2 font-semibold">
                    Designation
                  </th>
                  <SortHeader
                    label="Present"
                    k="present"
                    sort={sort}
                    onSort={onSort}
                    className="text-right"
                  />
                  <SortHeader
                    label="Late"
                    k="late"
                    sort={sort}
                    onSort={onSort}
                    className="text-right"
                  />
                  <SortHeader
                    label="Absent"
                    k="absent"
                    sort={sort}
                    onSort={onSort}
                    className="text-right"
                  />
                  <SortHeader
                    label="Attendance"
                    k="percent"
                    sort={sort}
                    onSort={onSort}
                    className="text-center"
                  />
                  <th scope="col" className="px-3 py-2 font-semibold">
                    Avg check-in
                  </th>
                  <th scope="col" className="px-3 py-2 font-semibold">
                    Last 10
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {staffRows.map((r) => (
                  <tr
                    key={r.staffId}
                    className="cursor-pointer hover:bg-slate-50"
                    onClick={() => setOpen({ kind: 'staff', id: r.staffId })}
                  >
                    <td className="px-3 py-2">
                      <button
                        type="button"
                        className="text-left"
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpen({ kind: 'staff', id: r.staffId });
                        }}
                      >
                        <span className="block font-semibold text-slate-900 hover:underline">
                          {r.name}
                        </span>
                        <span className="block text-xs text-slate-500">{r.code}</span>
                      </button>
                    </td>
                    <td className="px-3 py-2 text-slate-600">{r.designation}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{r.present}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{r.late}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{r.absent}</td>
                    <td className="px-3 py-2 text-center">
                      <Percent value={r.percent} />
                    </td>
                    <td className="px-3 py-2 tabular-nums text-slate-700">
                      {r.averageCheckIn ?? '—'}
                    </td>
                    <td className="px-3 py-2">
                      <RecentDots marks={r.recent} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {loading && (tab === 'students' ? students : staff) && (
          <div className="flex items-center justify-center gap-2 border-t p-2 text-xs text-slate-500">
            <InlineWave /> Updating…
          </div>
        )}
      </div>
      {tab === 'students' && students?.truncated && (
        <p className="text-xs text-slate-500">
          Showing the first 500 students. Search or pick a class to narrow the list.
        </p>
      )}
      <p className="text-xs text-slate-500">
        Attendance % counts Present and Late as attended, over the days that were marked. Red is
        below {RISK_BELOW}%, amber below 85%.
      </p>

      {range && open && (
        <AttendanceHistoryDialog
          kind={open.kind}
          id={open.id}
          range={range}
          onClose={() => setOpen(null)}
        />
      )}

      <ConfirmDialog
        open={confirmNotify}
        title="Send a low-attendance alert?"
        description={`${selected.size} student(s) get a notification in the app${students?.canNotify ? ' and an email (if emails are on in Settings)' : ''} with their attendance for these dates.`}
        confirmLabel="Send alert"
        busy={notifying}
        onConfirm={notify}
        onCancel={() => setConfirmNotify(false)}
      />
    </div>
  );
}
