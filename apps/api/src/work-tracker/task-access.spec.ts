import { UserRole } from '@prisma/client';
import { actorsFor, visibleTasksWhere } from './task-access';

const task = {
  studentId: 'stu-1',
  reviewerStaffId: 'staff-1',
  managerStaffId: 'mgr-1',
  assignedByUserId: 'user-staff-1',
};

describe('work tracker access', () => {
  it('gives the student only the student hat on their own task', () => {
    expect(actorsFor({ userId: 'u', role: UserRole.STUDENT, studentId: 'stu-1' }, task)).toEqual([
      'STUDENT',
    ]);
    expect(actorsFor({ userId: 'u', role: UserRole.STUDENT, studentId: 'stu-2' }, task)).toEqual(
      []
    );
  });

  it('lets the reviewer review and the assigner cancel, but not approve', () => {
    const reviewer = actorsFor(
      { userId: 'user-staff-1', role: UserRole.STAFF, staffId: 'staff-1' },
      task
    );
    expect(reviewer).toEqual(['REVIEWER', 'ASSIGNER']);
    const other = actorsFor({ userId: 'x', role: UserRole.STAFF, staffId: 'staff-9' }, task);
    expect(other).toEqual([]);
  });

  it('lets only the routed manager (or any manager when none is set) approve', () => {
    expect(actorsFor({ userId: 'm', role: UserRole.MANAGER, staffId: 'mgr-1' }, task)).toEqual([
      'MANAGER',
      'ASSIGNER',
    ]);
    expect(actorsFor({ userId: 'm', role: UserRole.MANAGER, staffId: 'mgr-2' }, task)).toEqual([]);
    expect(
      actorsFor(
        { userId: 'm', role: UserRole.MANAGER, staffId: 'mgr-2' },
        { ...task, managerStaffId: null }
      )
    ).toEqual(['MANAGER', 'ASSIGNER']);
  });

  it('gives administrators every staff-side hat', () => {
    expect(actorsFor({ userId: 'a', role: UserRole.ADMINISTRATOR }, task)).toEqual([
      'REVIEWER',
      'MANAGER',
      'ASSIGNER',
    ]);
  });

  it('scopes task lists by role', () => {
    expect(visibleTasksWhere({ userId: 'a', role: UserRole.SUPER_ADMIN })).toEqual({});
    expect(visibleTasksWhere({ userId: 'u', role: UserRole.STUDENT, studentId: 'stu-1' })).toEqual({
      studentId: 'stu-1',
    });
    expect(visibleTasksWhere({ userId: 'u', role: UserRole.STUDENT })).toEqual({
      studentId: '__none__',
    });
    const staff = visibleTasksWhere({ userId: 'u', role: UserRole.STAFF, staffId: 'staff-1' });
    expect(staff.OR).toHaveLength(3);
    const mgr = visibleTasksWhere({ userId: 'u', role: UserRole.MANAGER, staffId: 'mgr-1' });
    expect(mgr.OR).toHaveLength(9);
  });

  it('gives an assigned staff member the assignee hat and skips staff reviewer hat', () => {
    const staffTask = {
      studentId: null,
      assigneeStaffId: 'staff-1',
      reviewerStaffId: null,
      managerStaffId: 'mgr-1',
      assignedByUserId: 'user-mgr-1',
    };
    expect(
      actorsFor({ userId: 'user-staff-1', role: UserRole.STAFF, staffId: 'staff-1' }, staffTask)
    ).toEqual(['STUDENT']);
    expect(
      actorsFor({ userId: 'user-mgr-1', role: UserRole.MANAGER, staffId: 'mgr-1' }, staffTask)
    ).toEqual(['MANAGER', 'ASSIGNER']);
    expect(actorsFor({ userId: 'admin', role: UserRole.ADMINISTRATOR }, staffTask)).toEqual([
      'MANAGER',
      'ASSIGNER',
    ]);
  });
});
