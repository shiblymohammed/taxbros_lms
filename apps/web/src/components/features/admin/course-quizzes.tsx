'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ClipboardCheck, Pencil, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  QuizSettingsForm,
  emptyQuizSettings,
  toQuizPayload,
  type QuizSettings,
} from '@/components/features/admin/quiz-settings-form';
import { quizAdminApi, type AdminQuiz } from '@/lib/admin-api';
import { getApiErrorMessage } from '@/lib/lab-validation';
import { cn } from '@/lib/utils';
import { InlineWave } from '@/components/ui/wave-loader';

/** Where a quiz made from the course builder is attached. */
export interface QuizTarget {
  type: 'COURSE' | 'MODULE' | 'LESSON';
  courseId: string;
  moduleId?: string;
  lessonId?: string;
  /** Shown in the dialog, e.g. "After lesson 1.2 GST registration" */
  where: string;
  /** Suggested title */
  title: string;
}

/** Link to the quiz editor that returns to this course builder. */
export const quizEditorHref = (quizId: string, courseId: string) =>
  `/admin/quizzes/${quizId}?course=${encodeURIComponent(courseId)}`;

/**
 * One quiz place in the course builder: after a lesson, at the end of a module, or at the end of
 * the course. Shows the quiz (with Edit) or an Add quiz button.
 */
export function QuizSlot({
  label,
  hint,
  quizzes,
  courseId,
  onAdd,
  className,
}: {
  label: string;
  hint: string;
  quizzes: AdminQuiz[];
  courseId: string;
  onAdd: () => void;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col gap-2 rounded-md border border-dashed border-brand/40 bg-brand-soft/30 p-3 sm:flex-row sm:items-center sm:justify-between',
        className
      )}
    >
      <div className="min-w-0">
        <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-brand-strong">
          <ClipboardCheck className="h-4 w-4 shrink-0" aria-hidden="true" /> {label}
        </p>
        {quizzes.length === 0 ? (
          <p className="mt-0.5 text-xs text-gray-600">{hint}</p>
        ) : (
          <ul className="mt-1 space-y-1">
            {quizzes.map((quiz) => (
              <li key={quiz.id} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                <Link
                  href={quizEditorHref(quiz.id, courseId)}
                  className="font-medium text-gray-900 hover:underline"
                >
                  {quiz.title}
                </Link>
                <span className="text-xs text-gray-600">
                  {quiz.questions.length} question{quiz.questions.length === 1 ? '' : 's'} · pass{' '}
                  {quiz.passMark}/{quiz.totalMarks}
                </span>
                <span
                  className={cn(
                    'rounded-full px-2 py-0.5 text-xs font-medium',
                    quiz.status === 'PUBLISHED'
                      ? 'bg-green-100 text-green-800'
                      : 'bg-amber-100 text-amber-800'
                  )}
                >
                  {quiz.status === 'PUBLISHED' ? 'Published' : 'Draft · students can’t see it yet'}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
      {quizzes.length === 0 ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="shrink-0 gap-1.5"
          onClick={onAdd}
        >
          <Plus className="h-4 w-4" aria-hidden="true" /> Add quiz
        </Button>
      ) : (
        quizzes.length === 1 && (
          <Button asChild size="sm" variant="outline" className="shrink-0 gap-1.5">
            <Link href={quizEditorHref(quizzes[0].id, courseId)}>
              <Pencil className="h-4 w-4" aria-hidden="true" /> Edit quiz
            </Link>
          </Button>
        )
      )}
    </div>
  );
}

/** Creates a quiz already attached to its lesson, module or course, then opens it to add questions. */
export function AddQuizDialog({
  target,
  onClose,
}: {
  target: QuizTarget | null;
  onClose: () => void;
}) {
  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl">
        {target && (
          <AddQuizForm
            key={`${target.type}:${target.lessonId ?? target.moduleId ?? target.courseId}`}
            target={target}
            onClose={onClose}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function AddQuizForm({ target, onClose }: { target: QuizTarget; onClose: () => void }) {
  const router = useRouter();
  const [settings, setSettings] = useState<QuizSettings>({
    ...emptyQuizSettings,
    title: target.title,
    attachmentType: target.type,
    courseId: target.courseId,
    moduleId: target.moduleId ?? '',
    lessonId: target.lessonId ?? '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const create = async (e: FormEvent) => {
    e.preventDefault();
    const { payload, errors: found } = toQuizPayload(settings);
    setErrors(found);
    setServerError(null);
    if (!payload) return;
    setSaving(true);
    try {
      const quiz = await quizAdminApi.create(payload);
      router.push(quizEditorHref(quiz.id, target.courseId));
    } catch (err) {
      setServerError(getApiErrorMessage(err, 'Could not create the quiz'));
      setSaving(false);
    }
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {target.type === 'MODULE'
            ? 'Add module test'
            : target.type === 'COURSE'
              ? 'Add final course test'
              : 'Add lesson quiz'}
        </DialogTitle>
        <DialogDescription>
          {target.type === 'COURSE'
            ? 'Students can take it once they are enrolled.'
            : 'Students must pass it to unlock what comes next, and can retake it until they pass.'}{' '}
          You&apos;ll add the questions on the next screen.
        </DialogDescription>
      </DialogHeader>
      <form onSubmit={create} noValidate className="space-y-4">
        {serverError && (
          <div
            role="alert"
            className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {serverError}
          </div>
        )}
        <QuizSettingsForm
          value={settings}
          onChange={setSettings}
          errors={errors}
          disabled={saving}
          fixedTarget={target.where}
        />
        <DialogFooter className="gap-2 sm:gap-0">
          <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving} className="gap-2">
            {saving && <InlineWave />}
            Create and add questions
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}
