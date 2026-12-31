'use client';

import {
  useEffect,
  useMemo,
  useState,
  type Dispatch,
  type FormEvent,
  type SetStateAction,
} from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Check, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { InlineWave } from '@/components/ui/wave-loader';
import { useToast } from '@/hooks/use-toast';
import { getStoredUser } from '@/lib/auth';
import { getApiErrorMessage } from '@/lib/lab-validation';
import {
  FILE_ACCEPT,
  MAX_FILE_MB,
  PRIORITY_LABEL,
  departmentsApi,
  supervisionApi,
  workTasksApi,
  type AssignableStaff,
  type Department,
  type SupervisedStudent,
  type Supervisor,
  type TaskPriority,
} from '@/lib/work-tracker';

type AssigneeKind = 'STUDENT' | 'STAFF';
interface AssigneeOption {
  key: string; // "STUDENT:<id>" | "STAFF:<id>"
  kind: AssigneeKind;
  id: string;
  code: string;
  name: string | null;
  secondaryLabel: string;
  supervisorId?: string | null;
  supervisorName?: string | null;
}

const SUPERVISOR_DEFAULT = '__supervisor__';

/** A date input value N days from today (local time) */
function inDays(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Most assignees one assignment may go to (one task each) */
const MAX_ASSIGNEES = 50;
/** Tasks created at the same time */
const PARALLEL = 3;

/**
 * Assign a task to one or more students or staff members (managers and administrators only).
 * Each recipient gets their own copy of the task, reviewed and tracked on its own.
 */
export default function NewTaskPage() {
  const router = useRouter();
  const { toast } = useToast();
  // Read after mount so the server render and the first client render match
  const [role, setRole] = useState<string | undefined>();
  useEffect(() => setRole(getStoredUser()?.role), []);
  const canAssignStaff =
    role === 'MANAGER' || role === 'ADMINISTRATOR' || role === 'SUPER_ADMIN';
  const canAssign = role === 'STAFF' || canAssignStaff;
  const canPickReviewer = canAssignStaff;

  const [departments, setDepartments] = useState<Department[]>([]);
  const [students, setStudents] = useState<SupervisedStudent[]>([]);
  const [staffList, setStaffList] = useState<AssignableStaff[]>([]);
  const [supervisors, setSupervisors] = useState<Supervisor[]>([]);
  const [assigneeSearch, setAssigneeSearch] = useState('');
  const [assigneeFilter, setAssigneeFilter] = useState<'ALL' | 'STUDENT' | 'STAFF'>('ALL');

  const [title, setTitle] = useState('');
  const [instructions, setInstructions] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  // Picked assignees (students and/or staff), in the order picked (kept while the search changes)
  const [picked, setPicked] = useState<AssigneeOption[]>([]);
  const [priority, setPriority] = useState<TaskPriority>('MEDIUM');
  const [dueDate, setDueDate] = useState(inDays(3));
  const [dueTime, setDueTime] = useState('18:00');
  const [reviewerId, setReviewerId] = useState(SUPERVISOR_DEFAULT);
  const [saving, setSaving] = useState(false);
  const [refFiles, setRefFiles] = useState<File[]>([]);
  const [workingFiles, setWorkingFiles] = useState<File[]>([]);
  const [uploadNote, setUploadNote] = useState<string | null>(null);

  // Next.js 16 Activity cache can preserve component state across navigations away and back;
  // always clear transient submitting state when entering or leaving the page.
  useEffect(() => {
    setSaving(false);
    setUploadNote(null);
    return () => {
      setSaving(false);
      setUploadNote(null);
    };
  }, []);

  const addFiles = (list: FileList | null, setter: Dispatch<SetStateAction<File[]>>) => {
    if (!list) return;
    const ok: File[] = [];
    const rejected: string[] = [];
    for (const f of Array.from(list)) {
      const ext = f.name.slice(f.name.lastIndexOf('.')).toLowerCase();
      if (
        !FILE_ACCEPT.split(',').includes(ext) ||
        f.size > MAX_FILE_MB * 1024 * 1024 ||
        f.size === 0
      ) {
        rejected.push(f.name);
      } else ok.push(f);
    }
    setter((prev) => [...prev, ...ok].slice(0, 10));
    setError(rejected.length ? `Skipped (type or size not allowed): ${rejected.join(', ')}` : null);
  };
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!canAssign) return;
    departmentsApi
      .list()
      .then(setDepartments)
      .catch((e) => setError(getApiErrorMessage(e)));
    if (canPickReviewer) {
      supervisionApi
        .supervisors()
        .then(setSupervisors)
        .catch(() => setSupervisors([]));
    }
  }, [canAssign, canPickReviewer]);

  useEffect(() => {
    if (!canAssign) return;
    const q = assigneeSearch.trim() || undefined;
    const t = setTimeout(() => {
      Promise.all([
        supervisionApi.assignable(q),
        canAssignStaff
          ? supervisionApi.assignableStaff(q).catch(() => [] as AssignableStaff[])
          : Promise.resolve([] as AssignableStaff[]),
      ])
        .then(([studs, staffs]) => {
          setStudents(studs);
          setStaffList(staffs);
        })
        .catch((e) => setError(getApiErrorMessage(e)));
    }, 250);
    return () => clearTimeout(t);
  }, [assigneeSearch, canAssign, canAssignStaff]);

  const assigneeOptions = useMemo<AssigneeOption[]>(() => {
    const sOpts: AssigneeOption[] = students.map((s) => ({
      key: `STUDENT:${s.id}`,
      kind: 'STUDENT',
      id: s.id,
      code: s.admissionId,
      name: s.name,
      secondaryLabel: s.supervisorName ?? 'No supervisor',
      supervisorId: s.supervisorId,
      supervisorName: s.supervisorName,
    }));
    const stOpts: AssigneeOption[] = staffList.map((st) => ({
      key: `STAFF:${st.id}`,
      kind: 'STAFF',
      id: st.id,
      code: st.staffCode,
      name: st.name,
      secondaryLabel: st.designation || (st.role === 'MANAGER' ? 'Manager' : 'Staff'),
    }));
    if (assigneeFilter === 'STUDENT') return sOpts;
    if (assigneeFilter === 'STAFF') return stOpts;
    return [...sOpts, ...stOpts];
  }, [students, staffList, assigneeFilter]);

  const pickedKeys = useMemo(() => new Set(picked.map((a) => a.key)), [picked]);
  const toggleAssignee = (a: AssigneeOption) =>
    setPicked((prev) =>
      prev.some((p) => p.key === a.key)
        ? prev.filter((p) => p.key !== a.key)
        : prev.length >= MAX_ASSIGNEES
          ? prev
          : [...prev, a]
    );
  const unpickedShown = assigneeOptions.filter((a) => !pickedKeys.has(a.key));
  const pickAllShown = () =>
    setPicked((prev) => [...prev, ...unpickedShown].slice(0, MAX_ASSIGNEES));

  const pickedStudents = picked.filter((p) => p.kind === 'STUDENT');
  const showReviewerPicker = canPickReviewer && (picked.length === 0 || pickedStudents.length > 0);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!title.trim() || !instructions.trim()) return setError('Add a title and instructions.');
    if (!departmentId) return setError('Pick a department.');
    if (picked.length === 0) {
      return setError(
        canAssignStaff ? 'Pick at least one student or staff member.' : 'Pick at least one student.'
      );
    }
    const due = new Date(`${dueDate}T${dueTime || '18:00'}`);
    if (Number.isNaN(due.getTime())) return setError('Enter a valid due date.');
    if (due.getTime() < Date.now()) return setError('The due date is in the past.');
    if (canPickReviewer && reviewerId === SUPERVISOR_DEFAULT && pickedStudents.length > 0) {
      const noSupervisor = pickedStudents.filter((s) => !s.supervisorId);
      if (noSupervisor.length > 0) {
        return setError(
          `No supervisor: ${noSupervisor.map((s) => s.name ?? s.code).join(', ')}. Pick a reviewer, or remove them.`
        );
      }
    }

    setSaving(true);
    const baseBody = {
      title: title.trim(),
      instructions: instructions.trim(),
      departmentId,
      priority,
      dueAt: due.toISOString(),
    };
    const uploads: Array<{ kind: 'REFERENCE' | 'WORKING'; file: File }> = [
      ...refFiles.map((file) => ({ kind: 'REFERENCE' as const, file })),
      ...workingFiles.map((file) => ({ kind: 'WORKING' as const, file })),
    ];
    setUploadNote(
      picked.length > 1
        ? `Assigning to ${picked.length} recipients…`
        : uploads.length > 0
          ? 'Creating task and uploading files…'
          : 'Assigning task…'
    );
    const created: { id: string; assignee: AssigneeOption }[] = [];
    const notAssigned: { assignee: AssigneeOption; reason: string }[] = [];
    const notUploaded: string[] = [];

    if (picked.length === 1) {
      const assignee = picked[0];
      try {
        const task = await workTasksApi.create({
          ...baseBody,
          ...(assignee.kind === 'STUDENT'
            ? {
                studentId: assignee.id,
                ...(canPickReviewer &&
                  reviewerId !== SUPERVISOR_DEFAULT && { reviewerStaffId: reviewerId }),
              }
            : { assigneeStaffId: assignee.id }),
        });
        created.push({ id: task.id, assignee });
      } catch (err) {
        notAssigned.push({ assignee, reason: getApiErrorMessage(err, 'not assigned') });
      }
    } else {
      try {
        const res = await workTasksApi.createBulk({
          ...baseBody,
          studentIds: picked.filter((p) => p.kind === 'STUDENT').map((p) => p.id),
          staffIds: picked.filter((p) => p.kind === 'STAFF').map((p) => p.id),
          ...(canPickReviewer &&
            reviewerId !== SUPERVISOR_DEFAULT && { reviewerStaffId: reviewerId }),
        });
        const byKey = new Map(picked.map((p) => [p.key, p]));
        for (const c of res.created) {
          const assignee = byKey.get(`${c.kind}:${c.assigneeId}`);
          if (assignee) created.push({ id: c.id, assignee });
        }
        for (const f of res.failed) {
          const assignee = byKey.get(`${f.kind}:${f.id}`);
          if (assignee) notAssigned.push({ assignee, reason: f.reason });
        }
      } catch (err) {
        const reason = getApiErrorMessage(err, 'not assigned');
        for (const assignee of picked) notAssigned.push({ assignee, reason });
      }
    }

    if (uploads.length > 0 && created.length > 0) {
      setUploadNote('Uploading task files…');
      let done = 0;
      const queue = [...created];
      await Promise.all(
        Array.from({ length: Math.min(PARALLEL, queue.length) }, async () => {
          for (let next = queue.shift(); next; next = queue.shift()) {
            for (const item of uploads) {
              try {
                await workTasksApi.uploadFile(next.id, item.kind, item.file);
              } catch {
                notUploaded.push(`${item.file.name} (${next.assignee.name ?? next.assignee.code})`);
              }
            }
            done += 1;
            if (created.length > 1) setUploadNote(`Uploading files (${done} of ${created.length})…`);
          }
        })
      );
    }
    setUploadNote(null);

    if (created.length === 0) {
      setError(
        notAssigned.length === 1
          ? notAssigned[0].reason
          : `No task was assigned: ${notAssigned.map((n) => `${n.assignee.name ?? n.assignee.code} (${n.reason})`).join('; ')}`
      );
      setSaving(false);
      return;
    }
    toast({
      title: created.length === 1 ? 'Task assigned' : `Task assigned to ${created.length} people`,
      description: notUploaded.length
        ? `Not uploaded: ${notUploaded.join(', ')}. Add them on the task page.`
        : created.length === 1
          ? `${created[0].assignee.name ?? 'The assignee'} can see it now.`
          : 'Each recipient has their own copy to work on.',
      ...(notUploaded.length && { variant: 'destructive' as const }),
    });
    if (notAssigned.length > 0) {
      // Keep the assignees it failed for, so the task can be assigned to them again
      setPicked(notAssigned.map((n) => n.assignee));
      setError(
        `Not assigned to: ${notAssigned.map((n) => `${n.assignee.name ?? n.assignee.code} (${n.reason})`).join('; ')}. They are still selected; try again.`
      );
      setSaving(false);
      return;
    }
    // Reset form and submitting state before navigating so Next.js 16 Activity cache
    // never leaves the Assign task button disabled when opening this page again.
    setSaving(false);
    setTitle('');
    setInstructions('');
    setPicked([]);
    setRefFiles([]);
    setWorkingFiles([]);
    setError(null);
    router.push(created.length === 1 ? `/staff/tasks/${created[0].id}` : '/staff/tasks');
  };

  if (role && !canAssign) {
    return (
      <div className="container mx-auto max-w-3xl px-4 py-6 sm:py-8">
        <Link
          href="/staff/tasks"
          className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"
        >
          <ArrowLeft className="h-4 w-4" /> Back to tasks
        </Link>
        <Card className="mt-4">
          <CardHeader>
            <CardTitle className="text-lg">Task assignment restricted</CardTitle>
            <CardDescription>
              Only Staff, Managers, Administrators, and Super Administrators can assign work tasks.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto max-w-3xl px-4 py-6 sm:py-8">
      <Link
        href="/staff/tasks"
        className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"
      >
        <ArrowLeft className="h-4 w-4" /> Back to tasks
      </Link>
      <Card className="mt-4">
        <CardHeader>
          <CardTitle role="heading" aria-level={1} className="text-xl font-bold">
            Assign a task
          </CardTitle>
          <CardDescription>
            {canAssignStaff
              ? 'Pick one or more students or staff members: each gets their own copy at once. Student submissions go to their reviewer first; staff submissions go straight to manager or administrator approval.'
              : 'Pick one or more of your supervised students: each gets their own copy at once. When a student submits, it comes back to you for review.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-5" noValidate>
            <div className="space-y-2">
              <Label htmlFor="title">Title</Label>
              <Input
                id="title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Prepare a bank reconciliation statement"
                maxLength={200}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="instructions">Instructions</Label>
              <Textarea
                id="instructions"
                rows={6}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="What to do, which documents to use, and what to submit"
                maxLength={5000}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Department</Label>
                <Select value={departmentId} onValueChange={setDepartmentId}>
                  <SelectTrigger aria-label="Department">
                    <SelectValue placeholder="Pick a department" />
                  </SelectTrigger>
                  <SelectContent>
                    {departments.map((d) => (
                      <SelectItem key={d.id} value={d.id}>
                        {d.name}
                        {!d.managerApprovalRequired && ' (no manager approval)'}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Priority</Label>
                <Select value={priority} onValueChange={(v) => setPriority(v as TaskPriority)}>
                  <SelectTrigger aria-label="Priority">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(PRIORITY_LABEL) as TaskPriority[]).map((p) => (
                      <SelectItem key={p} value={p}>
                        {PRIORITY_LABEL[p]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <Label htmlFor="assignee-search">
                  {canAssignStaff ? 'Assign to (Students & Staff)' : 'Students'}
                </Label>
                <span className="text-xs text-slate-500" aria-live="polite">
                  {picked.length === 0
                    ? 'Pick one or more. Each person gets their own copy.'
                    : `${picked.length} selected`}
                </span>
              </div>
              {canAssignStaff && (
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter assignees">
                  {(
                    [
                      { key: 'ALL', label: `All (${students.length + staffList.length})` },
                      { key: 'STUDENT', label: `Students (${students.length})` },
                      { key: 'STAFF', label: `Staff (${staffList.length})` },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.key}
                      type="button"
                      onClick={() => setAssigneeFilter(f.key)}
                      aria-pressed={assigneeFilter === f.key}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                        assigneeFilter === f.key
                          ? 'bg-brand text-white'
                          : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              )}
              {picked.length > 0 && (
                <ul className="flex flex-wrap gap-1.5" aria-label="Selected assignees">
                  {picked.map((a) => (
                    <li key={a.key}>
                      <button
                        type="button"
                        onClick={() => toggleAssignee(a)}
                        className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2.5 py-1 text-xs font-medium text-slate-800 hover:bg-slate-200"
                        aria-label={`Remove ${a.name ?? a.code}`}
                      >
                        <span className="text-[10px] uppercase tracking-wide text-slate-500">
                          {a.kind === 'STAFF' ? 'Staff' : 'Student'}
                        </span>
                        {a.name ?? a.code}
                        <X className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                  <li>
                    <button
                      type="button"
                      onClick={() => setPicked([])}
                      className="px-1.5 py-1 text-xs text-slate-500 hover:text-slate-800 hover:underline"
                    >
                      Clear all
                    </button>
                  </li>
                </ul>
              )}
              <div className="flex gap-2">
                <Input
                  id="assignee-search"
                  value={assigneeSearch}
                  onChange={(e) => setAssigneeSearch(e.target.value)}
                  placeholder={
                    canAssignStaff
                      ? 'Search by name, admission ID or staff ID'
                      : 'Search by name or admission ID'
                  }
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={pickAllShown}
                  disabled={unpickedShown.length === 0 || picked.length >= MAX_ASSIGNEES}
                  className="shrink-0"
                >
                  Select all{assigneeSearch.trim() ? ' shown' : ''}
                </Button>
              </div>
              <div
                className="max-h-64 overflow-y-auto rounded-md border border-slate-200"
                role="listbox"
                aria-label="Students and staff"
                aria-multiselectable="true"
              >
                {assigneeOptions.length === 0 ? (
                  <p className="p-3 text-sm text-slate-500">
                    {canAssignStaff
                      ? 'No matching students or staff found.'
                      : 'No supervised students found. Ask a manager to assign students to you.'}
                  </p>
                ) : (
                  assigneeOptions.map((a) => {
                    const on = pickedKeys.has(a.key);
                    return (
                      <button
                        type="button"
                        key={a.key}
                        role="option"
                        aria-selected={on}
                        onClick={() => toggleAssignee(a)}
                        className={`flex w-full items-center justify-between gap-2 border-b border-slate-100 px-3 py-2.5 text-left text-sm last:border-0 hover:bg-slate-50 ${
                          on ? 'bg-brand-soft font-semibold' : ''
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <span
                            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                              on ? 'border-brand bg-brand text-white' : 'border-slate-300 bg-white'
                            }`}
                            aria-hidden="true"
                          >
                            {on && <Check className="h-3 w-3" />}
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                              a.kind === 'STAFF'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-sky-50 text-sky-700'
                            }`}
                          >
                            {a.kind === 'STAFF' ? 'Staff' : 'Student'}
                          </span>
                          <span>
                            {a.name} <span className="text-slate-400">({a.code})</span>
                          </span>
                        </span>
                        <span className="text-xs text-slate-500">{a.secondaryLabel}</span>
                      </button>
                    );
                  })
                )}
              </div>
              {picked.length >= MAX_ASSIGNEES && (
                <p className="text-xs text-amber-700">
                  {MAX_ASSIGNEES} recipients at most in one go.
                </p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="due-date">Due date</Label>
                <Input
                  id="due-date"
                  type="date"
                  value={dueDate}
                  min={inDays(0)}
                  onChange={(e) => setDueDate(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="due-time">Due time</Label>
                <Input
                  id="due-time"
                  type="time"
                  value={dueTime}
                  onChange={(e) => setDueTime(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="ref-files">Reference documents (optional)</Label>
              <Input
                id="ref-files"
                type="file"
                multiple
                accept={FILE_ACCEPT}
                onChange={(e) => {
                  addFiles(e.target.files, setRefFiles);
                  e.target.value = '';
                }}
                className="h-auto py-2"
              />
              <p className="text-xs text-slate-500">
                Source documents or guidelines (Excel, PDF, Word, CSV or images), up to {MAX_FILE_MB} MB each (10 files at most).
              </p>
              {refFiles.length > 0 && (
                <ul className="divide-y divide-slate-100 rounded-md border border-slate-200 text-sm">
                  {refFiles.map((f, i) => (
                    <li
                      key={`${f.name}-${i}`}
                      className="flex items-center justify-between gap-2 px-3 py-2"
                    >
                      <span className="truncate">{f.name}</span>
                      <button
                        type="button"
                        className="text-xs text-red-700 hover:underline"
                        onClick={() => setRefFiles(refFiles.filter((_, j) => j !== i))}
                        aria-label={`Remove ${f.name}`}
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="working-files">Working files (optional)</Label>
              <Input
                id="working-files"
                type="file"
                multiple
                accept={FILE_ACCEPT}
                onChange={(e) => {
                  addFiles(e.target.files, setWorkingFiles);
                  e.target.value = '';
                }}
                className="h-auto py-2"
              />
              <p className="text-xs text-slate-500">
                Working sheets, templates or starter files for the student to edit and work on, up to {MAX_FILE_MB} MB each (10 files at most).
              </p>
              {workingFiles.length > 0 && (
                <ul className="divide-y divide-slate-100 rounded-md border border-slate-200 text-sm">
                  {workingFiles.map((f, i) => (
                    <li
                      key={`${f.name}-${i}`}
                      className="flex items-center justify-between gap-2 px-3 py-2"
                    >
                      <span className="truncate">{f.name}</span>
                      <button
                        type="button"
                        className="text-xs text-red-700 hover:underline"
                        onClick={() => setWorkingFiles(workingFiles.filter((_, j) => j !== i))}
                        aria-label={`Remove ${f.name}`}
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {showReviewerPicker && (
              <div className="space-y-2">
                <Label>Reviewer (for student tasks)</Label>
                <Select value={reviewerId} onValueChange={setReviewerId}>
                  <SelectTrigger aria-label="Reviewer">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={SUPERVISOR_DEFAULT}>
                      Each student&apos;s supervisor
                      {pickedStudents.length === 1 && pickedStudents[0].supervisorName
                        ? ` (${pickedStudents[0].supervisorName})`
                        : ''}
                    </SelectItem>
                    {supervisors.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name} · {s.role === 'MANAGER' ? 'Manager' : s.designation}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {uploadNote && (
              <p className="text-sm text-slate-600" aria-live="polite">
                {uploadNote}
              </p>
            )}
            {error && (
              <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-800">
                {error}
              </p>
            )}

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => router.push('/staff/tasks')}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? (
                  <InlineWave label={uploadNote ?? undefined} />
                ) : picked.length > 1 ? (
                  `Assign to ${picked.length} people`
                ) : (
                  'Assign task'
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
