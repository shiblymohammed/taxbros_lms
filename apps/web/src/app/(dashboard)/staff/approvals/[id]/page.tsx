'use client';

import { useParams } from 'next/navigation';
import { TaskDetailScreen } from '@/components/features/work-tracker/task-detail-screen';

export default function ApprovalTaskPage() {
  const { id } = useParams<{ id: string }>();
  return <TaskDetailScreen id={id} backHref="/staff/approvals" />;
}
