'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Briefcase,
  Building2,
  Clock,
  DatabaseBackup,
  Download,
  LocateFixed,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  Wifi,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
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
import { cn } from '@/lib/utils';
import { InlineWave, WaveLoader } from '@/components/ui/wave-loader';

type SettingsSectionId = 'general' | 'attendance' | 'work-tracker' | 'maintenance';

interface SettingsSubgroup {
  title: string;
  description?: string;
  keys: SettingKey[];
}

const GENERAL_KEYS: SettingKey[] = ['instituteName', 'timezone'];

const SUBGROUPS: Record<Exclude<SettingsSectionId, 'maintenance'>, SettingsSubgroup[]> = {
  general: [
    {
      title: 'Institute profile & time',
      description: 'Core identity and timezone used across registers, reports, and notifications.',
      keys: ['timezone', 'instituteName'],
    },
  ],
  attendance: [
    {
      title: 'Check-in hours & late rules',
      description: 'Controls when staff can check in and when staff or students are marked Late.',
      keys: ['staffCheckInWindow', 'staffLateAfter', 'studentLateAfterMinutes'],
    },
    {
      title: 'Student check-in behavior',
      description: 'Choose whether students check in manually or automatically, and if campus presence is required.',
      keys: ['studentAutoCheckIn', 'studentNetworkCheck'],
    },
    {
      title: 'Institute Wi-Fi & GPS geofence',
      description: 'Used when "Students must also be at the institute" is turned on. Configure while physically at the institute.',
      keys: ['attendanceNetworks', 'attendanceLocation', 'attendanceRadiusMeters'],
    },
  ],
  'work-tracker': [
    {
      title: 'Supervision & escalation',
      description: 'Default caseload limits and when pending reviews escalate to managers.',
      keys: ['maxStudentsPerStaff', 'reviewEscalationHours'],
    },
    {
      title: 'Notifications & daily reports',
      description: 'Task email delivery, deadline reminders, and end-of-day summary schedule.',
      keys: ['workEmails', 'deadlineReminderHours', 'dailyReportTime', 'dailyReportDays'],
    },
  ],
};

/** Structured desktop & mobile institute settings (R6) */
export default function SettingsPage() {
  const { toast } = useToast();
  const [settings, setSettings] = useState<InstituteSetting[] | null>(null);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<SettingKey | null>(null);
  const [errors, setErrors] = useState<Partial<Record<SettingKey, string>>>({});
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);

  const [activeSection, setActiveSection] = useState<SettingsSectionId>('general');
  const [searchQuery, setSearchQuery] = useState('');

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

  // Fill the institute location from this device's GPS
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

  const byKey = useMemo(
    () => new Map((settings ?? []).map((s) => [s.key, s])),
    [settings]
  );

  const unsavedCount = useMemo(
    () => (settings ?? []).filter((s) => (draft[s.key] ?? '') !== s.value).length,
    [settings, draft]
  );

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

  const navItems = useMemo(() => {
    const countOf = (keys: SettingKey[]) => keys.filter((k) => byKey.has(k)).length;
    const dirtyOf = (keys: SettingKey[]) =>
      keys.filter((k) => {
        const s = byKey.get(k);
        return s && (draft[k] ?? '') !== s.value;
      }).length;

    const list: Array<{
      id: SettingsSectionId;
      label: string;
      subtitle: string;
      icon: typeof Building2;
      count?: number;
      dirty?: number;
    }> = [
      {
        id: 'general',
        label: 'General',
        subtitle: 'Institute name & timezone',
        icon: Building2,
        count: countOf(GENERAL_KEYS),
        dirty: dirtyOf(GENERAL_KEYS),
      },
      {
        id: 'attendance',
        label: 'Attendance',
        subtitle: 'Hours, late rules & Wi-Fi',
        icon: Clock,
        count: countOf(ATTENDANCE_SETTING_KEYS),
        dirty: dirtyOf(ATTENDANCE_SETTING_KEYS),
      },
      {
        id: 'work-tracker',
        label: 'Work Tracker',
        subtitle: 'Limits, reminders & reports',
        icon: Briefcase,
        count: countOf(WORK_TRACKER_SETTING_KEYS),
        dirty: dirtyOf(WORK_TRACKER_SETTING_KEYS),
      },
    ];
    if (isSuperAdmin) {
      list.push({
        id: 'maintenance',
        label: 'Backup & Data',
        subtitle: 'Snapshots, restore & cleanup',
        icon: DatabaseBackup,
      });
    }
    return list;
  }, [byKey, draft, isSuperAdmin]);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const matchingSettings = useMemo(() => {
    if (!normalizedQuery || !settings) return [];
    return settings.filter(
      (s) =>
        s.label.toLowerCase().includes(normalizedQuery) ||
        s.description.toLowerCase().includes(normalizedQuery) ||
        s.key.toLowerCase().includes(normalizedQuery)
    );
  }, [normalizedQuery, settings]);

  if (loadError) {
    return (
      <div className="container mx-auto max-w-5xl px-4 py-6">
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {loadError}
        </p>
      </div>
    );
  }

  if (!settings) {
    return (
      <div className="flex justify-center py-20" aria-busy="true">
        <WaveLoader size="md" label="Loading settings…" />
      </div>
    );
  }

  const renderSettingRow = (s: InstituteSetting) => {
    const changed = (draft[s.key] ?? '') !== s.value;
    const inputId = `setting-${s.key}`;
    const alreadyListedIp =
      s.key === 'attendanceNetworks' &&
      !!myAddress &&
      (draft[s.key] ?? '')
        .split(',')
        .map((p) => p.trim())
        .some(
          (p) =>
            !!p &&
            (p.endsWith('.') || p.endsWith(':') ? myAddress.startsWith(p) : p === myAddress)
        );

    return (
      <div key={s.key} className="p-4 transition-colors hover:bg-slate-50/40 sm:px-6 sm:py-5">
        <form
          onSubmit={(e) => save(e, s.key)}
          className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start"
        >
          {/* Left: Label, description & audit info */}
          <div className="space-y-1 lg:col-span-5 lg:pr-4">
            <div className="flex flex-wrap items-center gap-2">
              <Label htmlFor={inputId} className="text-sm font-semibold text-slate-900">
                {s.label}
              </Label>
              {changed && (
                <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800">
                  Unsaved
                </span>
              )}
            </div>
            <p className="text-xs leading-relaxed text-slate-500">{s.description}</p>
            <p className="pt-1 text-[11px] text-slate-400">
              {s.updatedAt
                ? `Last changed by ${s.updatedByName ?? 'an administrator'} on ${formatDateTime(s.updatedAt, timezone)}`
                : 'Using the default value'}
            </p>
          </div>

          {/* Right: Control + Save/Reset + inline helpers */}
          <div className="space-y-2 lg:col-span-7">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="flex-1">
                {s.key === 'timezone' ? (
                  <select
                    id={inputId}
                    value={draft[s.key] ?? ''}
                    onChange={(e) => setDraft((p) => ({ ...p, [s.key]: e.target.value }))}
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 shadow-2xs focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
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
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 shadow-2xs focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
                  >
                    <option value="on">On — In-app notifications and email</option>
                    <option value="off">Off — In-app notifications only</option>
                  </select>
                ) : s.key === 'studentNetworkCheck' ? (
                  <select
                    id={inputId}
                    value={draft[s.key] ?? 'off'}
                    onChange={(e) => setDraft((p) => ({ ...p, [s.key]: e.target.value }))}
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 shadow-2xs focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
                  >
                    <option value="off">Off — Students can check in from anywhere</option>
                    <option value="on">On — Only on institute Wi-Fi or at its location</option>
                  </select>
                ) : s.key === 'studentAutoCheckIn' ? (
                  <select
                    id={inputId}
                    value={draft[s.key] ?? 'off'}
                    onChange={(e) => setDraft((p) => ({ ...p, [s.key]: e.target.value }))}
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 shadow-2xs focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
                  >
                    <option value="off">Off — Students tap Check in manually</option>
                    <option value="on">On — Check in automatically when app opens</option>
                  </select>
                ) : (
                  <Input
                    id={inputId}
                    value={draft[s.key] ?? ''}
                    maxLength={100}
                    onChange={(e) => setDraft((p) => ({ ...p, [s.key]: e.target.value }))}
                    aria-invalid={!!errors[s.key]}
                    className="h-10 rounded-lg border-slate-200 bg-white shadow-2xs"
                  />
                )}
              </div>

              <div className="flex items-center gap-1.5">
                {changed && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => {
                      setDraft((p) => ({ ...p, [s.key]: s.value }));
                      setErrors((p) => ({ ...p, [s.key]: undefined }));
                    }}
                    title="Reset change"
                    aria-label={`Reset ${s.label}`}
                    className="h-10 w-10 text-slate-500 hover:text-slate-800"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </Button>
                )}
                <Button
                  type="submit"
                  disabled={!changed || saving === s.key}
                  className="h-10 gap-1.5 px-4"
                >
                  {saving === s.key ? <InlineWave /> : <Save className="h-3.5 w-3.5" />}
                  Save
                </Button>
              </div>
            </div>

            {s.key === 'attendanceNetworks' && myAddress && (
              <div className="flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
                <Wifi className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span>
                  Current device IP: <span className="font-mono font-medium text-slate-800">{myAddress}</span>
                </span>
                {!alreadyListedIp && (
                  <button
                    type="button"
                    className="ml-auto rounded-md bg-white px-2.5 py-1 text-xs font-semibold text-brand-strong shadow-2xs ring-1 ring-slate-200 hover:bg-slate-50"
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
                    + Add this IP
                  </button>
                )}
              </div>
            )}

            {s.key === 'attendanceLocation' && (
              <div className="space-y-1.5 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5">
                    <LocateFixed className="h-3.5 w-3.5 text-slate-400" />
                    Capture coordinates while standing at the institute
                  </span>
                  <button
                    type="button"
                    disabled={locating}
                    className="rounded-md bg-white px-2.5 py-1 text-xs font-semibold text-brand-strong shadow-2xs ring-1 ring-slate-200 hover:bg-slate-50 disabled:opacity-60"
                    onClick={fillThisLocation}
                  >
                    {locating ? 'Finding location…' : "Use this device's location"}
                  </button>
                </div>
                {locationNote && <p className="text-[11px] text-slate-500">{locationNote}</p>}
              </div>
            )}

            {s.key === 'studentAutoCheckIn' &&
              draft.studentAutoCheckIn === 'on' &&
              draft.studentNetworkCheck !== 'on' && (
                <p className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>
                    &quot;Students must also be at the institute&quot; is currently off, so students
                    would be checked in from anywhere as soon as they open the app.
                  </span>
                </p>
              )}

            {errors[s.key] && (
              <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {errors[s.key]}
              </p>
            )}
          </div>
        </form>
      </div>
    );
  };

  const renderCategoryContent = (sectionId: Exclude<SettingsSectionId, 'maintenance'>) => {
    const groups = SUBGROUPS[sectionId];
    return (
      <div className="space-y-6">
        {groups.map((group) => {
          const items = group.keys
            .map((k) => byKey.get(k))
            .filter((item): item is InstituteSetting => !!item);
          if (items.length === 0) return null;
          return (
            <section key={group.title} className="space-y-2.5">
              <div className="px-1">
                <h2 className="text-sm font-semibold text-slate-900">{group.title}</h2>
                {group.description && (
                  <p className="mt-0.5 text-xs text-slate-500">{group.description}</p>
                )}
              </div>
              <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs divide-y divide-slate-100">
                {items.map(renderSettingRow)}
              </div>
            </section>
          );
        })}
      </div>
    );
  };

  return (
    <div className="container mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      {/* Top Header + Search Bar */}
      <div className="mb-6 flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Institute settings</h1>
            {unsavedCount > 0 && (
              <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                {unsavedCount} unsaved
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Configure institute preferences, attendance rules, and work tracker automation.
          </p>
        </div>

        {/* Settings Search */}
        <div className="relative w-full sm:w-72">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search settings…"
            aria-label="Search settings"
            className="h-10 rounded-xl border-slate-200 bg-white pl-9 pr-8 text-sm shadow-2xs"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Mobile & Tablet Horizontal Category Pills */}
      {!normalizedQuery && (
        <nav
          aria-label="Settings sections"
          className="mb-5 flex gap-2 overflow-x-auto pb-1 lg:hidden"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition-all',
                  active
                    ? 'bg-brand text-white shadow-xs'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                )}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{item.label}</span>
                {item.dirty ? (
                  <span
                    className={cn(
                      'h-2 w-2 rounded-full',
                      active ? 'bg-amber-300' : 'bg-amber-500'
                    )}
                    aria-hidden="true"
                  />
                ) : null}
              </button>
            );
          })}
        </nav>
      )}

      {/* Main Desktop 2-Column Layout */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[240px_minmax(0,1fr)]">
        {/* Desktop Sticky Category Sidebar */}
        <aside className="hidden lg:block">
          <nav aria-label="Settings categories" className="sticky top-24 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = !normalizedQuery && activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setActiveSection(item.id);
                  }}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-all',
                    active
                      ? 'bg-white text-slate-900 shadow-xs ring-1 ring-slate-200/90'
                      : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
                  )}
                >
                  <span
                    className={cn(
                      'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors',
                      active
                        ? 'bg-brand text-white'
                        : 'bg-slate-100 text-slate-500'
                    )}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2 text-sm font-semibold">
                      <span className="truncate">{item.label}</span>
                      {item.dirty ? (
                        <span className="h-2 w-2 shrink-0 rounded-full bg-amber-500" />
                      ) : item.count !== undefined ? (
                        <span className="text-[11px] font-medium text-slate-400">{item.count}</span>
                      ) : null}
                    </span>
                    <span className="block truncate text-[11px] text-slate-400">
                      {item.subtitle}
                    </span>
                  </span>
                </button>
              );
            })}

            <div className="mt-6 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 text-xs text-slate-500">
              <div className="flex items-center gap-1.5 font-semibold text-slate-700">
                <ShieldCheck className="h-3.5 w-3.5 text-brand" />
                Administrator access
              </div>
              <p className="mt-1 leading-relaxed">
                Changes apply immediately across web and mobile. All timestamps are stored in UTC
                and displayed in your institute timezone.
              </p>
            </div>
          </nav>
        </aside>

        {/* Right Settings Content Pane */}
        <div className="min-w-0">
          {normalizedQuery ? (
            <section className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-sm font-semibold text-slate-900">
                  Search results ({matchingSettings.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-xs font-medium text-brand-strong hover:underline"
                >
                  Clear search
                </button>
              </div>
              {matchingSettings.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
                  <p className="text-sm font-medium text-slate-700">
                    No settings match &ldquo;{searchQuery}&rdquo;
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Try searching for timezone, Wi-Fi, late, email, or report.
                  </p>
                </div>
              ) : (
                <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs divide-y divide-slate-100">
                  {matchingSettings.map(renderSettingRow)}
                </div>
              )}
            </section>
          ) : activeSection === 'maintenance' && isSuperAdmin ? (
            <div className="space-y-6">
              <input
                ref={restoreInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => handleSelectRestoreFile(e.target.files?.[0])}
                aria-hidden="true"
                tabIndex={-1}
              />

              {/* Backup & Restore Panel */}
              <section className="space-y-2.5">
                <div className="px-1">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Database backup &amp; restore
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Super administrator tools for exporting full snapshots or restoring from a
                    previous backup file.
                  </p>
                </div>

                <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs divide-y divide-slate-100">
                  <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-slate-900">
                        Export full database snapshot
                      </p>
                      <p className="text-xs leading-relaxed text-slate-500">
                        Downloads all users, classes, attendance, courses, quizzes, practice labs,
                        work tasks, and settings as a single <code>.json</code> file.
                      </p>
                    </div>
                    <Button
                      type="button"
                      onClick={handleDownloadBackup}
                      disabled={backingUp || restoring}
                      className="shrink-0 gap-2"
                    >
                      {backingUp ? <InlineWave /> : <Download className="h-4 w-4" />}
                      {backingUp ? 'Preparing backup…' : 'Download backup (.json)'}
                    </Button>
                  </div>

                  <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-slate-900">
                        Restore from backup file
                      </p>
                      <p className="text-xs leading-relaxed text-slate-500">
                        Replaces all current database records using a previously downloaded TAXBROS
                        LMS <code>.json</code> snapshot.
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => restoreInputRef.current?.click()}
                      disabled={backingUp || restoring}
                      className="shrink-0 gap-2"
                    >
                      <Upload className="h-4 w-4" />
                      Restore from backup
                    </Button>
                  </div>
                </div>
              </section>

              {/* Danger Zone */}
              <section className="space-y-2.5">
                <div className="px-1">
                  <h2 className="text-sm font-semibold text-red-700">Danger zone</h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Irreversible maintenance actions. Download a fresh backup first.
                  </p>
                </div>

                <div className="overflow-hidden rounded-2xl border border-red-200 bg-white shadow-2xs">
                  <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-slate-900">
                        Clean up seeded demo data
                      </p>
                      <p className="text-xs leading-relaxed text-slate-500">
                        Removes demo accounts (<code>student01..10</code>, <code>staff1..2</code>,{' '}
                        <code>manager1</code>), demo batches, demo course, and demo quizzes. Keeps
                        your Super Admin login, real accounts, Practice Labs, Departments, and
                        Settings.
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      onClick={() => setCleanupDialogOpen(true)}
                      disabled={cleaningDemo}
                      className="h-10 shrink-0 gap-1.5 px-4"
                    >
                      <Trash2 className="h-4 w-4" />
                      Clean demo data
                    </Button>
                  </div>
                </div>
              </section>
            </div>
          ) : (
            renderCategoryContent(
              activeSection === 'maintenance' ? 'general' : activeSection
            )
          )}
        </div>
      </div>

      {/* Confirm Restore Dialog */}
      {isSuperAdmin && (
        <>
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
        </>
      )}
    </div>
  );
}
