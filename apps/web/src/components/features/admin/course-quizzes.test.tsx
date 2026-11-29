import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { AdminQuiz } from '@/lib/admin-api';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

const create = vi.fn();
vi.mock('@/lib/admin-api', async (original) => ({
  ...(await original<typeof import('@/lib/admin-api')>()),
  quizAdminApi: { create: (...args: unknown[]) => create(...args) },
}));

import { AddQuizDialog, QuizSlot, quizEditorHref } from './course-quizzes';
import { emptyQuizSettings, toQuizPayload } from './quiz-settings-form';

const quiz = (over: Partial<AdminQuiz> = {}): AdminQuiz =>
  ({
    id: 'quiz-1',
    title: 'GST basics quiz',
    attachmentType: 'LESSON',
    lessonId: 'lesson-1',
    passMark: 3,
    totalMarks: 5,
    status: 'DRAFT',
    questions: [],
    createdAt: '',
    updatedAt: '',
    ...over,
  }) as AdminQuiz;

describe('Course builder quiz places', () => {
  beforeEach(() => {
    push.mockReset();
    create.mockReset();
  });

  it('offers Add quiz when a lesson has none', () => {
    const onAdd = vi.fn();
    render(
      <QuizSlot
        label="Quiz after this lesson"
        hint="Optional."
        quizzes={[]}
        courseId="course-1"
        onAdd={onAdd}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: /Add quiz/ }));
    expect(onAdd).toHaveBeenCalled();
  });

  it('shows the quiz with a draft warning and an Edit link back to the course builder', () => {
    render(
      <QuizSlot
        label="Module test"
        hint="Optional."
        quizzes={[quiz()]}
        courseId="course-1"
        onAdd={vi.fn()}
      />
    );
    expect(screen.getByText('GST basics quiz')).toBeInTheDocument();
    expect(screen.getByText(/students can’t see it yet/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Edit quiz/ })).toHaveAttribute(
      'href',
      quizEditorHref('quiz-1', 'course-1')
    );
    expect(screen.queryByRole('button', { name: /Add quiz/ })).not.toBeInTheDocument();
  });

  it('creates a lesson quiz already attached to its lesson, then opens it', async () => {
    create.mockResolvedValue(quiz({ id: 'new-quiz' }));
    render(
      <AddQuizDialog
        target={{
          type: 'LESSON',
          courseId: 'course-1',
          moduleId: 'module-1',
          lessonId: 'lesson-1',
          where: 'After lesson 1.1 GST',
          title: 'GST quiz',
        }}
        onClose={vi.fn()}
      />
    );
    expect(screen.getByText('After lesson 1.1 GST')).toBeInTheDocument();
    expect(screen.queryByLabelText('Max attempts')).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Total marks'), { target: { value: '5' } });
    fireEvent.change(screen.getByLabelText('Pass mark'), { target: { value: '3' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create and add questions' }));

    await vi.waitFor(() =>
      expect(push).toHaveBeenCalledWith(quizEditorHref('new-quiz', 'course-1'))
    );
    expect(create).toHaveBeenCalledWith({
      title: 'GST quiz',
      attachmentType: 'LESSON',
      lessonId: 'lesson-1',
      passMark: 3,
      totalMarks: 5,
    });
  });

  it('never sends an attempt limit for lesson or module quizzes', () => {
    const base = {
      ...emptyQuizSettings,
      title: 'Q',
      courseId: 'c',
      moduleId: 'm',
      totalMarks: '5',
      passMark: '3',
      maxAttempts: '2',
    };
    expect(toQuizPayload({ ...base, attachmentType: 'MODULE' }).payload).not.toHaveProperty(
      'maxAttempts'
    );
    expect(toQuizPayload({ ...base, attachmentType: 'COURSE' }).payload).toHaveProperty(
      'maxAttempts',
      2
    );
  });
});
