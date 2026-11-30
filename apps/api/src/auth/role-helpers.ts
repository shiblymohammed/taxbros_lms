import { UserRole } from '@prisma/client';

/**
 * Managers are staff members with one extra level of authority (work tracker approvals).
 * Everywhere the app scopes or permission-checks a STAFF user, a MANAGER is treated the same way.
 */
export const isStaffLike = (role: UserRole | string | undefined | null): boolean =>
  role === UserRole.STAFF || role === UserRole.MANAGER;

export const isAdminRole = (role: UserRole | string | undefined | null): boolean =>
  role === UserRole.ADMINISTRATOR || role === UserRole.SUPER_ADMIN;
