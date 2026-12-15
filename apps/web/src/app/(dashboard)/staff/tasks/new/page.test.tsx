import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
const toast = vi.fn();
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast }) }));
vi.mock('@/lib/auth', async (original) => ({
  ...(await original<typeof import('@/lib/auth')>()),
  getStoredUser: () => ({ role: 'STAFF' }),
}));

// Radix Select needs browser APIs jsdom lacks: a plain stand-in that keeps the same parts
vi.mock('@/components/ui/select', async () => {
  const React = await import('react');
  const Ctx = React.createContext<(v: string) => void>(() => undefined);
  return {
    Select: ({
      onValueChange,
      children,
    }: {
      onValueChange: (v: string) => void;
      children: React.ReactNode;
    }) => <Ctx.Provider value={onValueChange}>{children}</Ctx.Provider>,
    SelectTrigger: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
    SelectValue: () => null,
    SelectContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
    SelectItem: ({ value, children }: { value: string; children: React.ReactNode }) => {
      const pick = React.useContext(Ctx);
      return (
        <button type="button" onClick={() => pick(value)}>
          {children}
        </button>
      );
    },
  };
});

const create = vi.fn();
const uploadFile = vi.fn();
vi.mock('@/lib/work-tracker', async (original) => ({
  ...(await original<typeof import('@/lib/work-tracker')>()),
  departmentsApi: {
    list: async () => [{ id: 'dep-1', name: 'GST', managerApprovalRequired: true }],
  },
  supervisionApi: {
    supervisors: async () => [],
    assignable: async () => [
      {
        id: 's1',
        admissionId: 'TB-1',
        name: 'Aarav',
        supervisorId: 'st',
        supervisorName: 'Teacher',
      },
      {
        id: 's2',
        admissionId: 'TB-2',
        name: 'Diya',
        supervisorId: 'st',
        supervisorName: 'Teacher',
      },
      {
        id: 's3',
        admissionId: 'TB-3',
        name: 'Kiran',
        supervisorId: 'st',
        supervisorName: 'Teacher',
      },
    ],
  },
  workTasksApi: {
    create: (...a: unknown[]) => create(...a),
    uploadFile: (...a: unknown[]) => uploadFile(...a),
  },
}));

import NewTaskPage from './page';

async function fillForm() {
  render(<NewTaskPage />);
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Bank reconciliation' } });
  fireEvent.change(screen.getByLabelText('Instructions'), { target: { value: 'Do it' } });
  fireEvent.click(await screen.findByRole('button', { name: 'GST' }));
  await screen.findByRole('option', { name: /Aarav/ }, { timeout: 3000 });
}

describe('Assign a task', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    create.mockImplementation(async (body: { studentId: string }) => ({
      id: `task-${body.studentId}`,
      student: { name: body.studentId },
    }));
  });

  it('assigns one copy of the task to each selected student', async () => {
    await fillForm();
    fireEvent.click(screen.getByRole('option', { name: /Aarav/ }));
    fireEvent.click(screen.getByRole('option', { name: /Kiran/ }));
    expect(screen.getByText('2 selected')).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Assign to 2 students' }));
    });

    await waitFor(() => expect(push).toHaveBeenCalledWith('/staff/tasks'));
    expect(create).toHaveBeenCalledTimes(2);
    expect(create.mock.calls.map((c) => c[0].studentId).sort()).toEqual(['s1', 's3']);
    expect(create.mock.calls[0][0]).toMatchObject({
      title: 'Bank reconciliation',
      departmentId: 'dep-1',
    });
    expect(toast).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Task assigned to 2 students' })
    );
  });

  it('selects every student shown, and unselects with a second click', async () => {
    await fillForm();
    fireEvent.click(screen.getByRole('button', { name: 'Select all' }));
    expect(screen.getByText('3 selected')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('option', { name: /Diya/ }));
    expect(screen.getByText('2 selected')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Remove Aarav' }));
    expect(screen.getByText('1 selected')).toBeInTheDocument();
  });

  it('keeps the students it could not assign to, and says why', async () => {
    create.mockImplementation(async (body: { studentId: string }) => {
      if (body.studentId === 's2') throw { response: { data: { message: 'Not your student' } } };
      return { id: `task-${body.studentId}`, student: { name: body.studentId } };
    });
    await fillForm();
    fireEvent.click(screen.getByRole('button', { name: 'Select all' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Assign to 3 students' }));
    });

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /Not assigned to: Diya \(Not your student\)/
    );
    expect(screen.getByText('1 selected')).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });

  it('opens the task itself when it went to one student', async () => {
    await fillForm();
    fireEvent.click(screen.getByRole('option', { name: /Diya/ }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Assign task' }));
    });
    await waitFor(() => expect(push).toHaveBeenCalledWith('/staff/tasks/task-s2'));
  });
});
