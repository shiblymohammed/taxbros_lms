'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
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
    </div>
  );
}
