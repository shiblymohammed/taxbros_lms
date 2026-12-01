'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { InlineWave, WaveLoader } from '@/components/ui/wave-loader';
import { useToast } from '@/hooks/use-toast';
import { getStoredUser } from '@/lib/auth';
import { getApiErrorMessage } from '@/lib/lab-validation';
import { cn } from '@/lib/utils';
import {
  formatDateTime,
  supervisionApi,
  type ActivityEntry,
  type SupervisedStudent,
  type Supervisor,
} from '@/lib/work-tracker';

const NONE = '__none__';
const ALL = '__all__';
const UNASSIGNED = '__unassigned__';

/**
 * Who supervises whom. Managers and administrators assign students to supervisors;
 * administrators also set each staff member's manager and student limit.
 */
export default function SupervisionPage() {
  const { toast } = useToast();
  const [isAdmin, setIsAdmin] = useState(false);
  useEffect(() => {
    const r = getStoredUser()?.role;
    setIsAdmin(r === 'ADMINISTRATOR' || r === 'SUPER_ADMIN');
  }, []);

  const [supervisors, setSupervisors] = useState<Supervisor[]>([]);
  const [students, setStudents] = useState<SupervisedStudent[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState(ALL);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [target, setTarget] = useState('');
  const [moveTasks, setMoveTasks] = useState(true);
  const [assigning, setAssigning] = useState(false);
  const [savingStaff, setSavingStaff] = useState<string | null>(null);

  const managers = useMemo(() => supervisors.filter((s) => s.role === 'MANAGER'), [supervisors]);
  const unmanaged = supervisors.filter((s) => s.role === 'STAFF' && !s.managerId);
  const [history, setHistory] = useState<ActivityEntry[]>([]);
  const loadHistory = useCallback(async () => {
    try {
      setHistory(await supervisionApi.history(30));
    } catch {
      setHistory([]);
    }
  }, []);
  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const loadSupervisors = useCallback(async () => {
    try {
      setSupervisors(await supervisionApi.supervisors());
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Could not load staff',
        description: getApiErrorMessage(err),
      });
    }
  }, [toast]);

  const loadStudents = useCallback(async () => {
    try {
      setStudents(
        await supervisionApi.students({
          search: search.trim() || undefined,
          ...(filter === UNASSIGNED && { unassigned: 'true' as const }),
          ...(filter !== ALL && filter !== UNASSIGNED && { supervisorId: filter }),
        })
      );
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Could not load students',
        description: getApiErrorMessage(err),
      });
    } finally {
      setLoading(false);
    }
  }, [toast, search, filter]);

  useEffect(() => {
    loadSupervisors();
  }, [loadSupervisors]);

  useEffect(() => {
    const t = setTimeout(loadStudents, search ? 300 : 0);
    return () => clearTimeout(t);
  }, [loadStudents, search]);

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const allShownSelected = students.length > 0 && students.every((s) => selected.has(s.id));

  const assign = async () => {
    if (!target || selected.size === 0) return;
    setAssigning(true);
    try {
      const res = await supervisionApi.assign({
        studentIds: [...selected],
        supervisorStaffId: target === NONE ? null : target,
        moveOpenTasks: target !== NONE && moveTasks,
      });
      toast({ title: `${res.updated} student(s) updated` });
      setSelected(new Set());
      await Promise.all([loadStudents(), loadSupervisors(), loadHistory()]);
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Not assigned',
        description: getApiErrorMessage(err),
      });
    } finally {
      setAssigning(false);
    }
  };

  const updateStaff = async (
    s: Supervisor,
    body: { managerId?: string | null; maxStudents?: number | null }
  ) => {
    setSavingStaff(s.id);
    try {
      await supervisionApi.updateStaff(s.id, body);
      await loadSupervisors();
      loadHistory();
    } catch (err) {
      toast({ variant: 'destructive', title: 'Not changed', description: getApiErrorMessage(err) });
    } finally {
      setSavingStaff(null);
    }
  };

  return (
    <div className="container mx-auto max-w-7xl space-y-6 px-4 py-6 sm:py-8">
      <Card>
        <CardHeader>
          <CardTitle role="heading" aria-level={1} className="text-xl font-bold sm:text-2xl">
            Supervision
          </CardTitle>
          <CardDescription>
            Each student has one supervisor who reviews their work. Each staff member reports to a
            manager who approves the reviews.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <h2 className="mb-3 text-sm font-semibold text-slate-900">Staff and managers</h2>
          {unmanaged.length > 0 && (
            <p
              role="note"
              className="mb-3 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"
            >
              {unmanaged.length} staff member{unmanaged.length === 1 ? ' has' : 's have'} no
              reporting manager ({unmanaged.map((u) => u.name).join(', ')}). Every manager sees
              their work until one is set
              {isAdmin ? ' below' : ' by an administrator'}.
            </p>
          )}
          {supervisors.length === 0 ? (
            <p className="text-sm text-slate-500">
              No staff yet. Create staff and manager accounts under Users.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs uppercase tracking-wide text-slate-500">
                    <th className="py-2 pr-4">Name</th>
                    <th className="py-2 pr-4">Role</th>
                    <th className="py-2 pr-4">Reports to</th>
                    <th className="py-2 pr-4">Students</th>
                    {isAdmin && <th className="py-2">Own limit</th>}
                  </tr>
                </thead>
                <tbody>
                  {supervisors.map((s) => {
                    const full = s.supervisedCount >= s.limit;
                    return (
                      <tr key={s.id} className="border-b last:border-0">
                        <td className="py-3 pr-4">
                          <p className="font-medium text-slate-900">{s.name}</p>
                          <p className="text-xs text-slate-500">{s.designation}</p>
                        </td>
                        <td className="py-3 pr-4">
                          <span
                            className={cn(
                              'rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset',
                              s.role === 'MANAGER'
                                ? 'bg-violet-50 text-violet-700 ring-violet-600/20'
                                : 'bg-emerald-50 text-emerald-700 ring-emerald-600/20'
                            )}
                          >
                            {s.role === 'MANAGER' ? 'Manager' : 'Staff'}
                          </span>
                        </td>
                        <td className="py-3 pr-4">
                          {isAdmin ? (
                            <Select
                              value={s.managerId ?? NONE}
                              onValueChange={(v) =>
                                updateStaff(s, { managerId: v === NONE ? null : v })
                              }
                              disabled={savingStaff === s.id}
                            >
                              <SelectTrigger
                                className="h-9 w-48"
                                aria-label={`Manager of ${s.name}`}
                              >
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value={NONE}>No manager</SelectItem>
                                {managers
                                  .filter((m) => m.id !== s.id)
                                  .map((m) => (
                                    <SelectItem key={m.id} value={m.id}>
                                      {m.name}
                                    </SelectItem>
                                  ))}
                              </SelectContent>
                            </Select>
                          ) : (
                            (s.managerName ?? '—')
                          )}
                        </td>
                        <td
                          className={cn(
                            'py-3 pr-4 tabular-nums',
                            full && 'font-semibold text-amber-700'
                          )}
                        >
                          {s.supervisedCount} / {s.limit}
                        </td>
                        {isAdmin && (
                          <td className="py-3">
                            <Input
                              type="number"
                              min={1}
                              max={500}
                              defaultValue={s.maxStudents ?? ''}
                              placeholder="Default"
                              className="h-9 w-24"
                              aria-label={`Student limit for ${s.name}`}
                              onBlur={(e) => {
                                const v = e.target.value.trim();
                                const next = v === '' ? null : Number(v);
                                if (next !== s.maxStudents) updateStaff(s, { maxStudents: next });
                              }}
                            />
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Assign students to a supervisor</CardTitle>
          <CardDescription>Pick students, then choose who supervises them.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-2 sm:grid-cols-[1fr_240px]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name or admission ID"
                className="pl-9"
                aria-label="Search students"
              />
            </div>
            <Select value={filter} onValueChange={setFilter}>
              <SelectTrigger aria-label="Show students">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All students</SelectItem>
                <SelectItem value={UNASSIGNED}>No supervisor</SelectItem>
                {supervisors.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    Supervised by {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-3 rounded-lg bg-slate-50 p-3 sm:flex-row sm:items-center">
            <span className="text-sm font-medium text-slate-700">{selected.size} selected</span>
            <Select value={target} onValueChange={setTarget}>
              <SelectTrigger className="sm:w-64" aria-label="New supervisor">
                <SelectValue placeholder="Assign to…" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>Remove supervisor</SelectItem>
                {supervisors.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.name} ({s.supervisedCount}/{s.limit})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <label className="flex items-center gap-2 text-sm text-slate-600">
              <input
                type="checkbox"
                checked={moveTasks}
                onChange={(e) => setMoveTasks(e.target.checked)}
              />
              Move their open tasks too
            </label>
            <Button
              onClick={assign}
              disabled={assigning || !target || selected.size === 0}
              className="sm:ml-auto"
            >
              {assigning ? <InlineWave /> : 'Apply'}
            </Button>
          </div>

          {loading ? (
            <div className="flex justify-center py-10">
              <WaveLoader size="md" label="Loading students…" />
            </div>
          ) : students.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">No students match.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs uppercase tracking-wide text-slate-500">
                    <th className="w-10 py-2">
                      <input
                        type="checkbox"
                        aria-label="Select all shown"
                        checked={allShownSelected}
                        onChange={() =>
                          setSelected(
                            allShownSelected ? new Set() : new Set(students.map((s) => s.id))
                          )
                        }
                      />
                    </th>
                    <th className="py-2 pr-4">Student</th>
                    <th className="py-2 pr-4">Admission ID</th>
                    <th className="py-2">Supervisor</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((s) => (
                    <tr
                      key={s.id}
                      className={cn(
                        'cursor-pointer border-b last:border-0 hover:bg-slate-50',
                        selected.has(s.id) && 'bg-brand-soft/60'
                      )}
                      onClick={() => toggle(s.id)}
                    >
                      <td className="py-2.5">
                        <input
                          type="checkbox"
                          aria-label={`Select ${s.name}`}
                          checked={selected.has(s.id)}
                          onChange={() => toggle(s.id)}
                          onClick={(e) => e.stopPropagation()}
                        />
                      </td>
                      <td className="py-2.5 pr-4 font-medium">{s.name}</td>
                      <td className="py-2.5 pr-4 text-slate-500">{s.admissionId}</td>
                      <td className={cn('py-2.5', !s.supervisorName && 'text-amber-700')}>
                        {s.supervisorName ?? 'None'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent changes</CardTitle>
          <CardDescription>
            Who changed supervisors, reporting lines, limits or departments, and when.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {history.length === 0 ? (
            <p className="text-sm text-slate-500">No changes recorded yet.</p>
          ) : (
            <ol className="space-y-2">
              {history.map((h) => (
                <li
                  key={h.id}
                  className="flex flex-col gap-0.5 border-b border-slate-100 pb-2 text-sm last:border-0 sm:flex-row sm:gap-3"
                >
                  <span className="shrink-0 text-xs text-slate-500 sm:w-36">
                    {formatDateTime(h.createdAt)}
                  </span>
                  <span className="min-w-0 text-slate-800">
                    {h.details} <span className="text-slate-500">· {h.actorName ?? 'Someone'}</span>
                  </span>
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
