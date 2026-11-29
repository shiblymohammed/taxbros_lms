import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ADMIN_NAV, STUDENT_NAV } from '@/config/navigation';
import { staffNav } from '@/lib/staff-access';
import { BottomNav, bottomTabs } from './bottom-nav';

describe('bottomTabs (phone tab bar)', () => {
  it('shows the four flagged student screens; Profile comes after them, not twice', () => {
    const tabs = bottomTabs(STUDENT_NAV, '/student/profile');
    expect(tabs.map((t) => t.tabLabel ?? t.label)).toEqual([
      'Home',
      'Courses',
      'Check in',
      'Tests',
    ]);
  });

  it('shows the four flagged admin screens', () => {
    const tabs = bottomTabs(ADMIN_NAV);
    expect(tabs.map((t) => t.tabLabel ?? t.label)).toEqual([
      'Home',
      'Users',
      'Courses',
      'Attendance',
    ]);
  });

  it('falls back to the first entries for long staff menus', () => {
    const nav = staffNav([
      'MANAGE_STUDENTS',
      'MANAGE_CLASSES',
      'MANAGE_COURSES',
      'MANAGE_LABS',
      'VIEW_REPORTS',
    ]);
    expect(bottomTabs(nav)).toHaveLength(4);
  });
});

describe('BottomNav', () => {
  it('ends with Profile, a link to the student profile page, and has no More', () => {
    render(
      <BottomNav
        nav={STUDENT_NAV}
        pathname="/student/profile"
        profileHref="/student/profile"
        onProfile={vi.fn()}
      />
    );
    const profile = screen.getByRole('link', { name: 'Profile' });
    expect(profile).toHaveAttribute('href', '/student/profile');
    expect(profile).toHaveAttribute('aria-current', 'page');
    expect(screen.queryByText('More')).not.toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(5);
  });

  it('opens the account panel from Profile when the role has no profile page', () => {
    const onProfile = vi.fn();
    render(<BottomNav nav={ADMIN_NAV} pathname="/admin/dashboard" onProfile={onProfile} />);
    fireEvent.click(screen.getByRole('button', { name: 'Profile' }));
    expect(onProfile).toHaveBeenCalled();
  });
});
