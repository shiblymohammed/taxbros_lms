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
import { ArrowLeft } from 'lucide-react';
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
  type Department,
  type SupervisedStudent,
  type Supervisor,
  type TaskPriority,
} from '@/lib/work-tracker';

const SUPERVISOR_DEFAULT = '__supervisor__';

/** A date input value N days from today (local time) */
function inDays(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Assign a task to a student (staff: their supervised students; managers and admins: anyone) */
export default function NewTaskPage() {
  const router = useRouter();
  const { toast } = useToast();
  // Read after mount so the server render and the first client render match
  const [role, setRole] = useState<string | undefined>();
  useEffect(() => setRole(getStoredUser()?.role), []);
  const canPickReviewer = role === 'MANAGER' || role === 'ADMINISTRATOR' || role === 'SUPER_ADMIN';

  const [departments, setDepartments] = useState<Department[]>([]);
  const [students, setStudents] = useState<SupervisedStudent[]>([]);
  const [supervisors, setSupervisors] = useState<Supervisor[]>([]);
  const [studentSearch, setStudentSearch] = useState('');

  const [title, setTitle] = useState('');
  const [instructions, setInstructions] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [studentId, setStudentId] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('MEDIUM');
  const [dueDate, setDueDate] = useState(inDays(3));
  const [dueTime, setDueTime] = useState('18:00');
  const [reviewerId, setReviewerId] = useState(SUPERVISOR_DEFAULT);
  const [saving, setSaving] = useState(false);
  const [refFiles, setRefFiles] = useState<File[]>([]);
  const [workingFiles, setWorkingFiles] = useState<File[]>([]);
  const [uploadNote, setUploadNote] = useState<string | null>(null);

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
    departmentsApi
      .list()
      .then(setDepartments)
      .catch((e) => setError(getApiErrorMessage(e)));
    if (canPickReviewer)
      supervisionApi
        .supervisors()
        .then(setSupervisors)
        .catch(() => setSupervisors([]));
  }, [canPickReviewer]);

  useEffect(() => {
    const t = setTimeout(() => {
      supervisionApi
        .assignable(studentSearch.trim() || undefined)
        .then(setStudents)
        .catch((e) => setError(getApiErrorMessage(e)));
    }, 250);
    return () => clearTimeout(t);
  }, [studentSearch]);

  const selectedStudent = useMemo(
    () => students.find((s) => s.id === studentId),
    [students, studentId]
  );

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!title.trim() || !instructions.trim()) return setError('Add a title and instructions.');
    if (!departmentId) return setError('Pick a department.');
    if (!studentId) return setError('Pick a student.');
    const due = new Date(`${dueDate}T${dueTime || '18:00'}`);
    if (Number.isNaN(due.getTime())) return setError('Enter a valid due date.');
    if (due.getTime() < Date.now()) return setError('The due date is in the past.');
    if (canPickReviewer && reviewerId === SUPERVISOR_DEFAULT && !selectedStudent?.supervisorId) {
      return setError('This student has no supervisor. Pick a reviewer.');
    }

    setSaving(true);
    try {
      const task = await workTasksApi.create({
        title: title.trim(),
        instructions: instructions.trim(),
        departmentId,
        studentId,
        priority,
        dueAt: due.toISOString(),
        ...(canPickReviewer &&
          reviewerId !== SUPERVISOR_DEFAULT && { reviewerStaffId: reviewerId }),
      });
      // Reference documents and working files go up right after the task exists
      const uploads: Array<{ kind: 'REFERENCE' | 'WORKING'; file: File }> = [
        ...refFiles.map((file) => ({ kind: 'REFERENCE' as const, file })),
        ...workingFiles.map((file) => ({ kind: 'WORKING' as const, file })),
      ];
      const failed: string[] = [];
      for (const [i, item] of uploads.entries()) {
        setUploadNote(`Uploading ${i + 1} of ${uploads.length}: ${item.file.name}`);
        try {
          await workTasksApi.uploadFile(task.id, item.kind, item.file);
        } catch {
          failed.push(item.file.name);
        }
      }
      setUploadNote(null);
      toast({
        title: 'Task assigned',
        description: failed.length
          ? `Not uploaded: ${failed.join(', ')}. Add them on the task page.`
          : `${task.student.name} can see it now.`,
        ...(failed.length && { variant: 'destructive' as const }),
      });
      router.push(`/staff/tasks/${task.id}`);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not assign the task'));
      setSaving(false);
    }
  };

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
            The student sees it at once. When they submit, it comes back to the reviewer, then to
            the manager if the department needs approval.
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
              <Label htmlFor="student-search">Student</Label>
              <Input
                id="student-search"
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                placeholder="Search by name or admission ID"
              />
              <div
                className="max-h-56 overflow-y-auto rounded-md border border-slate-200"
                role="listbox"
                aria-label="Students"
              >
                {students.length === 0 ? (
                  <p className="p-3 text-sm text-slate-500">
                    {role === 'STAFF'
                      ? 'No supervised students found. Ask a manager to assign students to you.'
                      : 'No students found.'}
                  </p>
                ) : (
                  students.map((s) => (
                    <button
                      type="button"
                      key={s.id}
                      role="option"
                      aria-selected={s.id === studentId}
                      onClick={() => setStudentId(s.id)}
                      className={`flex w-full items-center justify-between gap-2 border-b border-slate-100 px-3 py-2.5 text-left text-sm last:border-0 hover:bg-slate-50 ${
                        s.id === studentId ? 'bg-brand-soft font-semibold' : ''
                      }`}
                    >
                      <span>
                        {s.name} <span className="text-slate-400">({s.admissionId})</span>
                      </span>
                      <span className="text-xs text-slate-500">
                        {s.supervisorName ?? 'No supervisor'}
                      </span>
                    </button>
                  ))
                )}
              </div>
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

            {canPickReviewer && (
              <div className="space-y-2">
                <Label>Reviewer</Label>
                <Select value={reviewerId} onValueChange={setReviewerId}>
                  <SelectTrigger aria-label="Reviewer">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={SUPERVISOR_DEFAULT}>
                      Student&apos;s supervisor
                      {selectedStudent?.supervisorName
                        ? ` (${selectedStudent.supervisorName})`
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
                {saving ? <InlineWave label={uploadNote ?? undefined} /> : 'Assign task'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
