'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { InlineWave, WaveLoader } from '@/components/ui/wave-loader';
import { useToast } from '@/hooks/use-toast';
import { getApiErrorMessage } from '@/lib/lab-validation';
import { cn } from '@/lib/utils';
import { departmentsApi, type Department } from '@/lib/work-tracker';

/** Work tracker departments and whether their tasks need manager approval */
export default function DepartmentsPage() {
  const { toast } = useToast();
  const [rows, setRows] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [approval, setApproval] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setRows(await departmentsApi.list(true));
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Could not load departments',
        description: getApiErrorMessage(err),
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const patch = async (
    d: Department,
    body: Partial<Pick<Department, 'managerApprovalRequired' | 'isActive'>>
  ) => {
    setBusyId(d.id);
    try {
      const updated = await departmentsApi.update(d.id, body);
      setRows((prev) => prev.map((r) => (r.id === d.id ? { ...r, ...updated } : r)));
    } catch (err) {
      toast({ variant: 'destructive', title: 'Not changed', description: getApiErrorMessage(err) });
    } finally {
      setBusyId(null);
    }
  };

  const create = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!name.trim()) return setFormError('Enter a name.');
    if (!/^[A-Z0-9]{2,10}$/.test(code))
      return setFormError('Code: 2-10 capital letters or digits, e.g. TDS.');
    setSaving(true);
    try {
      await departmentsApi.create({ name: name.trim(), code, managerApprovalRequired: approval });
      setOpen(false);
      setName('');
      setCode('');
      setApproval(true);
      await load();
      toast({ title: 'Department added' });
    } catch (err) {
      setFormError(getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="container mx-auto max-w-5xl px-4 py-6 sm:py-8">
      <Card>
        <CardHeader className="gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle role="heading" aria-level={1} className="text-xl font-bold sm:text-2xl">
              Departments
            </CardTitle>
            <CardDescription>
              Every task belongs to a department. Staff review is always required; choose per
              department whether a manager must also approve.
            </CardDescription>
          </div>
          <Button onClick={() => setOpen(true)} className="gap-2">
            <Plus className="h-4 w-4" /> New department
          </Button>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex justify-center py-12">
              <WaveLoader size="md" label="Loading departments…" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs uppercase tracking-wide text-slate-500">
                    <th className="py-2 pr-4">Department</th>
                    <th className="py-2 pr-4">Code</th>
                    <th className="py-2 pr-4">Tasks</th>
                    <th className="py-2 pr-4">Manager approval</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((d) => (
                    <tr
                      key={d.id}
                      className={cn('border-b last:border-0', !d.isActive && 'text-slate-400')}
                    >
                      <td className="py-3 pr-4 font-medium">{d.name}</td>
                      <td className="py-3 pr-4 font-mono text-xs">{d.code}</td>
                      <td className="py-3 pr-4 tabular-nums">{d.taskCount}</td>
                      <td className="py-3 pr-4">
                        <Toggle
                          checked={d.managerApprovalRequired}
                          disabled={busyId === d.id}
                          label={`Manager approval for ${d.name}`}
                          onChange={(v) => patch(d, { managerApprovalRequired: v })}
                          on="Required"
                          off="Staff review only"
                        />
                      </td>
                      <td className="py-3">
                        <Toggle
                          checked={d.isActive}
                          disabled={busyId === d.id}
                          label={`${d.name} active`}
                          onChange={(v) => patch(d, { isActive: v })}
                          on="Active"
                          off="Inactive"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <form onSubmit={create}>
            <DialogHeader>
              <DialogTitle>New department</DialogTitle>
              <DialogDescription>For example TDS &amp; TCS, or Ratio Analysis.</DialogDescription>
            </DialogHeader>
            <div className="my-4 space-y-4">
              <div className="space-y-2">
                <Label htmlFor="dept-name">Name</Label>
                <Input
                  id="dept-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={80}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="dept-code">Short code</Label>
                <Input
                  id="dept-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                  maxLength={10}
                  placeholder="TDS"
                />
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={approval}
                  onChange={(e) => setApproval(e.target.checked)}
                />
                Tasks need manager approval
              </label>
              {formError && (
                <p role="alert" className="text-sm text-red-700">
                  {formError}
                </p>
              )}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? <InlineWave /> : 'Add department'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Toggle({
  checked,
  disabled,
  label,
  onChange,
  on,
  off,
}: {
  checked: boolean;
  disabled?: boolean;
  label: string;
  onChange: (v: boolean) => void;
  on: string;
  off: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="inline-flex items-center gap-2 disabled:opacity-50"
    >
      <span
        className={cn(
          'relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors',
          checked ? 'bg-brand' : 'bg-slate-300'
        )}
      >
        <span
          className={cn(
            'absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform',
            checked ? 'translate-x-4' : 'translate-x-0.5'
          )}
        />
      </span>
      <span className="text-xs text-slate-600">{checked ? on : off}</span>
    </button>
  );
}
