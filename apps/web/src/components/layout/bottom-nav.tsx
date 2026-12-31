'use client';

import Link from 'next/link';
import { UserRound } from 'lucide-react';
import { activeNavItem } from '@/lib/breadcrumbs';
import { cn } from '@/lib/utils';
import type { NavItem } from '@/types/navigation';
import { NavIconGlyph } from './sidebar';

/** Screens in the tab bar besides Profile, which is always last */
const MAX_TABS = 4;

/**
 * Screens for the phone tab bar: the flagged ones (or the first ones), at most four.
 * Profile is added after them; everything else is in the menu (top right).
 */
export function bottomTabs(nav: NavItem[], profileHref?: string): NavItem[] {
  const candidates = nav.filter((item) => item.href !== profileHref);
  const flagged = candidates.filter((item) => item.tab);
  return (flagged.length > 0 ? flagged : candidates).slice(0, MAX_TABS);
}

interface BottomNavProps {
  nav: NavItem[];
  pathname: string;
  /** The role's profile page (students); without one, Profile opens the account panel */
  profileHref?: string;
  onProfile: () => void;
}

/** Phone and tablet tab bar (TAXBROS mobile design: Home · Courses · Check in · Tests · Profile). */
export function BottomNav({ nav, pathname, profileHref, onProfile }: BottomNavProps) {
  const tabs = bottomTabs(nav, profileHref);
  const active = activeNavItem(nav, pathname);
  const profileActive =
    !!profileHref && (pathname === profileHref || pathname.startsWith(`${profileHref}/`));

  const itemClass = (isActive: boolean) =>
    cn(
      'flex min-h-14 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors',
      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand',
      isActive ? 'text-brand-strong' : 'text-slate-500 hover:text-slate-800'
    );
  const iconWrap = (isActive: boolean) =>
    cn(
      'flex h-7 w-12 items-center justify-center rounded-full transition-colors',
      isActive && 'bg-brand-soft'
    );

  const profileContent = (
    <>
      <span className={iconWrap(profileActive)}>
        <UserRound className="h-5 w-5" aria-hidden="true" />
      </span>
      Profile
    </>
  );

  return (
    <nav
      aria-label="Quick navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgba(15,23,42,0.06)] backdrop-blur lg:hidden"
    >
      <ul className="mx-auto flex max-w-xl">
        {tabs.map((item) => {
          const isActive = item === active && !profileActive;
          return (
            <li key={item.href} className="flex flex-1">
              <Link
                href={item.href}
                prefetch={false}
                aria-current={isActive ? 'page' : undefined}
                className={itemClass(isActive)}
              >
                <span className={iconWrap(isActive)}>
                  <NavIconGlyph icon={item.icon} className="h-5 w-5" />
                </span>
                <span className="max-w-full truncate px-1">{item.tabLabel ?? item.label}</span>
              </Link>
            </li>
          );
        })}
        <li className="flex flex-1">
          {profileHref ? (
            <Link
              href={profileHref}
              prefetch={false}
              aria-current={profileActive ? 'page' : undefined}
              className={itemClass(profileActive)}
            >
              {profileContent}
            </Link>
          ) : (
            <button
              type="button"
              onClick={onProfile}
              aria-haspopup="dialog"
              className={itemClass(false)}
            >
              {profileContent}
            </button>
          )}
        </li>
      </ul>
    </nav>
  );
}
