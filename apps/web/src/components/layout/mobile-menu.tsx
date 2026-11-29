'use client';

import { createContext, useContext } from 'react';
import { Menu } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Opens the slide-in menu on phones and tablets (provided by AppShell). */
export const MobileMenuContext = createContext<(() => void) | null>(null);

/**
 * The menu button at the top right on phones and tablets (where the sidebar is hidden).
 * Screens with their own phone header (student Home, My Courses, Tests) place it there.
 */
export function MobileMenuButton({
  className,
  framed = false,
}: {
  className?: string;
  framed?: boolean;
}) {
  const openMenu = useContext(MobileMenuContext);
  if (!openMenu) return null;
  return (
    <button
      type="button"
      onClick={openMenu}
      aria-label="Open menu"
      aria-controls="mobile-sidebar"
      aria-haspopup="dialog"
      className={cn(
        'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand lg:hidden',
        framed && 'bg-white shadow-sm ring-1 ring-border',
        className
      )}
    >
      <Menu className="h-5 w-5" aria-hidden="true" />
    </button>
  );
}
