import { api, qs } from './client';
import type { AttendanceRecord } from './attendance';

// All Attendance (AT-ATT:view), as the web's AllAttendance table reads it:
//   GET    /api/attendance?q&month&email&code&status&from&to&page&limit   (total for paging)
//     q: contains, on name / email / user code; month: "yyyy-MM" (the server also takes "MMMM-yyyy"); email / code: starts-with;
//     status: Present | absent | Auto Closed; from / to: yyyy-mm-dd on createdAt
//   DELETE /api/attendance/:attendanceId   AT-ATT:delete

export type AllAttendanceFilters = { q?: string; month?: string; email?: string; code?: string; status?: string; from?: string; to?: string };

/** The web's status filter: value as sent, label as shown. */
export const ATTENDANCE_STATUS_CHOICES = [
  { value: '', label: 'ALL' },
  { value: 'Present', label: 'Present' },
  { value: 'absent', label: 'Absent' },
  { value: 'Auto Closed', label: 'Auto Closed' },
] as const;

export const allAttendanceKeys = {
  all: ['attendance', 'all'] as const,
  list: (f: AllAttendanceFilters) => ['attendance', 'all', f] as const,
};

export const PAGE_SIZE = 20;

export async function listAllAttendance(f: AllAttendanceFilters, page: number) {
  const res = await api.get<AttendanceRecord[]>(`/api/attendance${qs({ ...f, page, limit: PAGE_SIZE })}`);
  // the web drops rows whose user was deleted
  return { rows: (res.data ?? []).filter((r) => r.user), total: res.total ?? 0, page };
}

export const deleteAttendance = (id: string) => api.delete<null>(`/api/attendance/${id}`);
