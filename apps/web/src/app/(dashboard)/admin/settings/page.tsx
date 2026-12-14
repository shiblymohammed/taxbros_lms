'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { DatabaseBackup, Download, Save, Trash2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { getStoredUser } from '@/lib/auth';
import {
  ATTENDANCE_SETTING_KEYS,
  WORK_TRACKER_SETTING_KEYS,
  settingsApi,
  timezoneOptions,
  type InstituteSetting,
  type SettingKey,
} from '@/lib/admin-api';
import { selfAttendanceApi } from '@/lib/self-attendance';
import { formatDateTime, resetInstituteTimezone } from '@/lib/institute-time';
import { getApiErrorMessage } from '@/lib/lab-validation';
import { InlineWave, WaveLoader } from '@/components/ui/wave-loader';

/** Institute settings (R6): timezone and name, with who changed them last. */
export default function SettingsPage() {
  const { toast } = useToast();
  const [settings, setSettings] = useState<InstituteSetting[] | null>(null);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<SettingKey | null>(null);
  const [errors, setErrors] = useState<Partial<Record<SettingKey, string>>>({});
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);

  // Super Admin backup, restore & demo cleanup state
  const restoreInputRef = useRef<HTMLInputElement>(null);
  const [backingUp, setBackingUp] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [cleaningDemo, setCleaningDemo] = useState(false);
  const [cleanupDialogOpen, setCleanupDialogOpen] = useState(false);
  const [pendingRestore, setPendingRestore] = useState<{
    fileName: string;
    exportedAt?: string;
    counts?: Record<string, number>;
    payload: unknown;
  } | null>(null);

  useEffect(() => {
    setIsSuperAdmin(getStoredUser()?.role === 'SUPER_ADMIN');
  }, []);

  const handleDownloadBackup = async () => {
    setBackingUp(true);
    try {
      await settingsApi.downloadBackup();
      toast({
        title: 'Backup downloaded',
        description: 'Full database snapshot (.json) saved to your device.',
      });
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Backup failed',
        description: getApiErrorMessage(err),
      });
    } finally {
      setBackingUp(false);
    }
  };

  const handleSelectRestoreFile = async (file: File | undefined) => {
    if (restoreInputRef.current) restoreInputRef.current.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (parsed?.format !== 'taxbros-lms-backup' || !Array.isArray(parsed?.data?.users)) {
        toast({
          variant: 'destructive',
          title: 'Invalid backup file',
          description: 'Select a valid .json backup downloaded from TAXBROS LMS.',
        });
        return;
      }
      setPendingRestore({
        fileName: file.name,
        exportedAt: parsed.exportedAt,
        counts: parsed.counts,
        payload: parsed,
      });
    } catch {
      toast({
        variant: 'destructive',
        title: 'Could not read file',
        description: 'The selected file is not valid JSON.',
      });
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingRestore) return;
    setRestoring(true);
    try {
      const res = await settingsApi.restoreBackup(pendingRestore.payload);
      setPendingRestore(null);
      toast({
        title: 'Database restored',
        description: `Restored ${res.counts.users ?? 0} users, ${res.counts.classes ?? 0} classes, ${res.counts.courses ?? 0} courses, and ${res.counts.workTasks ?? 0} work tasks.`,
      });
      // Reload settings in case they changed in the backup
      const all = await settingsApi.list();
      setSettings(all);
      setDraft(Object.fromEntries(all.map((s) => [s.key, s.value])));
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Restore failed',
        description: getApiErrorMessage(err),
      });
    } finally {
      setRestoring(false);
    }
  };

  const handleConfirmCleanupDemo = async () => {
    setCleaningDemo(true);
    try {
      const res = await settingsApi.cleanupDemo();
      setCleanupDialogOpen(false);
      toast({
        title: 'Demo data cleaned up',
        description: `Removed ${res.deletedUsers} demo users, ${res.deletedClasses} classes, ${res.deletedCourses} courses, ${res.deletedQuizzes} quizzes, and ${res.deletedTasks} tasks.`,
      });
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Cleanup failed',
        description: getApiErrorMessage(err),
      });
    } finally {
      setCleaningDemo(false);
    }
  };

  useEffect(() => {
    settingsApi
      .list()
      .then((all) => {
        setSettings(all);
        setDraft(Object.fromEntries(all.map((s) => [s.key, s.value])));
      })
      .catch((err) => setLoadError(getApiErrorMessage(err)));
  }, []);

  // This device's address as the server sees it, to add the institute network in one tap
  const [myAddress, setMyAddress] = useState<string | null>(null);
  useEffect(() => {
    selfAttendanceApi
      .network()
      .then((r) => setMyAddress(r.ip || null))
      .catch(() => setMyAddress(null));
  }, []);

  // Fill the institute location from this device's GPS (the administrator stands at the institute)
  const [locating, setLocating] = useState(false);
  const [locationNote, setLocationNote] = useState<string | null>(null);
  const fillThisLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationNote('This browser cannot share its location. Type the latitude and longitude.');
      return;
    }
    setLocating(true);
    setLocationNote(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        setDraft((p) => ({
          ...p,
          attendanceLocation: `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`,
        }));
        setLocationNote(
          `Filled in (accurate to about ${Math.round(accuracy)} m). Press Save to keep it.` +
            (accuracy > 100
              ? ' That is not very accurate: try again near a window or outdoors, or with GPS on.'
              : '')
        );
        setLocating(false);
      },
      () => {
        setLocationNote(
          'Location was refused or is unavailable. Allow location for this site, or type the latitude and longitude.'
        );
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 }
    );
  };

  const timezone = settings?.find((s) => s.key === 'timezone')?.value ?? 'Asia/Kolkata';
  const zones = useMemo(() => timezoneOptions(timezone), [timezone]);

  const save = async (e: FormEvent, key: SettingKey) => {
    e.preventDefault();
    const value = (draft[key] ?? '').trim();
    if (key === 'instituteName' && value.length < 2) {
      setErrors((p) => ({ ...p, [key]: 'Institute name must be at least 2 characters' }));
      return;
    }
    setErrors((p) => ({ ...p, [key]: undefined }));
    setSaving(key);
    try {
      const updated = await settingsApi.update(key, value);
      setSettings((prev) => prev?.map((s) => (s.key === key ? updated : s)) ?? null);
      setDraft((p) => ({ ...p, [key]: updated.value }));
      if (key === 'timezone') resetInstituteTimezone(updated.value);
      toast({ title: `${updated.label} saved` });
    } catch (err) {
      setErrors((p) => ({ ...p, [key]: getApiErrorMessage(err) }));
    } finally {
      setSaving(null);
    }
  };

  if (loadError) {
    return (
      <div className="container mx-auto max-w-3xl px-4 py-6">
        <p role="alert" className="rounded-md bg-red-50 p-4 text-red-800">
          {loadError}
        </p>
      </div>
    );
  }

  if (!settings) {
    return (
      <div className="flex justify-center py-16" aria-busy="true">
        <WaveLoader size="md" label="Loading…" />
      </div>
    );
  }

  return (
    <div className="container mx-auto max-w-3xl px-4 py-6 sm:py-8">
      <h1 className="mb-1 text-xl font-bold sm:text-2xl">Institute settings</h1>
      <p className="mb-6 text-sm text-gray-600">
        Only administrators can change these. Times are stored in UTC and shown in the institute
        timezone.
      </p>

      <div className="space-y-6">
        {settings.map((s) => {
          const firstAttendance = s.key === ATTENDANCE_SETTING_KEYS[0];
          const firstWorkTracker = s.key === WORK_TRACKER_SETTING_KEYS[0];
          const changed = (draft[s.key] ?? '') !== s.value;
          const inputId = `setting-${s.key}`;
          return (
            <div key={s.key} className="space-y-3">
              {firstAttendance && (
                <div className="pt-4">
                  <h2 className="text-lg font-bold">Self attendance</h2>
                  <p className="text-sm text-gray-600">
                    Staff check in and out themselves from anywhere, within the staff check-in
                    hours. Students press Check in when their teacher opens check-in, or are checked
                    in as soon as they open the app when &quot;Automatic student check-in&quot; is
                    on. The institute Wi-Fi address and location below are only used when
                    &quot;Students must also be at the institute&quot; is on. Set them while you are
                    at the institute: use the buttons under each box.
                  </p>
                </div>
              )}
              {firstWorkTracker && (
                <div className="pt-4">
                  <h2 className="text-lg font-bold">Work tracker</h2>
                  <p className="text-sm text-gray-600">
                    Supervision limits, task emails, deadline reminders and escalation of reviews
                    that wait too long. Reminders and escalations run on the server every few
                    minutes.
                  </p>
                </div>
              )}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">{s.label}</CardTitle>
                  <CardDescription>{s.description}</CardDescription>
                </CardHeader>
                <CardContent>
                  <form
                    onSubmit={(e) => save(e, s.key)}
                    className="flex flex-col gap-3 sm:flex-row sm:items-end"
                  >
                    <div className="flex-1">
                      <Label htmlFor={inputId} className="sr-only">
                        {s.label}
                      </Label>
                      {s.key === 'timezone' ? (
                        <select
                          id={inputId}
                          value={draft[s.key] ?? ''}
                          onChange={(e) => setDraft((p) => ({ ...p, [s.key]: e.target.value }))}
                          className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                        >
                          {zones.map((z) => (
                            <option key={z} value={z}>
                              {z.replace(/_/g, ' ')}
                            </option>
                          ))}
                        </select>
                      ) : s.key === 'workEmails' ? (
                        <select
                          id={inputId}
                          value={draft[s.key] ?? 'on'}
                          onChange={(e) => setDraft((p) => ({ ...p, [s.key]: e.target.value }))}
                          className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                        >
                          <option value="on">On: in-app notifications and email</option>
                          <option value="off">Off: in-app notifications only</option>
                        </select>
                      ) : s.key === 'studentNetworkCheck' ? (
                        <select
                          id={inputId}
                          value={draft[s.key] ?? 'off'}
                          onChange={(e) => setDraft((p) => ({ ...p, [s.key]: e.target.value }))}
                          className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                        >
                          <option value="off">Off: students can check in from anywhere</option>
                          <option value="on">
                            On: only on the institute Wi-Fi or at its location
                          </option>
                        </select>
                      ) : s.key === 'studentAutoCheckIn' ? (
                        <select
                          id={inputId}
                          value={draft[s.key] ?? 'off'}
                          onChange={(e) => setDraft((p) => ({ ...p, [s.key]: e.target.value }))}
                          className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                        >
                          <option value="off">Off: students press Check in</option>
                          <option value="on">
                            On: students are checked in when they open the app
                          </option>
                        </select>
                      ) : (
                        <Input
                          id={inputId}
                          value={draft[s.key] ?? ''}
                          maxLength={100}
                          onChange={(e) => setDraft((p) => ({ ...p, [s.key]: e.target.value }))}
                          aria-invalid={!!errors[s.key]}
                        />
                      )}
                    </div>
                    <Button type="submit" disabled={!changed || saving === s.key} className="gap-2">
                      {saving === s.key ? <InlineWave /> : <Save className="h-4 w-4" />}
                      Save
                    </Button>
                  </form>
                  {s.key === 'attendanceNetworks' && myAddress && (
                    <p className="mt-2 text-xs text-gray-600">
                      This device&apos;s address is <span className="font-mono">{myAddress}</span>.{' '}
                      {!(draft[s.key] ?? '')
                        .split(',')
                        .map((p) => p.trim())
                        // Already listed, exactly or inside a range like "192.168.1."
                        .some(
                          (p) =>
                            !!p &&
                            (p.endsWith('.') || p.endsWith(':')
                              ? myAddress.startsWith(p)
                              : p === myAddress)
                        ) && (
                        <button
                          type="button"
                          className="-my-1 inline-block px-1 py-1 font-semibold text-brand-strong underline"
                          onClick={() =>
                            setDraft((p) => ({
                              ...p,
                              [s.key]: [
                                ...(p[s.key] ?? '')
                                  .split(',')
                                  .map((x) => x.trim())
                                  .filter(Boolean),
                                myAddress,
                              ].join(', '),
                            }))
                          }
                        >
                          Add it
                        </button>
                      )}{' '}
                      (only if you are on the institute Wi-Fi now; then Save).
                    </p>
                  )}
                  {s.key === 'attendanceLocation' && (
                    <p className="mt-2 text-xs text-gray-600">
                      <button
                        type="button"
                        disabled={locating}
                        className="-my-1 inline-block px-1 py-1 font-semibold text-brand-strong underline disabled:opacity-60"
                        onClick={fillThisLocation}
                      >
                        {locating ? 'Finding your location…' : "Use this device's location"}
                      </button>{' '}
                      (only while you are at the institute; then Save).
                      {locationNote && <span className="block pt-1">{locationNote}</span>}
                    </p>
                  )}
                  {s.key === 'studentAutoCheckIn' &&
                    draft.studentAutoCheckIn === 'on' &&
                    draft.studentNetworkCheck !== 'on' && (
                      <p className="mt-2 text-xs text-amber-700">
                        &quot;Students must also be at the institute&quot; is off, so students would
                        be checked in from anywhere as soon as they open the app.
                      </p>
                    )}
                  {errors[s.key] && (
                    <p role="alert" className="mt-2 text-sm text-red-700">
                      {errors[s.key]}
                    </p>
                  )}
                  <p className="mt-3 text-xs text-gray-500">
                    {s.updatedAt
                      ? `Last changed by ${s.updatedByName ?? 'an administrator'} on ${formatDateTime(s.updatedAt, timezone)}`
                      : 'Using the default value'}
                  </p>
                </CardContent>
              </Card>
            </div>
          );
        })}
      </div>

      {/* Super Admin Only: Database Backup, Restore & Demo Data Cleanup */}
      {isSuperAdmin && (
        <div className="mt-8 border-t border-slate-200 pt-8">
          <div className="mb-3">
            <h2 className="text-base font-semibold text-gray-900">
              Database backup, restore &amp; maintenance
            </h2>
            <p className="text-xs text-gray-500">
              Super administrator tools for exporting full data snapshots, restoring from a backup,
              or removing seeded demo records.
            </p>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <DatabaseBackup className="h-4 w-4 text-[#0f4c5c]" />
                Backup &amp; Restore
              </CardTitle>
              <CardDescription>
                Export all users, classes, attendance, courses, quizzes, practice labs, work tasks
                and settings into a single JSON file, or restore a previously saved backup.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <input
                ref={restoreInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => handleSelectRestoreFile(e.target.files?.[0])}
                aria-hidden="true"
                tabIndex={-1}
              />

              <div className="flex flex-wrap gap-3">
                <Button
                  type="button"
                  onClick={handleDownloadBackup}
                  disabled={backingUp || restoring}
                  className="gap-2"
                >
                  {backingUp ? <InlineWave /> : <Download className="h-4 w-4" />}
                  {backingUp ? 'Preparing backup…' : 'Download backup (.json)'}
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  onClick={() => restoreInputRef.current?.click()}
                  disabled={backingUp || restoring}
                  className="gap-2"
                >
                  <Upload className="h-4 w-4" />
                  Restore from backup
                </Button>
              </div>

              <div className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-semibold text-amber-950">Clean up seeded demo data</p>
                  <p className="mt-0.5 text-xs text-amber-900">
                    Removes demo accounts (<code>student01..10</code>, <code>staff1..2</code>,{' '}
                    <code>manager1</code>), demo batches, demo course, and demo quizzes. Keeps your
                    Super Admin login, real accounts, Practice Labs, Departments, and Settings.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() => setCleanupDialogOpen(true)}
                  disabled={cleaningDemo}
                  className="shrink-0 gap-1.5"
                >
                  <Trash2 className="h-4 w-4" />
                  Clean demo data
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Confirm Restore Dialog */}
          <Dialog
            open={!!pendingRestore}
            onOpenChange={(open) => !open && !restoring && setPendingRestore(null)}
          >
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Restore database from backup?</DialogTitle>
                <DialogDescription>
                  This will replace all current database records with the snapshot from{' '}
                  <strong>{pendingRestore?.fileName}</strong>. Download a fresh backup first if you
                  want to keep current data.
                </DialogDescription>
              </DialogHeader>
              {pendingRestore?.counts && (
                <div className="rounded-lg border bg-slate-50 p-3 text-xs text-slate-700">
                  {pendingRestore.exportedAt && (
                    <p className="mb-1.5 font-medium text-slate-900">
                      Exported: {formatDateTime(pendingRestore.exportedAt, timezone)}
                    </p>
                  )}
                  <p>
                    Users: <strong>{pendingRestore.counts.users ?? 0}</strong> · Classes:{' '}
                    <strong>{pendingRestore.counts.classes ?? 0}</strong> · Courses:{' '}
                    <strong>{pendingRestore.counts.courses ?? 0}</strong> · Work tasks:{' '}
                    <strong>{pendingRestore.counts.workTasks ?? 0}</strong>
                  </p>
                </div>
              )}
              <DialogFooter className="gap-2 sm:gap-0">
                <Button
                  variant="outline"
                  onClick={() => setPendingRestore(null)}
                  disabled={restoring}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleConfirmRestore}
                  disabled={restoring}
                  className="gap-2"
                >
                  {restoring && <InlineWave />}
                  {restoring ? 'Restoring…' : 'Replace & Restore'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* Confirm Demo Cleanup Dialog */}
          <Dialog
            open={cleanupDialogOpen}
            onOpenChange={(open) => !open && !cleaningDemo && setCleanupDialogOpen(false)}
          >
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Remove all seeded demo data?</DialogTitle>
                <DialogDescription>
                  This permanently deletes the demo <code>@taxbros.test</code> student, staff and
                  manager accounts, demo batches, demo course, and demo quizzes. Your{' '}
                  <strong>superadmin@taxbros.test</strong> account, any real accounts you created,
                  Practice Labs, Departments, and Institute Settings will be kept.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter className="gap-2 sm:gap-0">
                <Button
                  variant="outline"
                  onClick={() => setCleanupDialogOpen(false)}
                  disabled={cleaningDemo}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleConfirmCleanupDemo}
                  disabled={cleaningDemo}
                  className="gap-2"
                >
                  {cleaningDemo && <InlineWave />}
                  {cleaningDemo ? 'Cleaning…' : 'Delete demo data'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      )}
    </div>
  );
}
