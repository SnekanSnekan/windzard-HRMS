import { api, qs } from './client';
import type { AttendanceRecord, PunchField } from './attendance-rules';
import { serverNow } from '../lib/server-clock';

export * from './attendance-rules';

// Attendance, as the web's routes serve it:
//   GET  /api/attendance?user&month=yyyy-mm&from&to=yyyy-mm-dd&status&page&limit&sort
//        — self-service callers (SS-ATT) are pinned to themselves; AT-ATT sees everyone.
//   GET  /api/attendance/todayattendance                  today's rows in the caller's scope
//   GET  /api/attendance/todayattendance/:userId          one person's today
//   POST /api/attendance  { date, officeIn, status }      Office In (409 when already in)
//   PUT  /api/attendance  { _id, <punch>: iso, buttonDisabled<Punch>: true }   later punches
// Punch rules and refusal texts: src/features/attendance/punch-state.ts in the web repo.

/** The web's labels, in punch order. */
export const PUNCH_STEPS: readonly { field: PunchField; label: string }[] = [
  { field: 'officeIn', label: 'Office In' },
  { field: 'lunchIn', label: 'Lunch In' },
  { field: 'lunchOut', label: 'Lunch Out' },
  { field: 'breakIn', label: 'Break In' },
  { field: 'breakOut', label: 'Break Out' },
  { field: 'officeOut', label: 'Office Out' },
];

export const attendanceKeys = {
  all: ['attendance'] as const,
  today: ['attendance', 'today'] as const,
  list: (params: object) => ['attendance', 'list', params] as const,
};

export async function getTodayAttendance(): Promise<AttendanceRecord[]> {
  return (await api.get<AttendanceRecord[]>('/api/attendance/todayattendance')).data ?? [];
}

export async function listAttendance(
  params: { user?: string; month?: string; from?: string; to?: string; limit?: number; page?: number } = {},
): Promise<AttendanceRecord[]> {
  return (await api.get<AttendanceRecord[]>(`/api/attendance${qs(params)}`)).data ?? [];
}

/** Takes one punch now. Office In creates the day; every later punch updates `record`. */
export async function punch(field: PunchField, record?: AttendanceRecord | null): Promise<AttendanceRecord> {
  // the server's clock, the one the timer reads (the server stamps the punch itself too)
  const stamp = serverNow().toISOString();
  if (field === 'officeIn') {
    return (await api.post<AttendanceRecord>('/api/attendance', { date: stamp, officeIn: stamp, status: 'Present' })).data;
  }
  if (!record) throw new Error('Punch Office In first');
  const flag = `buttonDisabled${field[0]!.toUpperCase()}${field.slice(1)}`;
  return (await api.put<AttendanceRecord>('/api/attendance', { _id: record._id, [field]: stamp, [flag]: true })).data;
}

export const attendanceUserId = (r: AttendanceRecord) => (typeof r.user === 'string' ? r.user : r.user?._id);
