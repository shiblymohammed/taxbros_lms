'use client';

import { usePathname } from 'next/navigation';

/**
 * Where "Back to labs" goes from a lab: the admin Labs page when an administrator is previewing
 * the lab (under /admin/labs/preview), otherwise the student Practice Labs page.
 */
export function useLabsHome(): string {
  const pathname = usePathname() ?? '';
  return pathname.startsWith('/admin/') ? '/admin/labs' : '/student/labs';
}
