import { ForbiddenException } from '@nestjs/common';
import { TaskPriority, TaskStatus, UserRole, UserStatus } from '@prisma/client';
import { WorkTasksService } from './work-tasks.service';

describe('WorkTasksService.create & createBulk', () => {
  const dept = { id: 'dep-1', name: 'GST', code: 'GST', isActive: true, managerApprovalRequired: true };
  const manager = {
    userId: 'u-mgr',
    role: UserRole.MANAGER,
    staffId: 'st-mgr',
    email: 'mgr@taxbros.edu',
    staffProfile: { firstName: 'Maya', lastName: 'Nair' },
  };

  function makeService() {
    const prisma: any = {
      department: { findUnique: jest.fn().mockResolvedValue(dept) },
      staff: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'st-1',
          staffId: 'EMP-1',
          firstName: 'Navya',
          lastName: 'Rao',
          designation: 'Faculty',
          managerId: 'st-mgr',
          manager: { id: 'st-mgr', firstName: 'Maya', lastName: 'Nair' },
          user: { id: 'u-st1', email: 'navya@taxbros.edu', role: UserRole.STAFF, status: UserStatus.ACTIVE },
        }),
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'st-1',
            staffId: 'EMP-1',
            firstName: 'Navya',
            lastName: 'Rao',
            managerId: 'st-mgr',
            manager: { id: 'st-mgr', firstName: 'Maya', lastName: 'Nair' },
            user: { id: 'u-st1', email: 'navya@taxbros.edu', role: UserRole.STAFF, status: UserStatus.ACTIVE },
          },
          {
            id: 'st-2',
            staffId: 'EMP-2',
            firstName: 'Arjun',
            lastName: 'K',
            managerId: 'other-mgr',
            manager: null,
            user: { id: 'u-st2', email: 'arjun@taxbros.edu', role: UserRole.STAFF, status: UserStatus.ACTIVE },
          },
        ]),
      },
      student: { findMany: jest.fn().mockResolvedValue([]) },
      workTask: {
        create: jest.fn().mockImplementation(({ data }: any) => ({
          id: 'task-1',
          ...data,
          status: TaskStatus.ASSIGNED,
          progressPercent: 0,
          correctionCount: 0,
          submittedAt: null,
          reviewedAt: null,
          approvedAt: null,
          completedAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        })),
        createMany: jest.fn().mockResolvedValue({ count: 1 }),
        findFirst: jest.fn(),
      },
      taskEvent: {
        create: jest.fn().mockResolvedValue({ id: 'ev-1', createdAt: new Date() }),
        createMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      $transaction: jest.fn(async (fn: any) => fn(prisma)),
    };
    const notifier = { onCreatedBatch: jest.fn().mockResolvedValue(undefined) };
    const supervision = { teamStaffIds: jest.fn().mockResolvedValue(['st-mgr']) };
    const svc = new WorkTasksService(
      prisma,
      supervision as any,
      {} as any,
      {} as any,
      notifier as any
    );
    return { svc, prisma, notifier };
  }

  it('assigns a task to staff without duplicate staff lookups or post-create get()', async () => {
    const { svc, prisma, notifier } = makeService();
    const res = await svc.create(manager, {
      title: 'Prepare GSTR-3B',
      instructions: 'Reconcile ITC',
      departmentId: 'dep-1',
      assigneeStaffId: 'st-1',
      dueAt: new Date(Date.now() + 86400_000).toISOString(),
      priority: TaskPriority.HIGH,
    });

    expect(res.id).toBe('task-1');
    expect(res.assigneeStaff?.name).toBe('Navya Rao');
    expect(prisma.staff.findUnique).toHaveBeenCalledTimes(1);
    expect(prisma.workTask.findFirst).not.toHaveBeenCalled();
    expect(notifier.onCreatedBatch).toHaveBeenCalledTimes(1);
  });

  it('blocks regular staff from assigning tasks to staff', async () => {
    const { svc } = makeService();
    await expect(
      svc.create(
        { userId: 'u-st1', role: UserRole.STAFF, staffId: 'st-1' },
        {
          title: 'Test',
          instructions: 'Test',
          departmentId: 'dep-1',
          assigneeStaffId: 'st-2',
          dueAt: new Date(Date.now() + 86400_000).toISOString(),
        }
      )
    ).rejects.toThrow(ForbiddenException);
  });

  it('bulk-assigns valid staff in one transaction and reports unauthorized staff in failed[]', async () => {
    const { svc, prisma, notifier } = makeService();
    const res = await svc.createBulk(manager, {
      title: 'Monthly Audit',
      instructions: 'Verify books',
      departmentId: 'dep-1',
      staffIds: ['st-1', 'st-2'],
      dueAt: new Date(Date.now() + 86400_000).toISOString(),
    });

    expect(res.created).toHaveLength(1);
    expect(res.created[0]).toMatchObject({ kind: 'STAFF', assigneeId: 'st-1' });
    expect(res.failed).toHaveLength(1);
    expect(res.failed[0]).toMatchObject({
      kind: 'STAFF',
      id: 'st-2',
      reason: 'You can only assign work to staff members in your team',
    });
    expect(prisma.workTask.createMany).toHaveBeenCalledTimes(1);
    expect(prisma.taskEvent.createMany).toHaveBeenCalledTimes(1);
    expect(notifier.onCreatedBatch).toHaveBeenCalledTimes(1);
  });

  it('allows admin to assign a task immediately to a newly added student without a supervisor', async () => {
    const { svc, prisma } = makeService();
    prisma.student.findUnique = jest.fn().mockResolvedValue({
      id: 'stud-new',
      admissionId: 'TB-NEW',
      firstName: 'New',
      lastName: 'Student',
      primarySupervisorId: null,
      user: { id: 'u-stud-new', email: 'new@taxbros.edu', status: UserStatus.PENDING },
    });

    const res = await svc.create(
      { userId: 'u-admin', role: UserRole.ADMINISTRATOR, email: 'admin@taxbros.edu' },
      {
        title: 'First GST Task',
        instructions: 'Start immediately',
        departmentId: 'dep-1',
        studentId: 'stud-new',
        dueAt: new Date(Date.now() + 86400_000).toISOString(),
      }
    );

    expect(res.id).toBe('task-1');
    expect(res.student?.id).toBe('stud-new');
    expect(res.reviewer).toBeNull();
  });

  it('allows staff to assign a task immediately to a newly added unassigned student', async () => {
    const { svc, prisma } = makeService();
    prisma.student.findUnique = jest.fn().mockResolvedValue({
      id: 'stud-new',
      admissionId: 'TB-NEW',
      firstName: 'New',
      lastName: 'Student',
      primarySupervisorId: null,
      user: { id: 'u-stud-new', email: 'new@taxbros.edu', status: UserStatus.PENDING },
    });

    const res = await svc.create(
      {
        userId: 'u-st1',
        role: UserRole.STAFF,
        staffId: 'st-1',
        email: 'navya@taxbros.edu',
        staffProfile: { firstName: 'Navya', lastName: 'Rao' },
      },
      {
        title: 'Onboarding Task',
        instructions: 'Complete ledger',
        departmentId: 'dep-1',
        studentId: 'stud-new',
        dueAt: new Date(Date.now() + 86400_000).toISOString(),
      }
    );

    expect(res.id).toBe('task-1');
    expect(res.student?.id).toBe('stud-new');
    expect(res.reviewer?.id).toBe('st-1');
  });
});
