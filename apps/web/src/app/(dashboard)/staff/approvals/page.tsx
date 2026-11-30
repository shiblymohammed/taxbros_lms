'use client';

import { TaskListScreen } from '@/components/features/work-tracker/task-list-screen';

/** Manager review queue: staff-reviewed work waiting for approval */
export default function ApprovalsPage() {
  return (
    <TaskListScreen
      title="Approvals"
      description="Work your staff have reviewed and forwarded. Approve it, return it to staff, or ask the student for a correction."
      basePath="/staff/approvals"
      tabs={[
        { key: 'approvals', label: 'Awaiting approval', query: { view: 'approvals' } },
        { key: 'overdue', label: 'Overdue', query: { overdue: 'true' } },
        { key: 'all', label: 'All team tasks', query: {} },
      ]}
      stats={[
        { key: 'awaitingApproval', label: 'Awaiting approval', tone: 'warn' },
        { key: 'open', label: 'Open team tasks' },
        { key: 'overdue', label: 'Overdue', tone: 'warn' },
        { key: 'completed', label: 'Completed', tone: 'good' },
      ]}
      emptyText="No work is waiting for your approval."
    />
  );
}
