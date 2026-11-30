import { apiClient } from './api';

/** Acharya work tracker: client for /departments, /supervision and /work-tasks */

export type TaskStatus =
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'SUBMITTED'
  | 'STAFF_REVIEW'
  | 'STUDENT_CORRECTION'
  | 'STAFF_REVIEW_COMPLETED'
  | 'MANAGER_REVIEW'
  | 'STAFF_CORRECTION'
  | 'APPROVED'
  | 'COMPLETED'
  | 'CANCELLED';

export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

export type TaskAction =
  | 'START'
  | 'SUBMIT'
  | 'START_REVIEW'
  | 'RETURN_TO_STUDENT'
  | 'FORWARD'
  | 'APPROVE'
  | 'RETURN_TO_STAFF'
  | 'REQUEST_STUDENT_CORRECTION'
  | 'CANCEL';

export interface Department {
  id: string;
  name: string;
  code: string;
  description: string | null;
  managerApprovalRequired: boolean;
  isActive: boolean;
  taskCount: number;
}

export interface TaskListItem {
  id: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueAt: string;
  isOverdue: boolean;
  progressPercent: number;
  correctionCount: number;
  requiresManagerApproval: boolean;
  createdAt: string;
  submittedAt: string | null;
  department: { id: string; name: string; code: string };
  student: { id: string; admissionId: string; name: string | null };
  reviewer: { id: string; name: string | null };
  manager: { id: string; name: string | null } | null;
}

export interface TaskEvent {
  id: string;
  action: string;
  fromStatus: TaskStatus | null;
  toStatus: TaskStatus | null;
  note: string | null;
  createdAt: string;
  actorRole: string;
  actorName: string | null;
}

export interface TaskDetail extends TaskListItem {
  instructions: string;
  assignedBy: { id: string; name: string | null };
  reviewedAt: string | null;
  approvedAt: string | null;
  completedAt: string | null;
  updatedAt: string;
  events: TaskEvent[];
  myRoles: Array<'STUDENT' | 'REVIEWER' | 'MANAGER' | 'ASSIGNER'>;
  availableActions: TaskAction[];
  canUpdateProgress: boolean;
}

export interface TaskSummary {
  total: number;
  completed: number;
  open: number;
  corrections: number;
  waitingOnMe: number;
  overdue: number;
  awaitingApproval: number;
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

export interface TaskListQuery {
  view?: 'all' | 'review' | 'approvals';
  status?: TaskStatus;
  departmentId?: string;
  studentId?: string;
  overdue?: 'true';
  open?: 'true';
  search?: string;
  page?: number;
  limit?: number;
}

export interface Supervisor {
  id: string;
  staffCode: string;
  name: string | null;
  email: string;
  role: 'STAFF' | 'MANAGER';
  designation: string;
  department: string;
  managerId: string | null;
  managerName: string | null;
  maxStudents: number | null;
  limit: number;
  supervisedCount: number;
}

export interface SupervisedStudent {
  id: string;
  admissionId: string;
  name: string | null;
  supervisorId: string | null;
  supervisorName: string | null;
}

export const departmentsApi = {
  list: async (all = false) =>
    (await apiClient.get<Department[]>('/departments', { params: all ? { all: 'true' } : {} })).data,
  create: async (body: {
    name: string;
    code: string;
    description?: string;
    managerApprovalRequired?: boolean;
  }) => (await apiClient.post<Department>('/departments', body)).data,
  update: async (
    id: string,
    body: Partial<Pick<Department, 'name' | 'description' | 'managerApprovalRequired' | 'isActive'>>
  ) => (await apiClient.patch<Department>(`/departments/${id}`, body)).data,
};

export const supervisionApi = {
  supervisors: async () => (await apiClient.get<Supervisor[]>('/supervision/supervisors')).data,
  students: async (params: { search?: string; supervisorId?: string; unassigned?: 'true' } = {}) =>
    (await apiClient.get<SupervisedStudent[]>('/supervision/students', { params })).data,
  assignable: async (search?: string) =>
    (
      await apiClient.get<SupervisedStudent[]>('/supervision/assignable-students', {
        params: search ? { search } : {},
      })
    ).data,
  assign: async (body: {
    studentIds: string[];
    supervisorStaffId: string | null;
    moveOpenTasks?: boolean;
  }) => (await apiClient.put<{ updated: number }>('/supervision/students', body)).data,
  updateStaff: async (staffId: string, body: { managerId?: string | null; maxStudents?: number | null }) =>
    (await apiClient.patch(`/supervision/staff/${staffId}`, body)).data,
};

export const workTasksApi = {
  list: async (params: TaskListQuery = {}) =>
    (await apiClient.get<Paged<TaskListItem>>('/work-tasks', { params })).data,
  summary: async () => (await apiClient.get<TaskSummary>('/work-tasks/summary')).data,
  get: async (id: string) => (await apiClient.get<TaskDetail>(`/work-tasks/${id}`)).data,
  create: async (body: {
    title: string;
    instructions: string;
    departmentId: string;
    studentId: string;
    dueAt: string;
    priority?: TaskPriority;
    reviewerStaffId?: string;
  }) => (await apiClient.post<TaskDetail>('/work-tasks', body)).data,
  act: async (id: string, action: TaskAction, note?: string) =>
    (await apiClient.post<TaskDetail>(`/work-tasks/${id}/actions`, { action, note })).data,
  progress: async (id: string, progressPercent: number) =>
    (await apiClient.patch<TaskDetail>(`/work-tasks/${id}/progress`, { progressPercent })).data,
  reassign: async (id: string, reviewerStaffId: string) =>
    (await apiClient.patch<TaskDetail>(`/work-tasks/${id}/reviewer`, { reviewerStaffId })).data,
};

// ------------------------------------------------------------------ labels

export const STATUS_LABEL: Record<TaskStatus, string> = {
  ASSIGNED: 'Assigned',
  IN_PROGRESS: 'In Progress',
  SUBMITTED: 'Submitted',
  STAFF_REVIEW: 'Staff Review',
  STUDENT_CORRECTION: 'Correction Required',
  STAFF_REVIEW_COMPLETED: 'Staff Review Completed',
  MANAGER_REVIEW: 'Manager Review',
  STAFF_CORRECTION: 'Staff Correction',
  APPROVED: 'Approved',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
};

export const STATUS_TONE: Record<TaskStatus, string> = {
  ASSIGNED: 'bg-slate-100 text-slate-700 ring-slate-500/20',
  IN_PROGRESS: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  SUBMITTED: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
  STAFF_REVIEW: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
  STUDENT_CORRECTION: 'bg-amber-50 text-amber-800 ring-amber-600/25',
  STAFF_REVIEW_COMPLETED: 'bg-violet-50 text-violet-700 ring-violet-600/20',
  MANAGER_REVIEW: 'bg-violet-50 text-violet-700 ring-violet-600/20',
  STAFF_CORRECTION: 'bg-amber-50 text-amber-800 ring-amber-600/25',
  APPROVED: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  COMPLETED: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  CANCELLED: 'bg-slate-100 text-slate-500 ring-slate-500/20',
};

export const PRIORITY_LABEL: Record<TaskPriority, string> = {
  LOW: 'Low',
  MEDIUM: 'Medium',
  HIGH: 'High',
  URGENT: 'Urgent',
};

export const PRIORITY_TONE: Record<TaskPriority, string> = {
  LOW: 'text-slate-500',
  MEDIUM: 'text-sky-700',
  HIGH: 'text-amber-700',
  URGENT: 'text-red-700',
};

/** Button text and whether a note is needed, per action */
export const ACTION_META: Record<
  TaskAction,
  { label: string; noteRequired: boolean; notePrompt?: string; tone: 'primary' | 'secondary' | 'danger' }
> = {
  START: { label: 'Start working', noteRequired: false, tone: 'secondary' },
  SUBMIT: {
    label: 'Submit for review',
    noteRequired: false,
    notePrompt: 'Anything the reviewer should know? (optional)',
    tone: 'primary',
  },
  START_REVIEW: { label: 'Start review', noteRequired: false, tone: 'secondary' },
  RETURN_TO_STUDENT: {
    label: 'Return to student',
    noteRequired: true,
    notePrompt: 'What does the student need to correct?',
    tone: 'danger',
  },
  FORWARD: {
    label: 'Complete review & forward',
    noteRequired: false,
    notePrompt: 'Review remarks: what you checked and corrected',
    tone: 'primary',
  },
  APPROVE: { label: 'Approve', noteRequired: false, notePrompt: 'Approval note (optional)', tone: 'primary' },
  RETURN_TO_STAFF: {
    label: 'Return to staff',
    noteRequired: true,
    notePrompt: 'What should the reviewer fix?',
    tone: 'danger',
  },
  REQUEST_STUDENT_CORRECTION: {
    label: 'Request student correction',
    noteRequired: true,
    notePrompt: 'What does the student need to correct?',
    tone: 'danger',
  },
  CANCEL: { label: 'Cancel task', noteRequired: true, notePrompt: 'Why is this task cancelled?', tone: 'danger' },
};

export const EVENT_LABEL: Record<string, string> = {
  CREATED: 'Task assigned',
  START: 'Started working',
  SUBMIT: 'Submitted for review',
  START_REVIEW: 'Review started',
  RETURN_TO_STUDENT: 'Returned for correction',
  FORWARD: 'Review completed',
  APPROVE: 'Approved',
  RETURN_TO_STAFF: 'Returned to staff',
  REQUEST_STUDENT_CORRECTION: 'Student correction requested',
  CANCEL: 'Cancelled',
  REASSIGNED: 'Reviewer changed',
};

/** "Due 02 Dec 2026" style date in the browser's locale */
export function formatDue(iso: string): string {
  return new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}
