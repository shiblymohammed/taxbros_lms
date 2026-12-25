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
  assignee?: {
    type: 'STUDENT' | 'STAFF';
    id: string;
    code: string;
    name: string | null;
    designation?: string;
  } | null;
  student: { id: string; admissionId: string; name: string | null } | null;
  assigneeStaff?: {
    id: string;
    staffId: string;
    name: string | null;
    designation?: string;
  } | null;
  reviewer: { id: string; name: string | null } | null;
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

export type TaskFileKind = 'REFERENCE' | 'WORKING' | 'SUBMISSION' | 'CORRECTED';

export interface TaskFile {
  id: string;
  kind: TaskFileKind;
  version: number;
  fileName: string;
  mimeType: string;
  size: number;
  createdAt: string;
  uploadedByRole: string;
  uploadedByName: string | null;
  canDelete: boolean;
}

export interface Mistake {
  description: string;
  severity: 'MINOR' | 'MAJOR';
}

export interface TaskReview {
  id: string;
  stage: 'STAFF' | 'MANAGER';
  outcome: TaskAction;
  remarks: string | null;
  mistakes: Mistake[];
  qualityScore: number | null;
  timeSpentMinutes: number | null;
  createdAt: string;
  reviewerName: string | null;
}

export interface TaskComment {
  id: string;
  body: string;
  createdAt: string;
  authorRole: string;
  authorName: string | null;
  mine: boolean;
}

export interface TaskTime {
  runningSince: string | null;
  myMinutes: number;
  studentMinutes: number;
  reviewMinutes: number;
}

export interface StudentOverview {
  id: string;
  admissionId: string;
  name: string | null;
  supervisorName: string | null;
  total: number;
  open: number;
  corrections: number;
  completed: number;
  overdue: number;
}

export interface TaskDetail extends TaskListItem {
  files: TaskFile[];
  uploadableKinds: TaskFileKind[];
  hasSubmissionFile: boolean;
  reviews: TaskReview[];
  comments: TaskComment[];
  time: TaskTime;
  canTrackTime: boolean;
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
  /** Tasks this person assigned */
  assignedByMe: number;
  /** Tasks this person reviewed as staff */
  reviewedByMe: number;
  /** Approvals this person gave as manager */
  approvedByMe: number;
  /** Staff in their team (managers) / everyone (admins) */
  staffMembers: number;
  /** Students supervised by them (staff) or their team (managers) */
  studentsSupervised: number;
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

export interface TaskListQuery {
  view?: 'all' | 'review' | 'approvals' | 'mine';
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

export interface ActivityEntry {
  id: string;
  action: string;
  details: string;
  entity: string;
  createdAt: string;
  actorName: string | null;
}

export interface SupervisedStudent {
  id: string;
  admissionId: string;
  name: string | null;
  supervisorId: string | null;
  supervisorName: string | null;
}

export interface AssignableStaff {
  id: string;
  staffCode: string;
  name: string | null;
  designation: string;
  department: string;
  role: 'STAFF' | 'MANAGER';
  managerId: string | null;
  managerName: string | null;
}

export const departmentsApi = {
  list: async (all = false) =>
    (await apiClient.get<Department[]>('/departments', { params: all ? { all: 'true' } : {} }))
      .data,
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
  assignableStaff: async (search?: string) =>
    (
      await apiClient.get<AssignableStaff[]>('/supervision/assignable-staff', {
        params: search ? { search } : {},
      })
    ).data,
  assign: async (body: {
    studentIds: string[];
    supervisorStaffId: string | null;
    moveOpenTasks?: boolean;
  }) => (await apiClient.put<{ updated: number }>('/supervision/students', body)).data,
  history: async (limit = 50) =>
    (await apiClient.get<ActivityEntry[]>('/supervision/history', { params: { limit } })).data,
  updateStaff: async (
    staffId: string,
    body: { managerId?: string | null; maxStudents?: number | null }
  ) => (await apiClient.patch(`/supervision/staff/${staffId}`, body)).data,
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
    studentId?: string;
    assigneeStaffId?: string;
    dueAt: string;
    priority?: TaskPriority;
    reviewerStaffId?: string;
  }) => (await apiClient.post<TaskDetail>('/work-tasks', body)).data,
  createBulk: async (body: {
    title: string;
    instructions: string;
    departmentId: string;
    studentIds?: string[];
    staffIds?: string[];
    dueAt: string;
    priority?: TaskPriority;
    reviewerStaffId?: string;
  }) =>
    (
      await apiClient.post<{
        created: Array<{ id: string; kind: 'STUDENT' | 'STAFF'; assigneeId: string; name: string | null }>;
        failed: Array<{ kind: 'STUDENT' | 'STAFF'; id: string; reason: string }>;
      }>('/work-tasks/bulk', body)
    ).data,
  act: async (
    id: string,
    action: TaskAction,
    extra: {
      note?: string;
      mistakes?: Mistake[];
      qualityScore?: number;
      reviewMinutes?: number;
    } = {}
  ) => (await apiClient.post<TaskDetail>(`/work-tasks/${id}/actions`, { action, ...extra })).data,
  studentsOverview: async () =>
    (await apiClient.get<StudentOverview[]>('/work-tasks/students-overview')).data,
  uploadFile: async (
    id: string,
    kind: TaskFileKind,
    file: File,
    onProgress?: (pct: number) => void
  ) => {
    const form = new FormData();
    form.append('kind', kind);
    form.append('file', file);
    return (
      await apiClient.post<TaskFile>(`/work-tasks/${id}/files`, form, {
        // axios fills in the multipart boundary
        timeout: 60_000,
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (e) => e.total && onProgress?.(Math.round((e.loaded / e.total) * 100)),
      })
    ).data;
  },
  /** Downloads through the API (files are private) and saves with the original name */
  downloadFile: async (id: string, file: Pick<TaskFile, 'id' | 'fileName'>) => {
    const res = await apiClient.get<Blob>(`/work-tasks/${id}/files/${file.id}`, {
      responseType: 'blob',
    });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
  removeFile: async (id: string, fileId: string) =>
    (await apiClient.delete(`/work-tasks/${id}/files/${fileId}`)).data,
  comment: async (id: string, body: string) =>
    (await apiClient.post<TaskDetail>(`/work-tasks/${id}/comments`, { body })).data,
  startTimer: async (id: string) =>
    (await apiClient.post<TaskDetail>(`/work-tasks/${id}/timer/start`)).data,
  stopTimer: async (id: string) =>
    (await apiClient.post<TaskDetail>(`/work-tasks/${id}/timer/stop`)).data,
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
  {
    label: string;
    noteRequired: boolean;
    notePrompt?: string;
    tone: 'primary' | 'secondary' | 'danger';
  }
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
  APPROVE: {
    label: 'Approve',
    noteRequired: false,
    notePrompt: 'Approval note (optional)',
    tone: 'primary',
  },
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
  CANCEL: {
    label: 'Cancel task',
    noteRequired: true,
    notePrompt: 'Why is this task cancelled?',
    tone: 'danger',
  },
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
  FILE_UPLOADED: 'File added',
  FILE_REMOVED: 'File removed',
};

export const FILE_KIND_LABEL: Record<TaskFileKind, string> = {
  REFERENCE: 'Reference documents',
  WORKING: 'Working files',
  SUBMISSION: 'Student submission',
  CORRECTED: 'Corrected files',
};

export const FILE_ACCEPT = '.xlsx,.xls,.xlsm,.csv,.ods,.pdf,.doc,.docx,.odt,.txt,.png,.jpg,.jpeg';
export const MAX_FILE_MB = 25;

/** Actions where the reviewer or manager records a review (mistakes, score, time) */
export const REVIEW_DECISIONS: TaskAction[] = [
  'RETURN_TO_STUDENT',
  'FORWARD',
  'APPROVE',
  'RETURN_TO_STAFF',
  'REQUEST_STUDENT_CORRECTION',
];

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export function formatMinutes(m: number): string {
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  return m % 60 ? `${h} h ${m % 60} min` : `${h} h`;
}

/** "Due 02 Dec 2026" style date in the browser's locale */
export function formatDue(iso: string): string {
  return new Date(iso).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}
