'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Download,
  FileSpreadsheet,
  FileText,
  Pause,
  Play,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { InlineWave } from '@/components/ui/wave-loader';
import { useToast } from '@/hooks/use-toast';
import { getApiErrorMessage } from '@/lib/lab-validation';
import { getStoredUser } from '@/lib/auth';
import { cn } from '@/lib/utils';
import {
  ACTION_META,
  FILE_ACCEPT,
  FILE_KIND_LABEL,
  MAX_FILE_MB,
  formatBytes,
  formatDateTime,
  formatMinutes,
  supervisionApi,
  workTasksApi,
  type Supervisor,
  type TaskDetail,
  type TaskFile,
  type TaskFileKind,
} from '@/lib/work-tracker';

const KIND_ORDER: TaskFileKind[] = ['REFERENCE', 'WORKING', 'SUBMISSION', 'CORRECTED'];
const UPLOAD_LABEL: Record<TaskFileKind, string> = {
  REFERENCE: 'Add reference document',
  WORKING: 'Add working file',
  SUBMISSION: 'Upload my work',
  CORRECTED: 'Upload corrected file',
};

function FileIcon({ name }: { name: string }) {
  const Icon = /\.(xlsx?|xlsm|csv|ods)$/i.test(name) ? FileSpreadsheet : FileText;
  return <Icon className="h-5 w-5 shrink-0 text-slate-400" aria-hidden="true" />;
}

/** Reference, submitted and corrected files with every version kept */
export function FilesCard({
  task,
  onChanged,
}: {
  task: TaskDetail;
  onChanged: (t?: TaskDetail) => void;
}) {
  const { toast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploadKind, setUploadKind] = useState<TaskFileKind | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [busyFile, setBusyFile] = useState<string | null>(null);

  const pick = (kind: TaskFileKind) => {
    setUploadKind(kind);
    inputRef.current?.click();
  };

  const onFile = async (file: File | undefined) => {
    if (inputRef.current) inputRef.current.value = '';
    if (!file || !uploadKind) return;
    if (file.size > MAX_FILE_MB * 1024 * 1024) {
      toast({
        variant: 'destructive',
        title: 'File too large',
        description: `Files can be up to ${MAX_FILE_MB} MB.`,
      });
      return;
    }
    setProgress(0);
    try {
      await workTasksApi.uploadFile(task.id, uploadKind, file, setProgress);
      toast({ title: 'File uploaded', description: file.name });
      onChanged();
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Not uploaded',
        description: getApiErrorMessage(err),
      });
    } finally {
      setProgress(null);
    }
  };

  const download = async (f: TaskFile) => {
    setBusyFile(f.id);
    try {
      await workTasksApi.downloadFile(task.id, f);
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Could not download',
        description: getApiErrorMessage(err),
      });
    } finally {
      setBusyFile(null);
    }
  };

  const remove = async (f: TaskFile) => {
    setBusyFile(f.id);
    try {
      await workTasksApi.removeFile(task.id, f.id);
      toast({ title: 'File removed' });
      onChanged();
    } catch (err) {
      toast({ variant: 'destructive', title: 'Not removed', description: getApiErrorMessage(err) });
    } finally {
      setBusyFile(null);
    }
  };

  const groups = KIND_ORDER.map((kind) => ({
    kind,
    files: task.files.filter((f) => f.kind === kind),
  })).filter((g) => g.files.length > 0 || task.uploadableKinds.includes(g.kind));

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Files</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <input
          ref={inputRef}
          type="file"
          accept={FILE_ACCEPT}
          className="hidden"
          onChange={(e) => onFile(e.target.files?.[0])}
          aria-hidden="true"
          tabIndex={-1}
        />
        {groups.length === 0 && <p className="text-sm text-slate-500">No files yet.</p>}
        {groups.map(({ kind, files }) => (
          <section key={kind} aria-label={FILE_KIND_LABEL[kind]}>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                {FILE_KIND_LABEL[kind]}
              </h3>
              {task.uploadableKinds.includes(kind) && (
                <Button
                  size="sm"
                  variant={kind === 'SUBMISSION' || kind === 'CORRECTED' ? 'default' : 'outline'}
                  className="gap-1.5"
                  onClick={() => pick(kind)}
                  disabled={progress !== null}
                >
                  {progress !== null && uploadKind === kind ? (
                    <>
                      <InlineWave /> {progress}%
                    </>
                  ) : (
                    <>
                      <Upload className="h-4 w-4" /> {UPLOAD_LABEL[kind]}
                    </>
                  )}
                </Button>
              )}
            </div>
            {files.length === 0 ? (
              <p className="rounded-md border border-dashed border-slate-300 p-3 text-center text-xs text-slate-500">
                Excel, PDF, Word, CSV or images, up to {MAX_FILE_MB} MB.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 rounded-md border border-slate-200">
                {files.map((f, i) => (
                  <li
                    key={f.id}
                    className={cn(
                      'flex items-center gap-3 p-3',
                      i > 0 && kind !== 'REFERENCE' && kind !== 'WORKING' && 'bg-slate-50/60'
                    )}
                  >
                    <FileIcon name={f.fileName} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {f.fileName}{' '}
                        {/* Reference and working files are separate files; submissions and corrections are versions */}
                        {kind !== 'REFERENCE' && kind !== 'WORKING' && (
                          <span className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                            v{f.version}
                            {i === 0 && files.length > 1 ? ' · latest' : ''}
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-slate-500">
                        {formatBytes(f.size)} · {f.uploadedByName} · {formatDateTime(f.createdAt)}
                      </p>
                    </div>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={`Download ${f.fileName}`}
                      onClick={() => download(f)}
                      disabled={busyFile === f.id}
                    >
                      {busyFile === f.id ? <InlineWave /> : <Download className="h-4 w-4" />}
                    </Button>
                    {f.canDelete && (
                      <Button
                        size="icon"
                        variant="ghost"
                        className="text-red-600 hover:text-red-700"
                        aria-label={`Remove ${f.fileName}`}
                        onClick={() => remove(f)}
                        disabled={busyFile === f.id}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </CardContent>
    </Card>
  );
}

/** Start/stop timer for the signed-in person, with totals */
export function TimerCard({
  task,
  onChanged,
}: {
  task: TaskDetail;
  onChanged: (t: TaskDetail) => void;
}) {
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const running = task.time.runningSince ? new Date(task.time.runningSince).getTime() : null;

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [running]);

  const toggle = async () => {
    setBusy(true);
    try {
      onChanged(
        running ? await workTasksApi.stopTimer(task.id) : await workTasksApi.startTimer(task.id)
      );
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Timer not changed',
        description: getApiErrorMessage(err),
      });
    } finally {
      setBusy(false);
    }
  };

  const elapsed = running ? Math.max(0, Math.floor((now - running) / 1000)) : 0;
  const hh = String(Math.floor(elapsed / 3600)).padStart(2, '0');
  const mm = String(Math.floor((elapsed % 3600) / 60)).padStart(2, '0');
  const ss = String(elapsed % 60).padStart(2, '0');

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Time</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {task.canTrackTime && (
          <div className="flex items-center gap-3">
            <Button
              onClick={toggle}
              disabled={busy}
              variant={running ? 'destructive' : 'outline'}
              className="gap-1.5"
            >
              {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              {running ? 'Stop timer' : 'Start timer'}
            </Button>
            {running && (
              <span className="font-mono text-lg tabular-nums text-slate-900" aria-live="off">
                {hh}:{mm}:{ss}
              </span>
            )}
          </div>
        )}
        <dl className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-md bg-slate-50 p-2">
            <dt className="text-[11px] text-slate-500">Mine</dt>
            <dd className="font-semibold tabular-nums">{formatMinutes(task.time.myMinutes)}</dd>
          </div>
          <div className="rounded-md bg-slate-50 p-2">
            <dt className="text-[11px] text-slate-500">Student</dt>
            <dd className="font-semibold tabular-nums">
              {formatMinutes(task.time.studentMinutes)}
            </dd>
          </div>
          <div className="rounded-md bg-slate-50 p-2">
            <dt className="text-[11px] text-slate-500">Review</dt>
            <dd className="font-semibold tabular-nums">{formatMinutes(task.time.reviewMinutes)}</dd>
          </div>
        </dl>
        {task.canTrackTime && (
          <p className="text-xs text-slate-500">
            The timer stops by itself when you hand the task on.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

export function QualityStars({ score }: { score: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`Quality ${score} of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={cn(
            'h-3.5 w-3.5',
            i <= score ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
          )}
          aria-hidden="true"
        />
      ))}
    </span>
  );
}

/** Every review decision with the mistakes found */
export function ReviewsCard({ task }: { task: TaskDetail }) {
  if (task.reviews.length === 0) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Reviews</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {[...task.reviews].reverse().map((r) => (
          <article key={r.id} className="rounded-lg border border-slate-200 p-3">
            <header className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
              <span className="font-semibold text-slate-900">
                {ACTION_META[r.outcome]?.label ?? r.outcome}
              </span>
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                {r.stage === 'MANAGER' ? 'Manager' : 'Staff'}
              </span>
              {r.qualityScore && <QualityStars score={r.qualityScore} />}
              <span className="text-xs text-slate-500">
                {r.reviewerName} · {formatDateTime(r.createdAt)}
                {r.timeSpentMinutes ? ` · ${formatMinutes(r.timeSpentMinutes)}` : ''}
              </span>
            </header>
            {r.remarks && (
              <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">{r.remarks}</p>
            )}
            {r.mistakes.length > 0 && (
              <ul className="mt-2 space-y-1">
                {r.mistakes.map((m, i) => (
                  <li key={i} className="flex gap-2 text-sm">
                    <span
                      className={cn(
                        'mt-0.5 h-fit shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase',
                        m.severity === 'MAJOR'
                          ? 'bg-red-50 text-red-700'
                          : 'bg-amber-50 text-amber-800'
                      )}
                    >
                      {m.severity === 'MAJOR' ? 'Major' : 'Minor'}
                    </span>
                    <span className="text-slate-700">{m.description}</span>
                  </li>
                ))}
              </ul>
            )}
          </article>
        ))}
      </CardContent>
    </Card>
  );
}

/** Discussion between the student, reviewer and manager */
export function CommentsCard({
  task,
  onChanged,
}: {
  task: TaskDetail;
  onChanged: (t: TaskDetail) => void;
}) {
  const { toast } = useToast();
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const canComment = task.myRoles.length > 0;

  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;
    setBusy(true);
    try {
      onChanged(await workTasksApi.comment(task.id, body.trim()));
      setBody('');
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Comment not sent',
        description: getApiErrorMessage(err),
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Comments</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {task.comments.length === 0 && <p className="text-sm text-slate-500">No comments yet.</p>}
        {task.comments.map((c) => (
          <div
            key={c.id}
            className={cn('rounded-lg p-3 text-sm', c.mine ? 'bg-brand-soft/60' : 'bg-slate-50')}
          >
            <p className="text-xs text-slate-500">
              <span className="font-semibold text-slate-700">{c.authorName}</span> ·{' '}
              {formatDateTime(c.createdAt)}
            </p>
            <p className="mt-1 whitespace-pre-wrap text-slate-800">{c.body}</p>
          </div>
        ))}
        {canComment && (
          <form onSubmit={send} className="space-y-2">
            <Textarea
              rows={2}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Ask a question or add a note"
              maxLength={2000}
              aria-label="New comment"
            />
            <div className="flex justify-end">
              <Button type="submit" size="sm" disabled={busy || !body.trim()}>
                {busy ? <InlineWave /> : 'Post comment'}
              </Button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}

/** Managers and administrators move an open task to another reviewer */
export function ReassignReviewer({
  task,
  onChanged,
}: {
  task: TaskDetail;
  onChanged: (t: TaskDetail) => void;
}) {
  const { toast } = useToast();
  const [allowed, setAllowed] = useState(false);
  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState<Supervisor[]>([]);
  const [choice, setChoice] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const role = getStoredUser()?.role;
    setAllowed(role === 'MANAGER' || role === 'ADMINISTRATOR' || role === 'SUPER_ADMIN');
  }, []);

  const closed = ['APPROVED', 'COMPLETED', 'CANCELLED'].includes(task.status);
  if (!allowed || closed) return null;

  const start = async () => {
    setOpen(true);
    setChoice('');
    try {
      setOptions((await supervisionApi.supervisors()).filter((s) => s.id !== task.reviewer?.id));
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Could not load staff',
        description: getApiErrorMessage(err),
      });
    }
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!choice) return;
    setBusy(true);
    try {
      const t = await workTasksApi.reassign(task.id, choice);
      onChanged(t);
      setOpen(false);
      toast({
        title: 'Reviewer changed',
        description: `${t.reviewer?.name ?? 'Reviewer'} now reviews this task.`,
      });
    } catch (err) {
      toast({ variant: 'destructive', title: 'Not changed', description: getApiErrorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={start}
        className="mt-1 block text-xs font-medium text-brand-strong hover:underline"
      >
        Change reviewer
      </button>
    );
  }
  return (
    <form onSubmit={save} className="mt-2 space-y-2">
      <select
        value={choice}
        onChange={(e) => setChoice(e.target.value)}
        className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
        aria-label="New reviewer"
      >
        <option value="">Pick a reviewer…</option>
        {options.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name} · {s.role === 'MANAGER' ? 'Manager' : s.designation}
          </option>
        ))}
      </select>
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={!choice || busy}>
          {busy ? <InlineWave /> : 'Save'}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
      <p className="text-[11px] text-slate-500">
        The new reviewer is notified. The manager follows their reporting line.
      </p>
    </form>
  );
}
