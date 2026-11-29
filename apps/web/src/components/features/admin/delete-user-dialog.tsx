'use client';

import { useState } from 'react';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useToast } from '@/hooks/use-toast';
import { usersApi } from '@/lib/admin-api';
import { getApiErrorMessage } from '@/lib/lab-validation';

export interface DeletableUser {
  /** User account id */
  id: string;
  name: string;
  role: 'STUDENT' | 'STAFF';
}

const REMOVES: Record<DeletableUser['role'], string[]> = {
  STUDENT: [
    'Their sign-in account and student profile',
    'Course enrolments and lesson progress',
    'Quiz attempts and practice-lab work',
    'Class memberships and attendance history',
  ],
  STAFF: [
    'Their sign-in account and staff profile',
    'Their permissions and the classes they teach',
    'Their own attendance history',
  ],
};

/**
 * Confirms and performs a permanent delete of a student or staff account. The person's name must
 * be typed to unlock the button, and Deactivate is suggested as the reversible alternative.
 */
export function DeleteUserDialog({
  user,
  onClose,
  onDeleted,
}: {
  user: DeletableUser | null;
  onClose: () => void;
  onDeleted: (user: DeletableUser) => void;
}) {
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);

  const remove = async () => {
    if (!user) return;
    setBusy(true);
    try {
      await usersApi.remove(user.id);
      toast({
        title: `${user.role === 'STUDENT' ? 'Student' : 'Staff member'} deleted`,
        description: `${user.name} has been removed.`,
      });
      onDeleted(user);
    } catch (err) {
      toast({ variant: 'destructive', title: 'Not deleted', description: getApiErrorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  const kind = user?.role === 'STAFF' ? 'staff member' : 'student';

  return (
    <ConfirmDialog
      open={!!user}
      title={`Delete ${kind}?`}
      description={
        user ? (
          <>
            <span className="font-medium text-slate-900">{user.name}</span> will be removed
            permanently. This can&apos;t be undone.
          </>
        ) : (
          ''
        )
      }
      confirmLabel={`Delete ${kind}`}
      busyLabel="Deleting…"
      destructive
      busy={busy}
      requireText={user?.name}
      onConfirm={remove}
      onCancel={onClose}
    >
      {user && (
        <div className="space-y-3 text-sm">
          <div className="rounded-lg border border-red-100 bg-red-50/60 p-3">
            <p className="mb-1.5 font-medium text-red-800">This also deletes:</p>
            <ul className="list-disc space-y-0.5 pl-5 text-red-700">
              {REMOVES[user.role].map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <p className="text-slate-600">
            Only want to stop them signing in? Use <span className="font-medium">Deactivate</span>{' '}
            instead: it keeps their records and can be reversed.
          </p>
        </div>
      )}
    </ConfirmDialog>
  );
}
