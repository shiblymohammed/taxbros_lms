'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CalendarClock, RotateCcw, ShieldCheck, UserRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { WaveLoader, InlineWave } from '@/components/ui/wave-loader';
import { useToast } from '@/hooks/use-toast';
import { getApiErrorMessage } from '@/lib/lab-validation';
import { cn } from '@/lib/utils';
import {
  ACTION_META,
  EVENT_LABEL,
  STATUS_LABEL,
  formatDateTime,
  formatDue,
  workTasksApi,
  type TaskAction,
  type TaskDetail,
} from '@/lib/work-tracker';
import { OverduePill, PriorityText, ProgressBar, StatusPill } from './task-ui';

/** One task: details, the actions the viewer may take now, progress and the full history */
export function TaskDetailScreen({ id, backHref }: { id: string; backHref: string }) {
  const { toast } = useToast();
  const [task, setTask] = useState<TaskDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<TaskAction | null>(null);
  const [note, setNote] = useState('');
  const [noteError, setNoteError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [savingProgress, setSavingProgress] = useState(false);

  const load = useCallback(async () => {
    try {
      const t = await workTasksApi.get(id);
      setTask(t);
      setProgress(t.progressPercent);
      setError(null);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not load the task'));
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const run = async (action: TaskAction, text?: string) => {
    setBusy(true);
    try {
      const t = await workTasksApi.act(id, action, text?.trim() || undefined);
      setTask(t);
      setProgress(t.progressPercent);
      setPending(null);
      toast({ title: `${ACTION_META[action].label}: done`, description: `Status: ${STATUS_LABEL[t.status]}` });
    } catch (err) {
      const message = getApiErrorMessage(err);
      if (pending) setNoteError(message);
      else toast({ variant: 'destructive', title: 'Not done', description: message });
    } finally {
      setBusy(false);
    }
  };

  const onAction = (action: TaskAction) => {
    const meta = ACTION_META[action];
    if (!meta.notePrompt && !meta.noteRequired) return run(action);
    setNote('');
    setNoteError(null);
    setPending(action);
  };

  const confirmNote = () => {
    if (!pending) return;
    if (ACTION_META[pending].noteRequired && !note.trim()) {
      setNoteError('Please add a note.');
      return;
    }
    run(pending, note);
  };

  const saveProgress = async () => {
    setSavingProgress(true);
    try {
      const t = await workTasksApi.progress(id, progress);
      setTask(t);
      toast({ title: 'Progress saved' });
    } catch (err) {
      toast({ variant: 'destructive', title: 'Not saved', description: getApiErrorMessage(err) });
    } finally {
      setSavingProgress(false);
    }
  };

  if (error) {
    return (
      <div className="container mx-auto max-w-4xl px-4 py-6">
        <BackLink href={backHref} />
        <p role="alert" className="mt-4 rounded-md bg-red-50 p-4 text-sm text-red-800">
          {error}
        </p>
      </div>
    );
  }
  if (!task) {
    return (
      <div className="flex justify-center py-24">
        <WaveLoader size="md" label="Loading task…" />
      </div>
    );
  }

  const primary = task.availableActions.filter((a) => ACTION_META[a].tone === 'primary');
  const others = task.availableActions.filter((a) => ACTION_META[a].tone !== 'primary');
  const latestReturn = [...task.events]
    .reverse()
    .find((e) => ['RETURN_TO_STUDENT', 'REQUEST_STUDENT_CORRECTION', 'RETURN_TO_STAFF'].includes(e.action) && e.note);
  const showReturnNote =
    latestReturn &&
    ((task.status === 'STUDENT_CORRECTION' && latestReturn.action !== 'RETURN_TO_STAFF') ||
      (task.status === 'STAFF_CORRECTION' && latestReturn.action === 'RETURN_TO_STAFF'));

  return (
    <div className="container mx-auto max-w-4xl px-4 py-6 sm:py-8">
      <BackLink href={backHref} />

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <StatusPill status={task.status} />
        {task.isOverdue && <OverduePill />}
        <PriorityText priority={task.priority} />
        <span className="text-xs text-slate-500">{task.department.name}</span>
      </div>
      <h1 className="mt-2 text-xl font-bold text-slate-900 sm:text-2xl">{task.title}</h1>

      {showReturnNote && latestReturn && (
        <div role="note" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="flex items-center gap-2 font-semibold">
            <RotateCcw className="h-4 w-4" aria-hidden="true" /> Correction required
            <span className="font-normal text-amber-700">· {latestReturn.actorName}</span>
          </p>
          <p className="mt-1 whitespace-pre-wrap">{latestReturn.note}</p>
        </div>
      )}

      {task.availableActions.length > 0 && (
        <div className="mt-5 flex flex-wrap gap-2">
          {primary.map((a) => (
            <Button key={a} onClick={() => onAction(a)} disabled={busy}>
              {ACTION_META[a].label}
            </Button>
          ))}
          {others.map((a) => (
            <Button
              key={a}
              variant="outline"
              onClick={() => onAction(a)}
              disabled={busy}
              className={cn(ACTION_META[a].tone === 'danger' && 'text-red-700 hover:text-red-800')}
            >
              {ACTION_META[a].label}
            </Button>
          ))}
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Instructions</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{task.instructions}</p>
              <p className="mt-4 rounded-md bg-slate-50 p-3 text-xs text-slate-500">
                File uploads (Excel, PDF and corrected files) arrive in the next phase. For now, use the
                notes on each step to describe what was submitted or corrected.
              </p>
            </CardContent>
          </Card>

          {task.canUpdateProgress && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">My progress</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={progress}
                    onChange={(e) => setProgress(Number(e.target.value))}
                    className="flex-1 accent-[hsl(var(--primary))]"
                    aria-label="Progress percent"
                  />
                  <span className="w-12 text-right text-sm font-semibold tabular-nums">{progress}%</span>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={saveProgress}
                  disabled={savingProgress || progress === task.progressPercent}
                >
                  {savingProgress ? <InlineWave /> : 'Save progress'}
                </Button>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">History</CardTitle>
            </CardHeader>
            <CardContent>
              <ol className="relative space-y-5 border-l border-slate-200 pl-5">
                {task.events.map((e) => (
                  <li key={e.id} className="relative">
                    <span className="absolute -left-[26px] top-1 h-2.5 w-2.5 rounded-full bg-brand ring-4 ring-white" />
                    <p className="text-sm font-medium text-slate-900">
                      {EVENT_LABEL[e.action] ?? e.action}
                      {e.toStatus && e.action !== 'CREATED' && (
                        <span className="font-normal text-slate-500"> → {STATUS_LABEL[e.toStatus]}</span>
                      )}
                    </p>
                    <p className="text-xs text-slate-500">
                      {e.actorName ?? 'Someone'} · {formatDateTime(e.createdAt)}
                    </p>
                    {e.note && (
                      <p className="mt-1.5 whitespace-pre-wrap rounded-md bg-slate-50 p-2.5 text-sm text-slate-700">
                        {e.note}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </div>

        <Card className="h-fit">
          <CardContent className="space-y-4 pt-6 text-sm">
            <Fact icon={CalendarClock} label="Due">
              {formatDue(task.dueAt)}
            </Fact>
            <Fact icon={UserRound} label="Student">
              {task.student.name} <span className="text-slate-400">({task.student.admissionId})</span>
            </Fact>
            <Fact icon={UserRound} label="Reviewer">
              {task.reviewer.name}
            </Fact>
            <Fact icon={ShieldCheck} label="Manager approval">
              {task.requiresManagerApproval ? task.manager?.name ?? 'Any manager' : 'Not required'}
            </Fact>
            <Fact icon={UserRound} label="Assigned by">
              {task.assignedBy.name}
            </Fact>
            <div>
              <p className="text-xs text-slate-500">Progress</p>
              <div className="mt-1 flex items-center gap-2">
                <ProgressBar value={task.progressPercent} />
                <span className="text-xs tabular-nums">{task.progressPercent}%</span>
              </div>
            </div>
            <p className="text-xs text-slate-500">
              Corrections: <span className="font-semibold text-slate-700">{task.correctionCount}</span>
            </p>
          </CardContent>
        </Card>
      </div>

      <Dialog open={!!pending} onOpenChange={(o) => !o && !busy && setPending(null)}>
        <DialogContent>
          {pending && (
            <>
              <DialogHeader>
                <DialogTitle>{ACTION_META[pending].label}</DialogTitle>
                <DialogDescription>{task.title}</DialogDescription>
              </DialogHeader>
              <div className="space-y-2">
                <Label htmlFor="action-note">
                  {ACTION_META[pending].notePrompt}
                  {ACTION_META[pending].noteRequired && <span className="text-red-600"> *</span>}
                </Label>
                <Textarea
                  id="action-note"
                  rows={5}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  aria-invalid={!!noteError}
                />
                {noteError && (
                  <p role="alert" className="text-sm text-red-700">
                    {noteError}
                  </p>
                )}
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setPending(null)} disabled={busy}>
                  Back
                </Button>
                <Button
                  onClick={confirmNote}
                  disabled={busy}
                  variant={ACTION_META[pending].tone === 'danger' ? 'destructive' : 'default'}
                >
                  {busy ? <InlineWave /> : ACTION_META[pending].label}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function BackLink({ href }: { href: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
      <ArrowLeft className="h-4 w-4" /> Back to tasks
    </Link>
  );
}

function Fact({
  icon: Icon,
  label,
  children,
}: {
  icon: typeof UserRound;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex gap-3">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-xs text-slate-500">{label}</p>
        <p className="font-medium text-slate-800">{children}</p>
      </div>
    </div>
  );
}
