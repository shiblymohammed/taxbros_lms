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
  QrCode,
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
  'check-in': QrCode,
  'staff-attendance': UserCheck,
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
 * Deep brand-teal panel: logo and TAXBROS at the top, rounded menu entries with the current page
 * filled in logo orange, and an account card at the bottom that opens a small menu upwards.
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
    <div className="relative flex h-full flex-col bg-[#072a33] text-white">
      <div
        className={cn(
          'flex h-16 shrink-0 items-center',
          collapsed ? 'justify-center px-2' : 'px-5'
        )}
      >
        <Link
          href={nav[0]?.href ?? '/'}
          onClick={onNavigate}
          className="flex items-center gap-3 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flame/70"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white shadow-lg shadow-black/20">
            <Image
              src="/logo-mark.webp"
              alt=""
              width={30}
              height={27}
              priority
              unoptimized
              className="h-6 w-auto"
            />
          </span>
          {!collapsed && (
            <span className="leading-tight">
              <span className="block font-display text-lg font-extrabold tracking-wide text-white">
                TAXBROS
              </span>
              <span className="block text-[11px] font-medium uppercase tracking-[0.14em] text-flame">
                {roleLabel}
              </span>
            </span>
          )}
          {collapsed && <span className="sr-only">TAXBROS {roleLabel}</span>}
        </Link>
      </div>

      {onToggleCollapsed && (
        <button
          type="button"
          onClick={onToggleCollapsed}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand menu' : 'Collapse menu'}
          className="absolute -right-3 top-[1.375rem] z-10 flex h-6 w-6 items-center justify-center rounded-full bg-flame text-[#0b3b47] shadow-md shadow-black/30 ring-4 ring-[#072a33] transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-white/70"
        >
          {collapsed ? (
            <ChevronsRight className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronsLeft className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
      )}

      <nav aria-label="Main" className="sidebar-scroll flex-1 overflow-y-auto px-3 pb-2 pt-1">
        {groupNav(menu).map(({ group, items }) => (
          <div key={group ?? 'main'} className="mb-2 last:mb-0">
            {group && !collapsed && (
              <p className="mb-1 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/35">
                {group}
              </p>
            )}
            {group && collapsed && (
              <div className="mx-3 mb-1.5 border-t border-white/10" aria-hidden="true" />
            )}
            <ul className="space-y-0.5">
              {items.map((item) => {
                const Icon = item.icon ? ICONS[item.icon] : ClipboardList;
                const isActive = item === active;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={isActive ? 'page' : undefined}
                      title={collapsed ? item.label : undefined}
                      className={cn(
                        'group relative flex min-h-[34px] items-center gap-2.5 rounded-[10px] px-3 text-[13px] font-medium transition-colors duration-150',
                        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flame/70',
                        collapsed && 'justify-center px-0',
                        isActive
                          ? 'bg-flame font-semibold text-[#0b3b47] shadow-md shadow-flame/20'
                          : 'text-white/70 hover:bg-white/[0.07] hover:text-white'
                      )}
                    >
                      <Icon
                        className={cn(
                          'h-4 w-4 shrink-0 transition-colors',
                          isActive ? 'text-[#0b3b47]' : 'text-white/55 group-hover:text-white'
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

      <div className="shrink-0 border-t border-white/[0.06] p-3">
        {user && onSignOut && (
          <SidebarAccount
            user={user}
            collapsed={collapsed}
            signingOut={signingOut}
            onSignOut={onSignOut}
            onNavigate={onNavigate}
          />
        )}
      </div>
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
            'tb-pop absolute bottom-full z-50 mb-2 overflow-hidden rounded-2xl bg-white py-1 text-slate-700 shadow-2xl shadow-black/30',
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
            onClick={onSignOut}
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
          'flex w-full items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.05] text-left transition-colors hover:bg-white/[0.09]',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flame/70',
          collapsed ? 'justify-center p-1' : 'p-2'
        )}
      >
        <span className="relative shrink-0">
          <span
            className="flex h-9 w-9 select-none items-center justify-center rounded-full bg-gradient-to-br from-flame to-[#d9731a] text-sm font-bold text-[#0b3b47] ring-2 ring-white/15"
            aria-hidden="true"
          >
            {userInitials(user)}
          </span>
          <span
            className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-[#072a33]"
            aria-hidden="true"
          />
        </span>
        {!collapsed && (
          <>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate text-sm font-semibold text-white">{name}</span>
              <span className="mt-0.5 flex items-center gap-1.5 text-xs text-white/55">
                <span className="truncate">{roleName}</span>
                <span aria-hidden="true">·</span>
                <span className="text-emerald-300">Active</span>
              </span>
            </span>
            <ChevronsUpDown className="h-4 w-4 shrink-0 text-white/45" aria-hidden="true" />
          </>
        )}
      </button>
    </div>
  );
}
