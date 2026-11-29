'use client';

import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { staffApi, type StaffMember } from '@/lib/api';
import { classesAdminApi, type ClassSummary } from '@/lib/admin-api';
import { getApiErrorMessage } from '@/lib/lab-validation';
import { InlineWave, WaveLoader } from '@/components/ui/wave-loader';

/**
 * Choose who teaches a class. Teachers take the class's attendance (register, QR check-in, reports);
 * other staff can't. Administrators can always take any class's attendance.
 */
export function ClassTeachersDialog({
  cls,
  onClose,
  onSaved,
}: {
  cls: ClassSummary | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  return (
    <Dialog open={!!cls} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md">
        {cls && <TeachersForm key={cls.id} cls={cls} onClose={onClose} onSaved={onSaved} />}
      </DialogContent>
    </Dialog>
  );
}

function TeachersForm({
  cls,
  onClose,
  onSaved,
}: {
  cls: ClassSummary;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { toast } = useToast();
  const [staff, setStaff] = useState<StaffMember[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [chosen, setChosen] = useState<Set<string>>(
    () => new Set((cls.teachers ?? []).map((t) => t.staff.id))
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    staffApi
      .getAllStaff({ limit: 100 })
      .then((res) => !cancelled && setStaff(res.data.filter((s) => s.user.status === 'ACTIVE')))
      .catch((err) => !cancelled && setLoadError(getApiErrorMessage(err, 'Could not load staff')));
    return () => {
      cancelled = true;
    };
  }, []);

  const toggle = (id: string) =>
    setChosen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const save = async () => {
    setSaving(true);
    try {
      await classesAdminApi.setTeachers(cls.id, [...chosen]);
      toast({ title: 'Teachers saved', description: cls.name });
      onSaved();
      onClose();
    } catch (err) {
      toast({ variant: 'destructive', title: 'Not saved', description: getApiErrorMessage(err) });
      setSaving(false);
    }
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>Teachers of {cls.name}</DialogTitle>
        <DialogDescription>
          Teachers take this class&apos;s attendance and see its reports. Other staff can&apos;t;
          administrators always can.
        </DialogDescription>
      </DialogHeader>
      {loadError ? (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {loadError}
        </p>
      ) : !staff ? (
        <div className="flex justify-center py-6">
          <WaveLoader size="sm" />
        </div>
      ) : staff.length === 0 ? (
        <p className="text-sm text-gray-500">
          No active staff accounts yet. Add staff in Users first.
        </p>
      ) : (
        <ul className="max-h-[50vh] divide-y overflow-y-auto rounded-lg border">
          {staff.map((s) => (
            <li key={s.id}>
              <label className="flex min-h-12 cursor-pointer items-center gap-3 px-3 py-2 hover:bg-gray-50">
                <input
                  type="checkbox"
                  className="h-5 w-5 shrink-0 accent-[var(--color-brand-strong)]"
                  checked={chosen.has(s.id)}
                  onChange={() => toggle(s.id)}
                  disabled={saving}
                />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-gray-900">
                    {s.firstName} {s.lastName}
                  </span>
                  <span className="block truncate text-xs text-gray-500">
                    {[s.designation, s.department].filter(Boolean).join(' · ')}
                  </span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      )}
      <DialogFooter className="gap-2 sm:gap-0">
        <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button type="button" onClick={save} disabled={saving || !staff} className="gap-2">
          {saving && <InlineWave />}
          Save teachers
        </Button>
      </DialogFooter>
    </>
  );
}
