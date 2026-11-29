'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  GripVertical,
  PlayCircle,
  Plus,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { InlineWave } from '@/components/ui/wave-loader';
import { normaliseOptions, validateQuestion } from '@/components/features/admin/question-editor';
import { useToast } from '@/hooks/use-toast';
import { lessonsApi, type Lesson } from '@/lib/api';
import { quizAdminApi, type AdminQuiz, type QuizOption } from '@/lib/admin-api';
import { getApiErrorMessage } from '@/lib/lab-validation';
import { cn } from '@/lib/utils';

/**
 * Add or edit a lesson, with an optional quiz the student must pass before the next lesson opens.
 *
 * "Does this lesson require a quiz?" maps onto what the course already supports: a quiz attached to
 * the lesson that is PUBLISHED. Turning it on builds (or reopens) that quiz right here; turning it
 * off for a lesson that has one asks whether to keep the quiz as a draft (students no longer need
 * it, nothing is lost) or delete it. No database change is involved.
 */

export interface LessonDialogTarget {
  mode: 'create' | 'edit';
  moduleId: string;
  /** Shown in the title, e.g. "2. Income Tax Basics" */
  moduleLabel: string;
  lesson?: Lesson;
  /** The lesson's existing quiz, if any */
  quiz?: AdminQuiz;
  /** Position for a new lesson */
  displayOrder?: number;
  /** Open with the quiz switched on (from "Add quiz" under a lesson) */
  startWithQuiz?: boolean;
}

interface DraftQuestion {
  key: string;
  /** Saved question id, when editing an existing quiz */
  id?: string;
  text: string;
  options: QuizOption[];
  correct: string;
  marks: string;
}

let seq = 0;
const uid = (p: string) => `${p}-${Date.now().toString(36)}-${(seq++).toString(36)}`;

const blankQuestion = (): DraftQuestion => ({
  key: uid('q'),
  text: '',
  options: [0, 1, 2, 3].map(() => ({ id: uid('opt'), text: '' })),
  correct: '',
  marks: '1',
});

const YOUTUBE_ID = /(?:youtube\.com\/watch\?(?:.*&)?v=|youtu\.be\/)([\w-]{6,})/;
export const youtubeId = (url: string) => url.match(YOUTUBE_ID)?.[1] ?? null;

function splitDuration(seconds?: number | null) {
  if (!seconds) return { min: '', sec: '' };
  return { min: String(Math.floor(seconds / 60)), sec: String(seconds % 60) };
}

export function LessonDialog({
  target,
  onClose,
  onSaved,
}: {
  target: LessonDialogTarget | null;
  onClose: () => void;
  /** After a save: the lesson as stored. The caller refreshes its lists in place. */
  onSaved: (lesson: Lesson) => void;
}) {
  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-h-[92vh] max-w-2xl flex-col gap-0 overflow-hidden p-0">
        {target && (
          <LessonForm
            key={`${target.mode}:${target.lesson?.id ?? target.moduleId}:${target.startWithQuiz ? 'q' : ''}`}
            target={target}
            onClose={onClose}
            onSaved={onSaved}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

type QuizOffChoice = 'draft' | 'delete';

function LessonForm({
  target,
  onClose,
  onSaved,
}: {
  target: LessonDialogTarget;
  onClose: () => void;
  onSaved: (lesson: Lesson) => void;
}) {
  const { toast } = useToast();
  const { lesson, quiz: existingQuiz } = target;
  const editing = target.mode === 'edit' && !!lesson;
  const quizWasRequired = existingQuiz?.status === 'PUBLISHED';

  // Lesson fields
  const [title, setTitle] = useState(lesson?.title ?? '');
  const [videoUrl, setVideoUrl] = useState(lesson?.videoUrl ?? '');
  const initialDuration = splitDuration(lesson?.duration);
  const [minutes, setMinutes] = useState(initialDuration.min);
  const [seconds, setSeconds] = useState(initialDuration.sec);
  const [description, setDescription] = useState(lesson?.description ?? '');

  // Quiz fields
  const [quizRequired, setQuizRequired] = useState(quizWasRequired || !!target.startWithQuiz);
  const [quizOffChoice, setQuizOffChoice] = useState<QuizOffChoice>('draft');
  const [quizTitleInput, setQuizTitle] = useState(existingQuiz?.title ?? '');
  const [passMark, setPassMark] = useState(existingQuiz ? String(existingQuiz.passMark) : '');
  const [timeLimit, setTimeLimit] = useState(
    existingQuiz?.timeLimit ? String(existingQuiz.timeLimit) : ''
  );
  const [questions, setQuestions] = useState<DraftQuestion[]>(() =>
    existingQuiz?.questions.length
      ? [...existingQuiz.questions]
          .sort((a, b) => a.displayOrder - b.displayOrder)
          .map((q) => ({
            key: q.id,
            id: q.id,
            text: q.questionText,
            options: normaliseOptions(q.options),
            correct: q.correctAnswer,
            marks: String(q.marks),
          }))
      : [blankQuestion()]
  );

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [step, setStep] = useState<string | null>(null);
  const quizSectionRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);

  // Suggest a quiz title from the lesson title until the teacher types their own
  const [quizTitleTouched, setQuizTitleTouched] = useState(!!existingQuiz);
  const quizTitle = quizTitleTouched ? quizTitleInput : title.trim() ? `${title.trim()} quiz` : '';

  // Bring the quiz builder into view when it is switched on
  useEffect(() => {
    if (quizRequired && !quizWasRequired) {
      const t = setTimeout(
        () => quizSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
        60
      );
      return () => clearTimeout(t);
    }
  }, [quizRequired, quizWasRequired]);

  const totalMarks = useMemo(
    () =>
      questions.reduce(
        (sum, q) => sum + (Number.isInteger(Number(q.marks)) ? Number(q.marks) : 0),
        0
      ),
    [questions]
  );
  // A sensible default pass mark: 60% of the total, rounded up
  const effectivePassMark =
    passMark.trim() === '' ? Math.max(1, Math.ceil(totalMarks * 0.6)) : Number(passMark);

  const videoId = youtubeId(videoUrl.trim());
  const durationSeconds = (Number(minutes) || 0) * 60 + (Number(seconds) || 0);

  const turningQuizOff = !!existingQuiz && quizWasRequired && !quizRequired;

  const updateQuestion = (key: string, patch: Partial<DraftQuestion>) => {
    setQuestions((prev) => prev.map((q) => (q.key === key ? { ...q, ...patch } : q)));
    // The teacher is fixing it: drop that question's error until the next save
    setErrors((prev) => {
      if (!prev[`q:${key}`]) return prev;
      const { [`q:${key}`]: _cleared, ...rest } = prev;
      return rest;
    });
  };

  function validate(): Record<string, string> {
    const found: Record<string, string> = {};
    if (!title.trim()) found.title = 'Give the lesson a title.';
    if (!videoUrl.trim()) found.videoUrl = 'Paste the lesson’s YouTube link.';
    else if (!videoId)
      found.videoUrl =
        'Use a YouTube link like https://www.youtube.com/watch?v=… or https://youtu.be/…';
    if (minutes && (!Number.isInteger(Number(minutes)) || Number(minutes) < 0))
      found.duration = 'Minutes must be a whole number.';
    if (
      seconds &&
      (!Number.isInteger(Number(seconds)) || Number(seconds) < 0 || Number(seconds) > 59)
    )
      found.duration = 'Seconds must be between 0 and 59.';

    if (quizRequired) {
      if (!quizTitle.trim()) found.quizTitle = 'Give the quiz a title.';
      if (questions.length === 0) found.questions = 'Add at least one question.';
      questions.forEach((q, i) => {
        const problem = validateQuestion(q.text, q.options, q.correct, q.marks);
        if (problem) found[`q:${q.key}`] = `Question ${i + 1}: ${problem}`;
      });
      if (!Number.isInteger(effectivePassMark) || effectivePassMark < 0)
        found.passMark = 'Pass mark must be a whole number.';
      else if (effectivePassMark > totalMarks)
        found.passMark = `Pass mark can’t be more than the total (${totalMarks}).`;
      if (timeLimit && (!Number.isInteger(Number(timeLimit)) || Number(timeLimit) < 1))
        found.timeLimit = 'Whole minutes, at least 1.';
    }
    return found;
  }

  /** Creates the quiz, or brings the existing one up to date, and publishes it. */
  async function saveQuiz(lessonId: string) {
    const settings = {
      title: quizTitle.trim(),
      passMark: effectivePassMark,
      totalMarks,
      ...(timeLimit ? { timeLimit: Number(timeLimit) } : {}),
    };
    const payloadFor = (q: DraftQuestion, index: number) => ({
      questionText: q.text.trim(),
      options: q.options.map((o) => ({ id: o.id, text: o.text.trim() })),
      correctAnswer: q.correct,
      marks: Number(q.marks),
      displayOrder: index,
    });

    let quizId: string;
    if (existingQuiz) {
      quizId = existingQuiz.id;
      setStep('Updating the quiz…');
      // Pass mark must stay within the total at every step: lower it first if needed
      await quizAdminApi.update(quizId, {
        ...settings,
        passMark: Math.min(
          settings.passMark,
          Math.max(existingQuiz.totalMarks, settings.totalMarks)
        ),
        totalMarks: Math.max(existingQuiz.totalMarks, settings.totalMarks),
      });
      const keep = new Set(questions.map((q) => q.id).filter(Boolean));
      for (const old of existingQuiz.questions) {
        if (!keep.has(old.id)) await quizAdminApi.removeQuestion(old.id);
      }
      for (const [i, q] of questions.entries()) {
        if (q.id) await quizAdminApi.updateQuestion(q.id, payloadFor(q, i));
        else await quizAdminApi.addQuestion(quizId, payloadFor(q, i));
      }
      await quizAdminApi.update(quizId, settings);
    } else {
      setStep('Creating the quiz…');
      const created = await quizAdminApi.create({
        ...settings,
        attachmentType: 'LESSON',
        lessonId,
      });
      quizId = created.id;
      for (const [i, q] of questions.entries()) {
        setStep(`Adding question ${i + 1} of ${questions.length}…`);
        await quizAdminApi.addQuestion(quizId, payloadFor(q, i));
      }
    }
    setStep('Publishing the quiz…');
    await quizAdminApi.publish(quizId);
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length) {
      // Take the teacher to the first problem
      requestAnimationFrame(() => {
        document
          .querySelector<HTMLElement>(
            '[data-lesson-form] [aria-invalid="true"], [data-lesson-form] [data-error="true"]'
          )
          ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      return;
    }

    setSaving(true);
    let saved: Lesson | null = editing ? lesson! : null;
    try {
      setStep(editing ? 'Saving the lesson…' : 'Creating the lesson…');
      const payload = {
        title: title.trim(),
        description: description.trim() || undefined,
        videoUrl: videoUrl.trim(),
        duration: durationSeconds || undefined,
      };
      saved = editing
        ? await lessonsApi.updateLesson(lesson!.id, payload)
        : await lessonsApi.createLesson(target.moduleId, {
            ...payload,
            displayOrder: target.displayOrder,
          });

      let quizNote = '';
      if (quizRequired) {
        await saveQuiz(saved.id);
        quizNote = existingQuiz
          ? ' Quiz updated.'
          : ' Quiz added: students must pass it to continue.';
      } else if (turningQuizOff) {
        if (quizOffChoice === 'delete') {
          setStep('Deleting the quiz…');
          await quizAdminApi.remove(existingQuiz!.id);
          quizNote = ' Quiz deleted.';
        } else {
          setStep('Turning the quiz off…');
          await quizAdminApi.update(existingQuiz!.id, { status: 'DRAFT' });
          quizNote = ' Quiz kept as a draft: students no longer need it.';
        }
      }

      toast({
        title: editing ? 'Lesson updated' : 'Lesson added',
        description: `“${saved.title}” is saved.${quizNote}`,
      });
      onSaved(saved);
    } catch (err) {
      const message = getApiErrorMessage(err, 'Something went wrong while saving');
      if (saved && !editing) {
        // The lesson exists; only the quiz part failed. Keep the dialog so it can be fixed.
        toast({
          variant: 'destructive',
          title: 'Lesson saved, quiz not saved',
          description: `${message}. Open the lesson’s Edit to finish its quiz.`,
        });
        onSaved(saved);
      } else {
        toast({
          variant: 'destructive',
          title: editing ? 'Lesson not updated' : 'Lesson not added',
          description: message,
        });
        setErrors({ form: message });
      }
    } finally {
      setSaving(false);
      setStep(null);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col" data-lesson-form>
      <DialogHeader className="border-b px-5 pb-4 pt-5 text-left sm:px-6">
        <DialogTitle>{editing ? 'Edit lesson' : 'Add lesson'}</DialogTitle>
        <DialogDescription>
          {editing
            ? 'Update the lesson and whether students must pass a quiz after it.'
            : `New lesson in ${target.moduleLabel}.`}
        </DialogDescription>
      </DialogHeader>

      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-5 sm:px-6">
        {errors.form && (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> {errors.form}
          </p>
        )}

        {/* Lesson details */}
        <section className="space-y-4" aria-labelledby="lesson-details-heading">
          <h3
            id="lesson-details-heading"
            className="text-sm font-semibold uppercase tracking-wide text-slate-500"
          >
            Lesson
          </h3>
          <Field id="lesson-title" label="Title" required error={errors.title}>
            <Input
              ref={titleRef}
              id="lesson-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. GST registration: who must register"
              aria-invalid={!!errors.title}
              disabled={saving}
              autoFocus
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_9.5rem]">
            <Field id="lesson-video" label="YouTube video link" required error={errors.videoUrl}>
              <Input
                id="lesson-video"
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=…"
                inputMode="url"
                aria-invalid={!!errors.videoUrl}
                disabled={saving}
              />
            </Field>
            <Field id="lesson-minutes" label="Duration" error={errors.duration} hint="Optional">
              <div className="flex items-center gap-1.5">
                <Input
                  id="lesson-minutes"
                  value={minutes}
                  onChange={(e) => setMinutes(e.target.value.replace(/[^\d]/g, ''))}
                  inputMode="numeric"
                  placeholder="min"
                  aria-label="Minutes"
                  aria-invalid={!!errors.duration}
                  disabled={saving}
                />
                <span className="text-slate-400">:</span>
                <Input
                  value={seconds}
                  onChange={(e) => setSeconds(e.target.value.replace(/[^\d]/g, ''))}
                  inputMode="numeric"
                  placeholder="sec"
                  aria-label="Seconds"
                  aria-invalid={!!errors.duration}
                  disabled={saving}
                />
              </div>
            </Field>
          </div>

          {videoId && (
            <div className="flex items-center gap-3 rounded-lg border bg-slate-50 p-2">
              {/* eslint-disable-next-line @next/next/no-img-element -- remote YouTube thumbnail */}
              <img
                src={`https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`}
                alt=""
                width={112}
                height={63}
                className="h-[63px] w-28 shrink-0 rounded-md object-cover"
              />
              <p className="flex items-center gap-1.5 text-sm text-slate-600">
                <PlayCircle className="h-4 w-4 text-brand" aria-hidden="true" /> Video found
              </p>
            </div>
          )}

          <Field id="lesson-description" label="Description" hint="Optional">
            <Textarea
              id="lesson-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What students will learn in this lesson"
              rows={2}
              disabled={saving}
            />
          </Field>
        </section>

        {/* Quiz requirement */}
        <section className="space-y-4" aria-labelledby="lesson-quiz-heading" ref={quizSectionRef}>
          <div className="rounded-xl border bg-gradient-to-br from-brand-soft/40 to-white p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <h3
                  id="lesson-quiz-heading"
                  className="flex items-center gap-2 font-semibold text-slate-900"
                >
                  <ClipboardCheck className="h-5 w-5 text-brand" aria-hidden="true" />
                  Does this lesson require a quiz?
                </h3>
                <p className="mt-0.5 text-sm text-slate-600">
                  Students must pass it before the next lesson opens, and can retake it until they
                  do.
                </p>
              </div>
              <div
                role="radiogroup"
                aria-labelledby="lesson-quiz-heading"
                className="inline-flex shrink-0 rounded-lg bg-white p-1 ring-1 ring-border"
              >
                {[
                  { value: false, label: 'No' },
                  { value: true, label: 'Yes' },
                ].map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    role="radio"
                    aria-checked={quizRequired === opt.value}
                    disabled={saving}
                    onClick={() => setQuizRequired(opt.value)}
                    className={cn(
                      'min-h-9 min-w-16 rounded-md px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
                      quizRequired === opt.value
                        ? 'bg-brand-strong text-white shadow-sm'
                        : 'text-slate-600 hover:bg-slate-50'
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {existingQuiz && !quizWasRequired && !quizRequired && (
              <p className="mt-3 text-xs text-slate-500">
                This lesson has a draft quiz (“{existingQuiz.title}”) that students don’t need.
                Choose Yes to use it again.
              </p>
            )}
          </div>

          {/* Turning off a quiz students currently need */}
          {turningQuizOff && (
            <div
              role="alert"
              className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm"
            >
              <p className="flex items-start gap-2 font-medium text-amber-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                Students currently must pass “{existingQuiz!.title}” (
                {existingQuiz!.questions.length} question
                {existingQuiz!.questions.length === 1 ? '' : 's'}). What should happen to it?
              </p>
              <fieldset className="space-y-2">
                <legend className="sr-only">What to do with the existing quiz</legend>
                {(
                  [
                    {
                      value: 'draft',
                      label: 'Keep it as a draft',
                      hint: 'Students no longer need it. Questions and past results are kept, and you can switch it back on.',
                    },
                    {
                      value: 'delete',
                      label: 'Delete it permanently',
                      hint: 'Removes the quiz, its questions and every student’s attempts. This can’t be undone.',
                    },
                  ] as const
                ).map((o) => (
                  <label
                    key={o.value}
                    className={cn(
                      'flex cursor-pointer items-start gap-3 rounded-lg border bg-white p-3 transition-colors',
                      quizOffChoice === o.value
                        ? o.value === 'delete'
                          ? 'border-red-300 ring-1 ring-red-200'
                          : 'border-brand ring-1 ring-brand/30'
                        : 'hover:bg-slate-50'
                    )}
                  >
                    <input
                      type="radio"
                      name="quiz-off"
                      value={o.value}
                      checked={quizOffChoice === o.value}
                      onChange={() => setQuizOffChoice(o.value)}
                      className="mt-1 h-4 w-4 accent-[var(--color-brand-strong)]"
                      disabled={saving}
                    />
                    <span>
                      <span
                        className={cn(
                          'block font-medium',
                          o.value === 'delete' ? 'text-red-700' : 'text-slate-900'
                        )}
                      >
                        {o.label}
                      </span>
                      <span className="block text-slate-600">{o.hint}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
            </div>
          )}

          {/* Quiz builder */}
          {quizRequired && (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_8rem_8rem]">
                <Field id="quiz-title" label="Quiz title" required error={errors.quizTitle}>
                  <Input
                    id="quiz-title"
                    value={quizTitle}
                    onChange={(e) => {
                      setQuizTitleTouched(true);
                      setQuizTitle(e.target.value);
                    }}
                    aria-invalid={!!errors.quizTitle}
                    disabled={saving}
                  />
                </Field>
                <Field
                  id="quiz-pass"
                  label="Pass mark"
                  error={errors.passMark}
                  hint={`of ${totalMarks}`}
                >
                  <Input
                    id="quiz-pass"
                    value={passMark}
                    onChange={(e) => setPassMark(e.target.value.replace(/[^\d]/g, ''))}
                    inputMode="numeric"
                    placeholder={String(Math.max(1, Math.ceil(totalMarks * 0.6)))}
                    aria-invalid={!!errors.passMark}
                    disabled={saving}
                  />
                </Field>
                <Field id="quiz-time" label="Time limit" error={errors.timeLimit} hint="minutes">
                  <Input
                    id="quiz-time"
                    value={timeLimit}
                    onChange={(e) => setTimeLimit(e.target.value.replace(/[^\d]/g, ''))}
                    inputMode="numeric"
                    placeholder="None"
                    aria-invalid={!!errors.timeLimit}
                    disabled={saving}
                  />
                </Field>
              </div>

              {existingQuiz && (
                <p className="text-xs text-slate-500">
                  Changing questions affects students who haven’t passed yet. Results already
                  recorded are kept.
                </p>
              )}

              <ol className="space-y-3">
                {questions.map((q, index) => {
                  const error = errors[`q:${q.key}`];
                  return (
                    <li
                      key={q.key}
                      data-error={error ? 'true' : undefined}
                      className={cn(
                        'rounded-xl border bg-white p-4 shadow-sm',
                        error && 'border-red-300 ring-1 ring-red-200'
                      )}
                    >
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-700">
                          <GripVertical className="h-4 w-4 text-slate-300" aria-hidden="true" />{' '}
                          Question {index + 1}
                        </span>
                        <div className="flex items-center gap-2">
                          <label className="flex items-center gap-1.5 text-xs text-slate-500">
                            Marks
                            <Input
                              value={q.marks}
                              onChange={(e) =>
                                updateQuestion(q.key, {
                                  marks: e.target.value.replace(/[^\d]/g, ''),
                                })
                              }
                              inputMode="numeric"
                              className="h-8 w-14 text-center sm:h-8"
                              aria-label={`Marks for question ${index + 1}`}
                              disabled={saving}
                            />
                          </label>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="text-slate-400 hover:bg-red-50 hover:text-red-600"
                            aria-label={`Remove question ${index + 1}`}
                            disabled={saving || questions.length <= 1}
                            onClick={() =>
                              setQuestions((prev) => prev.filter((x) => x.key !== q.key))
                            }
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                      <Textarea
                        value={q.text}
                        onChange={(e) => updateQuestion(q.key, { text: e.target.value })}
                        placeholder="Type the question"
                        rows={2}
                        aria-label={`Question ${index + 1} text`}
                        disabled={saving}
                      />
                      <fieldset className="mt-3 space-y-2">
                        <legend className="mb-1 text-xs font-medium text-slate-500">
                          Answers: tick the correct one
                        </legend>
                        {q.options.map((opt, oi) => (
                          <div key={opt.id} className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => updateQuestion(q.key, { correct: opt.id })}
                              aria-pressed={q.correct === opt.id}
                              aria-label={`Answer ${oi + 1} is correct`}
                              disabled={saving}
                              className={cn(
                                'flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
                                q.correct === opt.id
                                  ? 'border-emerald-500 bg-emerald-500 text-white'
                                  : 'border-slate-300 text-transparent hover:border-emerald-400'
                              )}
                            >
                              <CheckCircle2 className="h-4 w-4" />
                            </button>
                            <Input
                              value={opt.text}
                              onChange={(e) =>
                                updateQuestion(q.key, {
                                  options: q.options.map((o) =>
                                    o.id === opt.id ? { ...o, text: e.target.value } : o
                                  ),
                                })
                              }
                              placeholder={`Answer ${oi + 1}`}
                              aria-label={`Question ${index + 1}, answer ${oi + 1}`}
                              disabled={saving}
                            />
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="shrink-0 text-slate-400"
                              aria-label={`Remove answer ${oi + 1}`}
                              disabled={saving || q.options.length <= 2}
                              onClick={() =>
                                updateQuestion(q.key, {
                                  options: q.options.filter((o) => o.id !== opt.id),
                                  correct: q.correct === opt.id ? '' : q.correct,
                                })
                              }
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        ))}
                        {q.options.length < 6 && (
                          <button
                            type="button"
                            className="ml-10 text-sm font-medium text-brand hover:underline disabled:opacity-50"
                            disabled={saving}
                            onClick={() =>
                              updateQuestion(q.key, {
                                options: [...q.options, { id: uid('opt'), text: '' }],
                              })
                            }
                          >
                            + Add answer
                          </button>
                        )}
                      </fieldset>
                      {error && (
                        <p role="alert" className="mt-3 text-sm text-red-600">
                          {error}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ol>
              {errors.questions && <p className="text-sm text-red-600">{errors.questions}</p>}
              <Button
                type="button"
                variant="outline"
                className="w-full gap-1.5 border-dashed"
                disabled={saving}
                onClick={() => setQuestions((prev) => [...prev, blankQuestion()])}
              >
                <Plus className="h-4 w-4" /> Add question
              </Button>
              <p className="text-center text-xs text-slate-500">
                {questions.length} question{questions.length === 1 ? '' : 's'} · {totalMarks} mark
                {totalMarks === 1 ? '' : 's'} · pass at{' '}
                {Number.isFinite(effectivePassMark) ? effectivePassMark : '—'}
              </p>
            </div>
          )}
        </section>
      </div>

      <div className="flex flex-col-reverse gap-2 border-t bg-slate-50/80 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p className="min-h-5 text-sm text-slate-500" aria-live="polite">
          {step}
        </p>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={saving}
            className="flex-1 sm:flex-none"
          >
            Cancel
          </Button>
          <Button type="submit" disabled={saving} className="flex-1 gap-2 sm:flex-none">
            {saving && <InlineWave />}
            {saving
              ? 'Saving…'
              : editing
                ? 'Save lesson'
                : quizRequired
                  ? 'Add lesson and quiz'
                  : 'Add lesson'}
          </Button>
        </div>
      </div>
    </form>
  );
}

function Field({
  id,
  label,
  required,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <Label htmlFor={id}>
          {label}
          {required && (
            <span className="ml-0.5 text-red-500" aria-hidden="true">
              *
            </span>
          )}
        </Label>
        {hint && <span className="text-xs text-slate-400">{hint}</span>}
      </div>
      {children}
      {error && (
        <p className="text-sm text-red-600" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
