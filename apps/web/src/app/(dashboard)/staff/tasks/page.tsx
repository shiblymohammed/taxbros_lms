'use client';

import { useEffect, useState } from 'react';
import { getStoredUser } from '@/lib/auth';
import { TaskListScreen } from '@/components/features/work-tracker/task-list-screen';

/** Staff / Manager / Admin work tracker: review queue, tasks assigned to me, and all visible tasks */
export default function StaffTasksPage() {
  const [role, setRole] = useState<string | undefined>();
  useEffect(() => setRole(getStoredUser()?.role), []);

  const canAssignStaff =
    role === 'MANAGER' || role === 'ADMINISTRATOR' || role === 'SUPER_ADMIN';
  const canCreate = role === 'STAFF' || canAssignStaff;

  return (
    <TaskListScreen
      title="Work Tasks"
      description={
        canAssignStaff
          ? 'Assign practical work to students or staff, review submissions and manage approvals.'
          : 'Assign practical work to your students, complete tasks assigned to you, and review submissions.'
      }
      basePath="/staff/tasks"
      canCreate={canCreate}
      tabs={[
        { key: 'review', label: 'Pending review', query: { view: 'review' } },
        { key: 'mine', label: 'Assigned to me', query: { view: 'mine' } },
        { key: 'open', label: 'Open', query: { open: 'true' } },
        { key: 'overdue', label: 'Overdue', query: { overdue: 'true' } },
        { key: 'all', label: 'All', query: {} },
      ]}
      stats={[
        { key: 'waitingOnMe', label: 'Waiting on me', tone: 'warn' },
        { key: 'open', label: 'Open tasks' },
        { key: 'overdue', label: 'Overdue', tone: 'warn' },
        { key: 'completed', label: 'Completed', tone: 'good' },
      ]}
      emptyText={
        canAssignStaff
          ? 'Nothing here. Assign a task to a student or staff member to get started.'
          : 'Nothing here. Assign a task to a student to get started.'
      }
    />
  );
}
