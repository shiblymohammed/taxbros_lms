import { apiClient, type AttendanceRegister, type AttendanceStatus } from './api';

/** Self attendance: staff check-in/out, the class check-in session and student check-in. */

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface StaffSelfRecord {
  date: string;
  status: AttendanceStatus;
  source: 'MARKED' | 'SELF_QR' | 'SELF_CHECK_IN';
  checkInAt: string | null;
  checkOutAt: string | null;
  checkInVia: 'network' | 'location' | null;
  remarks: string | null;
}

export interface StaffToday {
  date: string;
  record: StaffSelfRecord | null;
  window: { start: string; end: string };
  lateAfter: string;
  open: boolean;
}

export interface ClassCheckInState {
  registerId: string;
  className: string;
  date: string;
  open: boolean;
  openedAt: string | null;
  closedAt: string | null;
  lateAfterMinutes: number;
  total: number;
  checkedIn: number;
  marked: number;
}

export interface StudentToday {
  date: string;
  requiresPlace: boolean;
  /** Check students in as soon as they open the app while check-in is open (setting) */
  autoCheckIn: boolean;
  usesLocation: boolean;
  classes: Array<{
    registerId: string;
    className: string;
    open: boolean;
    status: AttendanceStatus | null;
    markedAt: string | null;
    selfMarked: boolean;
    /** When the student checked in themself (null when the teacher marked them) */
    checkInAt: string | null;
    checkOutAt: string | null;
    /** Present or Late today and not checked out yet */
    canCheckOut: boolean;
  }>;
}

export interface StudentCheckInResult {
  className: string;
  date: string;
  status: AttendanceStatus;
  markedAt: string;
  alreadyMarked: boolean;
}

export interface StudentCheckOutResult {
  className: string;
  date: string;
  status: AttendanceStatus;
  checkInAt: string | null;
  checkOutAt: string;
}

export const selfAttendanceApi = {
  network: async (): Promise<{ ip: string }> =>
    (await apiClient.get('/attendance/self/network')).data,

  staffToday: async (): Promise<StaffToday> =>
    (await apiClient.get('/attendance/self/staff/today')).data,
  staffCheckIn: async (): Promise<StaffSelfRecord> =>
    (await apiClient.post('/attendance/self/staff/check-in')).data,
  staffCheckOut: async (): Promise<StaffSelfRecord> =>
    (await apiClient.post('/attendance/self/staff/check-out')).data,

  startClass: async (registerId: string): Promise<ClassCheckInState> =>
    (await apiClient.post(`/attendance/student/registers/${registerId}/self-check-in/start`)).data,
  classState: async (registerId: string): Promise<ClassCheckInState> =>
    (await apiClient.get(`/attendance/student/registers/${registerId}/self-check-in`)).data,
  closeClass: async (registerId: string): Promise<AttendanceRegister> =>
    (await apiClient.post(`/attendance/student/registers/${registerId}/self-check-in/close`)).data,

  studentToday: async (): Promise<StudentToday> =>
    (await apiClient.get('/attendance/self/student/today')).data,
  studentCheckIn: async (
    registerId: string,
    coords?: Coordinates | null
  ): Promise<StudentCheckInResult> =>
    (await apiClient.post('/attendance/self/student/check-in', { registerId, ...(coords ?? {}) }))
      .data,
  studentCheckOut: async (registerId: string): Promise<StudentCheckOutResult> =>
    (await apiClient.post('/attendance/self/student/check-out', { registerId })).data,
};

/**
 * Device location, or null when unavailable or refused (the server then relies on the network check).
 * Waits at most `timeoutMs`.
 */
export function currentLocation(timeoutMs = 10_000): Promise<Coordinates | null> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) return Promise.resolve(null);
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 60_000 }
    );
  });
}

/** Error code the API sends with a refusal (e.g. LOCATION_REQUIRED). */
export function apiErrorCode(err: unknown): string | undefined {
  return (err as { response?: { data?: { code?: string } } })?.response?.data?.code;
}

/** "9:12 am" in the institute timezone. */
export function clockTime(value: string | null | undefined, timeZone: string): string {
  if (!value) return '';
  return new Intl.DateTimeFormat('en-IN', { timeZone, hour: 'numeric', minute: '2-digit' }).format(
    new Date(value)
  );
}
