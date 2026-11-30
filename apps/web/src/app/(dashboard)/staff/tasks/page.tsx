'use client';

import { TaskListScreen } from '@/components/features/work-tracker/task-list-screen';

/** Staff work tracker: review queue and every task they assigned or review */
export default function StaffTasksPage() {
  return (
    <TaskListScreen
      title="Work Tasks"
      description="Assign practical work to your students, review what they submit and forward it to your manager."
      basePath="/staff/tasks"
      canCreate
      tabs={[
        { key: 'review', label: 'Pending review', query: { view: 'review' } },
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
      emptyText="Nothing here. Assign a task to a student to get started."
    />
  );
}
