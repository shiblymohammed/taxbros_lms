'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  getAccessToken,
  getStoredUser,
  homePathForRole,
  isStaffLike,
  loginRedirectUrl,
  refreshAccessToken,
  type SessionUser,
  type UserRole,
} from '@/lib/auth';
import { apiClient } from '@/lib/api';
import { staffCanOpen } from '@/lib/staff-access';

interface MeResponse {
  permissions?: string[];
  firstName?: string | null;
  lastName?: string | null;
  designation?: string | null;
}

interface SessionGuardOptions {
  /** Roles allowed in this area; anyone else is redirected (signed out -> /login). */
  roles: UserRole[];
  /** Admin area: staff may enter, but only the screens their permissions allow. */
  staffByPermission?: boolean;
}

/**
 * Route guard for a signed-in area (R2, R3). Returns the user once they may see the screen,
 * otherwise null while it redirects. The API still enforces roles on every request; this only
 * keeps people out of screens they can't use.
 */
export function useSessionGuard({
  roles,
  staffByPermission,
}: SessionGuardOptions): SessionUser | null {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const rolesKey = roles.join(',');

  useEffect(() => {
    let cancelled = false;
    const check = async () => {
      let current = getAccessToken() ? getStoredUser() : null;
      if (!current) {
        // Access token missing: the refresh cookie may still be valid
        current = (await refreshAccessToken()) ? getStoredUser() : null;
      }
      if (cancelled) return;
      if (!current) {
        // Keep the query (e.g. a class check-in code from a QR link) through sign-in
        router.replace(loginRedirectUrl(pathname + window.location.search));
        return;
      }
      if (current.mustChangePassword) {
        router.replace(`/change-password?next=${encodeURIComponent(pathname)}`);
        return;
      }
      if (!rolesKey.split(',').includes(current.role)) {
        router.replace(homePathForRole(current.role));
        return;
      }
      // Who is signed in (name, job title) and, for staff, their permissions, read fresh each time an
      // area opens so a revoked permission disappears at once (R3.5). Staff wait for it because it
      // decides what they may open; everyone else sees the screen at once and gets the name after.
      const refreshIdentity = async (base: SessionUser): Promise<SessionUser> => {
        try {
          const { data } = await apiClient.get<MeResponse>('/auth/me');
          const next: SessionUser = {
            ...base,
            firstName: data.firstName ?? null,
            lastName: data.lastName ?? null,
            designation: data.designation ?? null,
            ...(isStaffLike(base.role) ? { permissions: data.permissions ?? [] } : {}),
          };
          localStorage.setItem('authUser', JSON.stringify(next));
          return next;
        } catch {
          // Keep what is stored; the API still checks every request
          return base;
        }
      };
      if (isStaffLike(current.role) && !Array.isArray(current.permissions)) {
        current = await refreshIdentity(current);
        if (cancelled) return;
        setUser(current);
        return;
      }
      setUser(current);
      const enriched = await refreshIdentity(current);
      if (!cancelled) setUser(enriched);
    };
    check();
    return () => {
      cancelled = true;
    };
    // Re-check only when the allowed roles change; pathname changes stay inside the same area
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rolesKey, router]);

  // Tabs share one sign-in. When another tab signs in as someone else or signs out, reload this
  // one so it shows (and acts as) whoever is signed in now, instead of the person it showed before.
  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    const onStorage = (e: StorageEvent) => {
      if (e.key !== null && e.key !== 'authUser' && e.key !== 'accessToken') return;
      const now = getAccessToken() ? getStoredUser() : null;
      if (now?.id !== userId) window.location.reload();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [userId]);

  // Staff in the admin area: only screens their permissions open (re-checked on every navigation)
  const staffBlocked =
    !!user &&
    isStaffLike(user.role) &&
    !!staffByPermission &&
    !staffCanOpen(pathname, user.permissions, user.role);
  useEffect(() => {
    if (staffBlocked) router.replace(homePathForRole(user?.role));
  }, [staffBlocked, router, user?.role]);

  return staffBlocked ? null : user;
}
