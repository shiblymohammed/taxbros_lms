'use client';

import { TaskListScreen } from '@/components/features/work-tracker/task-list-screen';
import { StudentPerformanceCard } from '@/components/features/work-tracker/dashboard-cards';

/** Student work tracker: assigned practical work, corrections and completed tasks */
export default function StudentTasksPage() {
  return (
    <>
      <TaskListScreen
        title="My Work"
        description="Practical tasks from your supervisor. Submit when done; corrections come back here."
        basePath="/student/tasks"
        showStudent={false}
        tabs={[
          { key: 'open', label: 'To do', query: { open: 'true' } },
          { key: 'corrections', label: 'Corrections', query: { status: 'STUDENT_CORRECTION' } },
          { key: 'done', label: 'Completed', query: { status: 'COMPLETED' } },
          { key: 'all', label: 'All', query: {} },
        ]}
        stats={[
          { key: 'total', label: 'Total tasks' },
          { key: 'completed', label: 'Completed', tone: 'good' },
          { key: 'waitingOnMe', label: 'Pending' },
          { key: 'corrections', label: 'Corrections', tone: 'warn' },
        ]}
        emptyText="No tasks here yet."
      />
      <div className="container mx-auto max-w-5xl px-4 pb-8">
        <StudentPerformanceCard />
      </div>
    </>
  );
}
