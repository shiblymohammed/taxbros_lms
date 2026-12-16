'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import * as SheetPrimitive from '@radix-ui/react-dialog';
import {
  CalendarCheck,
  ChevronDown,
  KeyRound,
  LogOut,
  UserRound,
  type LucideIcon,
} from 'lucide-react';
import { isStaffLike, userDisplayName, userInitials, type SessionUser } from '@/lib/auth';
import { cn } from '@/lib/utils';
import { InlineWave } from '@/components/ui/wave-loader';

/** Role names in the account menu, as before the 29 Nov redesign */
const ROLE_LONG: Record<string, string> = {
  SUPER_ADMIN: 'Super administrator',
  ADMINISTRATOR: 'Administrator',
  MANAGER: 'Manager',
  STAFF: 'Staff',
  STUDENT: 'Student',
};

/** Short role names for the badge next to the signed-in person's name */
export const ROLE_NAMES: Record<string, string> = {
  SUPER_ADMIN: 'Super Admin',
  ADMINISTRATOR: 'Admin',
  MANAGER: 'Manager',
  STAFF: 'Staff',
  STUDENT: 'Student',
};

const ROLE_BADGE: Record<string, string> = {
  SUPER_ADMIN: 'bg-flame/15 text-[#a8560c] ring-flame/30',
  ADMINISTRATOR: 'bg-brand-soft text-brand-strong ring-brand/25',
  MANAGER: 'bg-violet-50 text-violet-700 ring-violet-600/20',
  STAFF: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  STUDENT: 'bg-sky-50 text-sky-700 ring-sky-600/20',
};

/** Kept for callers that only have an email */
export function initials(email: string) {
  return userInitials({ email });
}

interface UserMenuProps {
  user: SessionUser;
  signingOut: boolean;
  onSignOut: () => void;
}

export function RoleBadge({ role, className }: { role: string; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold leading-4 ring-1 ring-inset',
        ROLE_BADGE[role] ?? 'bg-slate-100 text-slate-700 ring-slate-300',
        className
      )}
    >
      {ROLE_NAMES[role] ?? role}
    </span>
  );
}

export function UserAvatar({ user, size = 'md' }: { user: SessionUser; size?: 'md' | 'lg' }) {
  return (
    <span
      className={cn(
        'flex shrink-0 select-none items-center justify-center rounded-full bg-gradient-to-br from-brand to-brand-strong font-semibold text-white shadow-sm ring-2 ring-white',
        size === 'lg' ? 'h-12 w-12 text-base' : 'h-9 w-9 text-xs'
      )}
      aria-hidden="true"
    >
      {userInitials(user)}
    </span>
  );
}

/** The links an account menu offers for this person */
export function accountLinks(
  user: SessionUser
): Array<{ href: string; label: string; icon: LucideIcon }> {
  return [
    ...(user.role === 'STUDENT'
      ? [{ href: '/student/profile', label: 'My profile', icon: UserRound }]
      : []),
    ...(isStaffLike(user.role)
      ? [{ href: '/staff/check-in', label: 'My attendance', icon: CalendarCheck }]
      : []),
    { href: '/change-password', label: 'Change password', icon: KeyRound },
  ];
}

/** Name, role badge and job title: the identity block shared by the menu and the phone sheet */
function Identity({ user, showEmail }: { user: SessionUser; showEmail?: boolean }) {
  return (
    <span className="min-w-0">
      <span className="block truncate text-sm font-semibold text-slate-900">
        {userDisplayName(user)}
      </span>
      <span className="mt-0.5 flex flex-wrap items-center gap-1.5">
        <RoleBadge role={user.role} />
        {user.designation && (
          <span className="truncate text-xs text-slate-500">{user.designation}</span>
        )}
      </span>
      {showEmail && (
        <span className="mt-1 block truncate text-xs text-slate-500" title={user.email}>
          {user.email}
        </span>
      )}
    </span>
  );
}

/** Account menu in the top bar: who is signed in, their account links, sign out. */
export function UserMenu({ user, signingOut, onSignOut }: UserMenuProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const roleName = ROLE_LONG[user.role] ?? user.role;
  const name = userDisplayName(user);

  // Ensure popover closes when Next.js 16 Activity hides/reactivates this layout (e.g. logout -> re-login)
  useEffect(() => {
    setOpen(false);
    return () => setOpen(false);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Account menu"
        className="flex min-h-10 items-center gap-2.5 rounded-lg px-1.5 py-1 text-left transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand sm:pr-2.5"
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-soft text-xs font-semibold text-brand-strong ring-1 ring-brand/20">
          {userInitials(user)}
        </span>
        <span className="hidden min-w-0 leading-tight sm:block">
          <span className="block max-w-[11rem] truncate text-sm font-medium text-slate-900">
            {name}
          </span>
          <span className="block text-xs text-slate-500">{roleName}</span>
        </span>
        <ChevronDown
          className={cn(
            'hidden h-4 w-4 text-slate-400 transition-transform sm:block',
            open && 'rotate-180'
          )}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-2 w-64 overflow-hidden rounded-xl border bg-white py-1 shadow-lg"
        >
          <div className="border-b px-4 py-3">
            <p className="truncate text-sm font-medium text-slate-900">{name}</p>
            <p className="truncate text-xs text-slate-500" title={user.email}>
              {user.email}
            </p>
            <p className="text-xs text-slate-500">{roleName}</p>
          </div>
          {accountLinks(user).map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex min-h-10 items-center gap-2.5 px-4 text-sm text-slate-700 hover:bg-slate-50"
            >
              <Icon className="h-4 w-4 text-slate-400" aria-hidden="true" /> {label}
            </Link>
          ))}
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onSignOut();
            }}
            disabled={signingOut}
            className="flex min-h-10 w-full items-center gap-2.5 px-4 text-sm text-red-600 hover:bg-red-50 disabled:opacity-50"
          >
            {signingOut ? <InlineWave /> : <LogOut className="h-4 w-4" aria-hidden="true" />} Sign
            out
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * Account panel on phones and tablets for administrators and staff (students have a Profile page):
 * opened from the Profile tab of the bottom bar. Same actions as the account menu.
 */
export function AccountSheet({
  user,
  open,
  onOpenChange,
  signingOut,
  onSignOut,
}: UserMenuProps & { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <SheetPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <SheetPrimitive.Portal>
        <SheetPrimitive.Overlay className="fixed inset-0 z-50 bg-slate-950/50 lg:hidden" />
        <SheetPrimitive.Content className="fixed inset-x-0 bottom-0 z-50 rounded-t-2xl bg-white px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-3 shadow-2xl focus:outline-none lg:hidden">
          <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-slate-200" aria-hidden="true" />
          <SheetPrimitive.Title className="text-base font-semibold text-slate-900">
            Your account
          </SheetPrimitive.Title>
          <SheetPrimitive.Description className="sr-only">
            Who is signed in, change password or sign out
          </SheetPrimitive.Description>
          <div className="mt-3 flex items-center gap-3 rounded-xl bg-gradient-to-br from-brand-soft/70 to-slate-50 p-3">
            <UserAvatar user={user} size="lg" />
            <Identity user={user} showEmail />
          </div>
          <div className="mt-3 space-y-2">
            {accountLinks(user).map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                onClick={() => onOpenChange(false)}
                className="flex min-h-12 items-center gap-3 rounded-xl px-3 text-sm font-medium text-slate-800 ring-1 ring-border hover:bg-slate-50"
              >
                <Icon className="h-4 w-4 text-slate-500" aria-hidden="true" /> {label}
              </Link>
            ))}
            <button
              type="button"
              onClick={onSignOut}
              disabled={signingOut}
              className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-red-700 ring-1 ring-red-200 hover:bg-red-50 disabled:opacity-60"
            >
              {signingOut ? <InlineWave /> : <LogOut className="h-4 w-4" aria-hidden="true" />}
              {signingOut ? 'Signing out…' : 'Sign out'}
            </button>
          </div>
        </SheetPrimitive.Content>
      </SheetPrimitive.Portal>
    </SheetPrimitive.Root>
  );
}
