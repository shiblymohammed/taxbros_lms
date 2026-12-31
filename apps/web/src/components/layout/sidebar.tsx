'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  Activity,
  BadgeCheck,
  Building2,
  ClipboardCheck,
  Network,
  LogIn,
  UserSearch,
  BarChart3,
  BookOpen,
  CalendarCheck,
  ChevronsLeft,
  ChevronsRight,
  ChevronsUpDown,
  ClipboardList,
  FlaskConical,
  LayoutDashboard,
  ListChecks,
  LogOut,
  School,
  Settings,
  UserRound,
  UserCheck,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { activeNavItem } from '@/lib/breadcrumbs';
import { userDisplayName, userInitials, type SessionUser } from '@/lib/auth';
import { cn } from '@/lib/utils';
import { InlineWave } from '@/components/ui/wave-loader';
import type { NavIcon, NavItem } from '@/types/navigation';
import { ROLE_NAMES, accountLinks } from './user-menu';

export { activeNavItem };

const ICONS: Record<NavIcon, LucideIcon> = {
  dashboard: LayoutDashboard,
  users: Users,
  classes: School,
  courses: BookOpen,
  quizzes: ListChecks,
  labs: FlaskConical,
  register: CalendarCheck,
  tracker: Activity,
  'check-in': LogIn,
  'staff-attendance': UserCheck,
  records: UserSearch,
  reports: BarChart3,
  settings: Settings,
  profile: UserRound,
  tasks: ClipboardCheck,
  approvals: BadgeCheck,
  departments: Building2,
  supervision: Network,
};

/** Icon for a menu entry (a generic list icon when it has none). */
export function NavIconGlyph({ icon, className }: { icon?: NavIcon; className?: string }) {
  const Icon = icon ? ICONS[icon] : ClipboardList;
  return <Icon className={className} aria-hidden="true" />;
}

/** Groups menu items under their headings, in the order each heading first appears. */
export function groupNav(nav: NavItem[]): Array<{ group?: string; items: NavItem[] }> {
  const groups: Array<{ group?: string; items: NavItem[] }> = [];
  for (const item of nav) {
    const existing = groups.find((g) => g.group === item.group);
    if (existing) existing.items.push(item);
    else groups.push({ group: item.group, items: [item] });
  }
  return groups;
}

interface SidebarProps {
  nav: NavItem[];
  pathname: string;
  roleLabel: string;
  /** Signed-in person, shown on the account card at the bottom */
  user?: SessionUser;
  signingOut?: boolean;
  onSignOut?: () => void;
  /** Desktop: icons only */
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
  /** Called after a link is chosen (closes the mobile drawer) */
  onNavigate?: () => void;
}

/**
 * Role-based navigation menu (design.md: Layout Components → Sidebar).
 * Teal gradient panel (the look on main and feat/gst-practice-portal): logo and TAXBROS at the
 * top, the current page as a white pill, then the account card and the collapse button.
 */
export function Sidebar({
  nav,
  pathname,
  roleLabel,
  user,
  signingOut = false,
  onSignOut,
  collapsed = false,
  onToggleCollapsed,
  onNavigate,
}: SidebarProps) {
  const active = activeNavItem(nav, pathname);
  // Entries such as Settings live in the top bar instead
  const menu = nav.filter((item) => !item.topbar);

  return (
    <div className="flex h-full flex-col bg-sidebar bg-gradient-to-b from-[#0f4c5c] to-[#0a3440] text-sidebar-foreground">
      <div
        className={cn(
          'flex h-16 shrink-0 items-center gap-3 border-b border-sidebar-border',
          collapsed ? 'justify-center px-2' : 'px-5'
        )}
      >
        <Link
          href={nav[0]?.href ?? '/'}
          prefetch={false}
          onClick={onNavigate}
          className="flex items-center gap-3 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/95">
            <Image
              src="/logo-mark.webp"
              alt=""
              width={28}
              height={25}
              priority
              unoptimized
              className="h-6 w-auto"
            />
          </span>
          {!collapsed && (
            <span className="leading-tight">
              <span className="block text-sm font-bold tracking-wide text-white">TAXBROS</span>
              <span className="block text-xs text-sidebar-muted">{roleLabel}</span>
            </span>
          )}
          {collapsed && <span className="sr-only">TAXBROS {roleLabel}</span>}
        </Link>
      </div>

      <nav aria-label="Main" className="sidebar-scroll flex-1 overflow-y-auto px-3 py-4">
        {groupNav(menu).map(({ group, items }) => (
          <div key={group ?? 'main'} className="mb-5 last:mb-0">
            {group && !collapsed && (
              <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-sidebar-muted">
                {group}
              </p>
            )}
            {group && collapsed && (
              <div className="mx-3 mb-2 border-t border-sidebar-border" aria-hidden="true" />
            )}
            <ul className="space-y-0.5">
              {items.map((item) => {
                const Icon = item.icon ? ICONS[item.icon] : ClipboardList;
                const isActive = item === active;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      prefetch={false}
                      onClick={onNavigate}
                      aria-current={isActive ? 'page' : undefined}
                      title={collapsed ? item.label : undefined}
                      className={cn(
                        'group relative flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors',
                        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60',
                        collapsed && 'justify-center px-0',
                        isActive
                          ? 'bg-white text-brand-strong shadow-sm'
                          : 'hover:bg-white/10 hover:text-white'
                      )}
                    >
                      <Icon
                        className={cn(
                          'h-[18px] w-[18px] shrink-0',
                          isActive ? 'text-brand' : 'text-sidebar-muted group-hover:text-white'
                        )}
                        aria-hidden="true"
                      />
                      <span className={cn('truncate', collapsed && 'sr-only')}>{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {((user && onSignOut) || onToggleCollapsed) && (
        <div className="shrink-0 space-y-1 border-t border-sidebar-border p-3">
          {user && onSignOut && (
            <SidebarAccount
              user={user}
              collapsed={collapsed}
              signingOut={signingOut}
              onSignOut={onSignOut}
              onNavigate={onNavigate}
            />
          )}
          {onToggleCollapsed && (
            <button
              type="button"
              onClick={onToggleCollapsed}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className={cn(
                'flex min-h-10 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium text-sidebar-muted transition-colors hover:bg-white/10 hover:text-white',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60',
                collapsed && 'justify-center px-0'
              )}
            >
              {collapsed ? (
                <ChevronsRight className="h-[18px] w-[18px]" aria-hidden="true" />
              ) : (
                <ChevronsLeft className="h-[18px] w-[18px]" aria-hidden="true" />
              )}
              {!collapsed && 'Collapse'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** Account card at the foot of the sidebar: who is signed in; opens their account links and sign out. */
function SidebarAccount({
  user,
  collapsed,
  signingOut,
  onSignOut,
  onNavigate,
}: {
  user: SessionUser;
  collapsed: boolean;
  signingOut: boolean;
  onSignOut: () => void;
  onNavigate?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const name = userDisplayName(user);
  const roleName = ROLE_NAMES[user.role] ?? user.role;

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
      {open && (
        <div
          role="menu"
          className={cn(
            'absolute bottom-full z-50 mb-2 overflow-hidden rounded-xl border bg-white py-1 text-slate-700 shadow-lg',
            collapsed ? 'left-0 w-60' : 'inset-x-0'
          )}
        >
          <div className="border-b px-4 py-3">
            <p className="truncate text-sm font-semibold text-slate-900">{name}</p>
            <p className="truncate text-xs text-slate-500" title={user.email}>
              {user.email}
            </p>
          </div>
          {accountLinks(user).map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onNavigate?.();
              }}
              className="flex min-h-10 items-center gap-2.5 px-4 text-sm hover:bg-slate-50 focus-visible:bg-slate-50 focus-visible:outline-none"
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
            className="flex min-h-10 w-full items-center gap-2.5 border-t px-4 text-sm font-medium text-red-600 hover:bg-red-50 focus-visible:bg-red-50 focus-visible:outline-none disabled:opacity-60"
          >
            {signingOut ? <InlineWave /> : <LogOut className="h-4 w-4" aria-hidden="true" />}
            {signingOut ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      )}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Account: ${name}, ${roleName}`}
        title={collapsed ? name : undefined}
        className={cn(
          'flex w-full items-center gap-3 rounded-lg text-left transition-colors hover:bg-white/10',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60',
          collapsed ? 'justify-center p-1' : 'p-2'
        )}
      >
        <span className="relative shrink-0">
          <span
            className="flex h-9 w-9 select-none items-center justify-center rounded-full bg-white/95 text-xs font-semibold text-brand-strong"
            aria-hidden="true"
          >
            {userInitials(user)}
          </span>
          <span
            className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-[#0a3440]"
            aria-hidden="true"
          />
        </span>
        {!collapsed && (
          <>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate text-sm font-semibold text-white">{name}</span>
              <span className="mt-0.5 flex items-center gap-1.5 text-xs text-sidebar-muted">
                <span className="truncate">{roleName}</span>
                <span aria-hidden="true">·</span>
                <span className="text-emerald-300">Active</span>
              </span>
            </span>
            <ChevronsUpDown className="h-4 w-4 shrink-0 text-sidebar-muted" aria-hidden="true" />
          </>
        )}
      </button>
    </div>
  );
}
