import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
const toast = vi.fn();
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast }) }));
let mockRole = 'MANAGER';
vi.mock('@/lib/auth', async (original) => ({
  ...(await original<typeof import('@/lib/auth')>()),
  getStoredUser: () => ({ role: mockRole }),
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
const createBulk = vi.fn();
const uploadFile = vi.fn();
vi.mock('@/lib/work-tracker', async (original) => ({
  ...(await original<typeof import('@/lib/work-tracker')>()),
  departmentsApi: {
    list: async () => [{ id: 'dep-1', name: 'GST', managerApprovalRequired: true }],
  },
  supervisionApi: {
    supervisors: async () => [],
    assignableStaff: async () => [
      {
        id: 'st-1',
        staffCode: 'EMP-1',
        name: 'Navya',
        designation: 'Faculty',
        department: 'GST',
        role: 'STAFF',
        managerId: 'm1',
        managerName: 'Manager One',
      },
    ],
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
    createBulk: (...a: unknown[]) => createBulk(...a),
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
    mockRole = 'MANAGER';
    create.mockImplementation(async (body: { studentId?: string; assigneeStaffId?: string }) => ({
      id: `task-${body.studentId ?? body.assigneeStaffId}`,
      student: body.studentId ? { name: body.studentId } : null,
      assigneeStaff: body.assigneeStaffId ? { name: body.assigneeStaffId } : null,
    }));
    createBulk.mockImplementation(
      async (body: { studentIds?: string[]; staffIds?: string[] }) => ({
        created: [
          ...(body.studentIds ?? []).map((id) => ({
            id: `task-${id}`,
            kind: 'STUDENT' as const,
            assigneeId: id,
            name: id,
          })),
          ...(body.staffIds ?? []).map((id) => ({
            id: `task-${id}`,
            kind: 'STAFF' as const,
            assigneeId: id,
            name: id,
          })),
        ],
        failed: [],
      })
    );
  });

  it('lets staff assign to students only and hides staff assignees', async () => {
    mockRole = 'STAFF';
    await fillForm();
    expect(screen.getByRole('option', { name: /Aarav/ })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /Navya/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Staff / })).not.toBeInTheDocument();
  });

  it('assigns one copy of the task to each selected student and staff member', async () => {
    await fillForm();
    fireEvent.click(screen.getByRole('option', { name: /Aarav/ }));
    fireEvent.click(screen.getByRole('option', { name: /Navya/ }));
    expect(screen.getByText('2 selected')).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Assign to 2 people' }));
    });

    await waitFor(() => expect(push).toHaveBeenCalledWith('/staff/tasks'));
    expect(createBulk).toHaveBeenCalledTimes(1);
    expect(create).not.toHaveBeenCalled();
    expect(createBulk).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Bank reconciliation',
        departmentId: 'dep-1',
        studentIds: ['s1'],
        staffIds: ['st-1'],
      })
    );
    expect(toast).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Task assigned to 2 people' })
    );
  });

  it('selects every person shown, and unselects with a second click', async () => {
    await fillForm();
    fireEvent.click(screen.getByRole('button', { name: 'Select all' }));
    expect(screen.getByText('4 selected')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('option', { name: /Diya/ }));
    expect(screen.getByText('3 selected')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Remove Aarav' }));
    expect(screen.getByText('2 selected')).toBeInTheDocument();
  });

  it('keeps the recipients it could not assign to, and says why', async () => {
    createBulk.mockImplementation(async (body: { studentIds?: string[]; staffIds?: string[] }) => ({
      created: [
        ...(body.studentIds ?? [])
          .filter((id) => id !== 's2')
          .map((id) => ({ id: `task-${id}`, kind: 'STUDENT' as const, assigneeId: id, name: id })),
        ...(body.staffIds ?? []).map((id) => ({
          id: `task-${id}`,
          kind: 'STAFF' as const,
          assigneeId: id,
          name: id,
        })),
      ],
      failed: [{ kind: 'STUDENT' as const, id: 's2', reason: 'Not your student' }],
    }));
    await fillForm();
    fireEvent.click(screen.getByRole('button', { name: 'Select all' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Assign to 4 people' }));
    });

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /Not assigned to: Diya \(Not your student\)/
    );
    expect(screen.getByText('1 selected')).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });

  it('opens the task itself when it went to one person and resets all form fields', async () => {
    await fillForm();
    fireEvent.click(screen.getByRole('option', { name: /Diya/ }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Assign task' }));
    });
    await waitFor(() => expect(push).toHaveBeenCalledWith('/staff/tasks/task-s2'));
    expect(screen.getByRole('button', { name: 'Assign task' })).not.toBeDisabled();
    expect(screen.getByLabelText('Title')).toHaveValue('');
    expect(screen.getByLabelText('Instructions')).toHaveValue('');
    expect(screen.queryByText(/selected/)).not.toBeInTheDocument();
  });
});
