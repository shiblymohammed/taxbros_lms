import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ConfirmDialog } from './confirm-dialog';
import { userDisplayName, userInitials } from '@/lib/auth';

describe('ConfirmDialog with requireText (permanent deletes)', () => {
  const setup = () => {
    const onConfirm = vi.fn();
    render(
      <ConfirmDialog
        open
        title="Delete student?"
        description="Diya Thomas will be removed permanently."
        confirmLabel="Delete student"
        destructive
        requireText="Diya Thomas"
        onConfirm={onConfirm}
        onCancel={vi.fn()}
      />
    );
    return {
      onConfirm,
      button: screen.getByRole('button', { name: 'Delete student' }),
      input: screen.getByRole('textbox'),
    };
  };

  it('keeps the button locked until the name is typed', () => {
    const { button, input, onConfirm } = setup();
    expect(button).toBeDisabled();

    fireEvent.change(input, { target: { value: 'Diya' } });
    expect(button).toBeDisabled();

    // Case and surrounding spaces don't matter
    fireEvent.change(input, { target: { value: '  diya thomas ' } });
    expect(button).toBeEnabled();
    fireEvent.click(button);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});

describe('signed-in identity', () => {
  it('shows the profile name and its initials', () => {
    const user = { email: 'staff1@taxbros.test', firstName: 'Anita', lastName: 'Menon' };
    expect(userDisplayName(user)).toBe('Anita Menon');
    expect(userInitials(user)).toBe('AM');
  });

  it('falls back to a readable name from the email for accounts without a profile', () => {
    const admin = { email: 'super.admin@taxbros.test' };
    expect(userDisplayName(admin)).toBe('Super Admin');
    expect(userInitials(admin)).toBe('SA');
  });
});
