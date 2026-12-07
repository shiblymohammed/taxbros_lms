import type { NavItem } from '@/types/navigation';
import type { SessionUser } from './auth';

/**
 * Which admin screens a staff member may open, by permission (R3).
 * The API checks the same permissions on every request; this only decides what staff see.
 */

export type StaffPermission =
  | 'MARK_ATTENDANCE'
  | 'VIEW_REPORTS'
  | 'MANAGE_COURSES'
  | 'MANAGE_STUDENTS'
  | 'MANAGE_STAFF'
  | 'MANAGE_CLASSES'
  | 'MANAGE_LABS';

interface StaffArea {
  /** Route prefix under /admin */
  prefix: string;
  /** Menu entry, if the area has one */
  nav?: NavItem;
  /** Any one of these permissions opens the area */
  anyOf: StaffPermission[];
}

export const STAFF_AREAS: StaffArea[] = [
  {
    prefix: '/admin/users',
    nav: { href: '/admin/users', label: 'Users', icon: 'users', group: 'People' },
    anyOf: ['MANAGE_STUDENTS', 'MANAGE_STAFF'],
  },
  { prefix: '/admin/students', anyOf: ['MANAGE_STUDENTS'] },
  {
    prefix: '/admin/classes',
    nav: { href: '/admin/classes', label: 'Classes', icon: 'classes', group: 'People' },
    anyOf: ['MANAGE_CLASSES'],
  },
  {
    prefix: '/admin/courses',
    nav: { href: '/admin/courses', label: 'Courses', icon: 'courses', group: 'Learning' },
    anyOf: ['MANAGE_COURSES'],
  },
  {
    prefix: '/admin/quizzes',
    nav: { href: '/admin/quizzes', label: 'Quizzes', icon: 'quizzes', group: 'Learning' },
    anyOf: ['MANAGE_COURSES'],
  },
  {
    prefix: '/admin/labs',
    nav: { href: '/admin/labs', label: 'Labs', icon: 'labs', group: 'Learning' },
    anyOf: ['MANAGE_LABS'],
  },
  {
    prefix: '/admin/reports',
    nav: {
      href: '/admin/reports/attendance',
      label: 'Reports',
      icon: 'reports',
      group: 'Attendance',
    },
    anyOf: ['VIEW_REPORTS'],
  },
];

const matches = (path: string, prefix: string) => path === prefix || path.startsWith(`${prefix}/`);

export function hasAnyPermission(
  user: Pick<SessionUser, 'permissions'> | null | undefined,
  anyOf: StaffPermission[]
): boolean {
  const held = user?.permissions ?? [];
  return anyOf.some((p) => held.includes(p));
}

/** Admin screens a manager opens by role, without a permission */
const MANAGER_AREAS: StaffArea[] = [
  {
    prefix: '/admin/supervision',
    nav: {
      href: '/admin/supervision',
      label: 'Supervision',
      icon: 'supervision',
      group: 'Work Tracker',
    },
    anyOf: [],
  },
];

/** Whether a staff member may open this /admin path (dashboard, settings and staff attendance stay admin-only). */
export function staffCanOpen(
  path: string,
  permissions: string[] | undefined,
  role?: string
): boolean {
  if (role === 'MANAGER' && MANAGER_AREAS.some((a) => matches(path, a.prefix))) return true;
  const area = STAFF_AREAS.find((a) => matches(path, a.prefix));
  return !!area && area.anyOf.some((p) => (permissions ?? []).includes(p));
}

/** Work tracker entries: everyone reviews and assigns; managers also approve and supervise. */
export function workTrackerNav(role?: string): NavItem[] {
  return [
    { href: '/staff/dashboard', label: 'Dashboard', icon: 'dashboard', group: 'Work Tracker' },
    ...(role === 'MANAGER'
      ? [
          {
            href: '/staff/approvals',
            label: 'Approvals',
            icon: 'approvals',
            group: 'Work Tracker',
          } as NavItem,
        ]
      : []),
    { href: '/staff/tasks', label: 'Work Tasks', icon: 'tasks', group: 'Work Tracker' },
    { href: '/staff/reports', label: 'Work Reports', icon: 'reports', group: 'Work Tracker' },
    ...(role === 'MANAGER' ? MANAGER_AREAS.map((a) => a.nav!) : []),
  ];
}

/** Staff menu: the work tracker, their own check-in, the class register, then every admin area their permissions open. */
export function staffNav(permissions: string[] | undefined, role?: string): NavItem[] {
  const held = permissions ?? [];
  return [
    ...workTrackerNav(role),
    { href: '/staff/check-in', label: 'My Attendance', icon: 'check-in', group: 'Attendance' },
    { href: '/staff/attendance', label: 'Class Register', icon: 'register', group: 'Attendance' },
    {
      href: '/staff/student-attendance',
      label: 'Attendance Records',
      icon: 'records',
      group: 'Attendance',
    },
    ...STAFF_AREAS.filter((a) => a.nav && a.anyOf.some((p) => held.includes(p))).map((a) => a.nav!),
  ];
}
