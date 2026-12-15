import { AttendanceSource } from '@prisma/client';
import { parseLatLng, splitList } from '../settings/settings.definitions';

/**
 * Rules for self attendance, kept free of the database so they are easy to test:
 * "is this person at the institute?"
 */

export interface PlaceRules {
  networks: string[];
  location: { latitude: number; longitude: number } | null;
  radiusMeters: number;
}

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export function placeRules(values: {
  attendanceNetworks: string;
  attendanceLocation: string;
  attendanceRadiusMeters: string;
}): PlaceRules {
  return {
    networks: splitList(values.attendanceNetworks),
    location: values.attendanceLocation.trim() ? parseLatLng(values.attendanceLocation) : null,
    radiusMeters: Number(values.attendanceRadiusMeters) || 150,
  };
}

/** "::ffff:192.168.1.5" → "192.168.1.5" (IPv4 seen through an IPv6 socket). */
export function normalizeIp(ip: string | undefined | null): string {
  if (!ip) return '';
  const trimmed = ip.trim();
  return trimmed.startsWith('::ffff:') ? trimmed.slice(7) : trimmed;
}

/** Exact address, or a range written as a prefix ending in "." or ":" (e.g. "192.168.1."). */
export function ipAllowed(ip: string, networks: string[]): boolean {
  const address = normalizeIp(ip);
  if (!address) return false;
  return networks.some((n) =>
    n.endsWith('.') || n.endsWith(':') ? address.startsWith(n) : address === normalizeIp(n)
  );
}

/** Great-circle distance in metres (haversine). */
export function distanceMeters(a: Coordinates, b: Coordinates): number {
  const R = 6_371_000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.latitude - a.latitude);
  const dLng = rad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export type PlaceCheck =
  | { ok: true; via: 'network' | 'location' }
  | {
      ok: false;
      reason: 'NOT_SET_UP' | 'NEED_LOCATION' | 'NOT_AT_INSTITUTE';
      distanceMeters?: number;
    };

/** At the institute = on one of its networks, or within the allowed distance of its location. */
export function checkPlace(rules: PlaceRules, ip: string, coords?: Coordinates | null): PlaceCheck {
  if (rules.networks.length === 0 && !rules.location) return { ok: false, reason: 'NOT_SET_UP' };
  if (rules.networks.length > 0 && ipAllowed(ip, rules.networks))
    return { ok: true, via: 'network' };
  if (rules.location) {
    if (!coords) return { ok: false, reason: 'NEED_LOCATION' };
    const d = distanceMeters(rules.location, coords);
    if (d <= rules.radiusMeters) return { ok: true, via: 'location' };
    return { ok: false, reason: 'NOT_AT_INSTITUTE', distanceMeters: Math.round(d) };
  }
  return { ok: false, reason: 'NOT_AT_INSTITUTE' };
}

/** Remark on the Absent marks made when a teacher closes check-in */
export const AUTO_ABSENT_REMARK = 'Did not check in';

/** An Absent that closing check-in added automatically (not one a teacher chose) */
export function isAutoAbsent(mark: {
  status: string;
  remarks: string | null;
  source: string;
}): boolean {
  return (
    mark.status === 'ABSENT' && mark.remarks === AUTO_ABSENT_REMARK && mark.source === 'MARKED'
  );
}

/**
 * When the student checked in themself. Marks made before check-in times were stored keep the
 * check-in in markedAt (until a teacher corrected them).
 */
export const checkInTime = (r: {
  checkInAt: Date | null;
  source: AttendanceSource;
  markedAt: Date;
}): Date | null => r.checkInAt ?? (r.source === AttendanceSource.SELF_QR ? r.markedAt : null);
