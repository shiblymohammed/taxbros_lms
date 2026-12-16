/**
 * Client-side session handling.
 *
 * - The access token (15 min) is kept in localStorage and sent as a Bearer header by `apiClient`.
 * - The refresh token (7 days) lives in an httpOnly cookie set by the API; JavaScript never sees it.
 * - On a 401 the API client calls `refreshAccessToken()` once, then retries the request.
 */

export type UserRole = 'SUPER_ADMIN' | 'ADMINISTRATOR' | 'MANAGER' | 'STAFF' | 'STUDENT';

/** Managers are staff with work-approval authority: they get everything staff get */
export const isStaffLike = (role: string | undefined | null): boolean =>
  role === 'STAFF' || role === 'MANAGER';

export interface SessionUser {
  id: string;
  email: string;
  role: UserRole;
  mustChangePassword?: boolean;
  /** Staff permissions from GET /auth/me (administrators hold all of them) */
  permissions?: string[];
  /** From the student or staff profile (GET /auth/me); administrators have none */
  firstName?: string | null;
  lastName?: string | null;
  /** Staff job title, e.g. "Senior Faculty" */
  designation?: string | null;
  /** Student profile id, sent with the sign-in answer (null for staff and administrators) */
  studentId?: string | null;
}

/** "Anita Menon", or a readable form of the email for accounts without a profile (administrators). */
export function userDisplayName(
  user: Pick<SessionUser, 'email' | 'firstName' | 'lastName'>
): string {
  const full = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();
  if (full) return full;
  const local = (user.email ?? '')
    .split('@')[0]
    .replace(/[._-]+/g, ' ')
    .replace(/\d+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return local ? local.replace(/\b\w/g, (c) => c.toUpperCase()) : user.email;
}

/** Two-letter initials for the avatar: first and last name, else from the email. */
export function userInitials(user: Pick<SessionUser, 'email' | 'firstName' | 'lastName'>): string {
  if (user.firstName || user.lastName) {
    return ((user.firstName?.[0] ?? '') + (user.lastName?.[0] ?? '')).toUpperCase() || '?';
  }
  const parts = userDisplayName(user).split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? parts[0]?.[1] ?? '')).toUpperCase() || '?';
}

const TOKEN_KEY = 'accessToken';
const USER_KEY = 'authUser';

export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api';

const isBrowser = () => typeof window !== 'undefined';

export function getAccessToken(): string | null {
  return isBrowser() ? localStorage.getItem(TOKEN_KEY) : null;
}

export function getStoredUser(): SessionUser | null {
  if (!isBrowser()) return null;
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as SessionUser;
  } catch {
    return null;
  }
}

export function setSession(accessToken: string, user?: SessionUser) {
  if (!isBrowser()) return;
  localStorage.setItem(TOKEN_KEY, accessToken);
  if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession() {
  if (!isBrowser()) return;
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  // Cached student profile id (getMyStudentId)
  sessionStorage.removeItem('studentId');
}

/** Where each role lands after signing in. */
export function homePathForRole(role: UserRole | string | undefined): string {
  switch (role) {
    case 'SUPER_ADMIN':
    case 'ADMINISTRATOR':
      return '/admin/dashboard';
    case 'MANAGER':
      return '/staff/approvals';
    case 'STAFF':
      // Staff start the day by checking in
      return '/staff/check-in';
    case 'STUDENT':
      return '/student/dashboard';
    default:
      return '/login';
  }
}

/** Route prefixes each role may open. */
const ROLE_AREAS: Record<UserRole, string[]> = {
  SUPER_ADMIN: ['/admin', '/staff'],
  ADMINISTRATOR: ['/admin', '/staff'],
  // Staff also open the admin screens their permissions allow (checked by AppShell)
  STAFF: ['/staff', '/admin'],
  MANAGER: ['/staff', '/admin'],
  STUDENT: ['/student'],
};

export function canAccessPath(role: UserRole | undefined, path: string): boolean {
  if (!role) return false;
  return (ROLE_AREAS[role] ?? []).some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`)
  );
}

/**
 * Only follow `next` if it is a same-origin, in-app path the role may open.
 * Prevents open redirects such as `?next=//evil.example`.
 */
export function safeRedirectPath(
  next: string | null | undefined,
  role: UserRole | undefined
): string {
  if (next && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\')) {
    const pathOnly = next.split(/[?#]/)[0];
    if (canAccessPath(role, pathOnly)) return next;
  }
  return homePathForRole(role);
}

/** Read the role/sub from a JWT without verifying it (display/routing only; the API verifies). */
export function decodeToken(
  token: string
): { sub?: string; email?: string; role?: UserRole; exp?: number } | null {
  try {
    const payload = token.split('.')[1];
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    return JSON.parse(json);
  } catch {
    return null;
  }
}

let refreshInFlight: Promise<string | null> | null = null;

/**
 * Exchange the httpOnly refresh cookie for a new access token.
 * Concurrent callers share one request, because the API rotates the refresh token on each use.
 */
export function refreshAccessToken(): Promise<string | null> {
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10_000);
      try {
        const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
          method: 'POST',
          credentials: 'include',
          signal: controller.signal,
        });
        if (!res.ok) return null;
        const data = (await res.json()) as { accessToken?: string };
        if (!data.accessToken) return null;

        const claims = decodeToken(data.accessToken);
        const existing = getStoredUser();
        const user: SessionUser | undefined =
          claims?.sub && claims.role
            ? {
                // Keep what we already know (name, title, permissions) across token refreshes
                ...(existing?.id === claims.sub ? existing : {}),
                id: claims.sub,
                email: claims.email ?? existing?.email ?? '',
                role: claims.role,
                mustChangePassword: existing?.mustChangePassword,
                permissions: existing?.permissions,
              }
            : (existing ?? undefined);
        setSession(data.accessToken, user);
        return data.accessToken;
      } catch {
        return null;
      } finally {
        clearTimeout(timer);
        // Let the next expiry trigger a fresh refresh
        setTimeout(() => {
          refreshInFlight = null;
        }, 0);
      }
    })();
  }
  return refreshInFlight;
}

/** Sign out locally right away and invalidate the refresh token on the server (bounded timeout). */
export async function logout(): Promise<void> {
  const token = getAccessToken();
  clearSession();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    await fetch(`${API_BASE_URL}/auth/logout`, {
      method: 'POST',
      credentials: 'include',
      keepalive: true,
      signal: controller.signal,
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
  } catch {
    // Already signed out locally even if the API is slow or unreachable
  } finally {
    clearTimeout(timer);
  }
}

export function loginRedirectUrl(currentPath?: string): string {
  const path =
    currentPath ?? (isBrowser() ? window.location.pathname + window.location.search : '');
  return path && path !== '/' && !path.startsWith('/login')
    ? `/login?next=${encodeURIComponent(path)}`
    : '/login';
}
