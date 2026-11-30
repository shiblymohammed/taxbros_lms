'use client';

import { useParams } from 'next/navigation';
import { TaskDetailScreen } from '@/components/features/work-tracker/task-detail-screen';

export default function StudentTaskPage() {
  const { id } = useParams<{ id: string }>();
  return <TaskDetailScreen id={id} backHref="/student/tasks" />;
}
