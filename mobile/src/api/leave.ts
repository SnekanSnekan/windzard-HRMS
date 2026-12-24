import type { Tone } from '../theme/theme';
import { api, qs } from './client';

// Leave requests, as the web's /api/leave-requests (src/server/crud/hr-records.ts leaveRequests):
//
//   GET    /api/leave-requests[?status=inprocessing|yes|no]   LV-REQ:view → everyone's; SS-LV → own
//   GET    /api/leave-requests/{userId}                        one person's (SS-LV: only your own id)
//   POST   /api/leave-requests  { startDate, endDate, reason, requestedBy } SS-LV: requestedBy forced to
//          the caller; LV-REQ:create keeps what is sent, so the caller's id must be sent (as the web does)
//   PUT    /api/leave-requests  { _id, ...partial }            approval fields need LV-REQ:approve
//   DELETE /api/leave-requests/{recordId}                      own only while In Processing
//
// There is no GET for one record: a detail screen reads it out of the list.

export type Person = { _id: string; firstName?: string; lastName?: string; email?: string };

/** 'inprocessing' | 'yes' | 'no'; anything else reads as In Processing, as on the web. */
export type ApprovalStatus = string;

export type LeaveRequest = {
  _id: string;
  requestedBy?: Person | null;
  approvedBy?: Person | null;
  startDate?: string | null;
  endDate?: string | null;
  reason?: string;
  approvalStatus?: ApprovalStatus;
  approvalRemarks?: string;
  createdAt?: string;
  updatedAt?: string;
};

export type LeaveInput = { startDate: string; endDate: string; reason: string };

export const leaveKeys = {
  all: ['leave-requests'] as const,
  list: (scope: 'mine' | 'all', userId: string | undefined) => ['leave-requests', scope, userId ?? ''] as const,
};

/** The web's labels (src/features/leave-requests/config.tsx). */
export const approvalLabel = (value?: string | null) =>
  value === 'yes' ? 'Approved' : value === 'no' ? 'Not Approved' : 'In Processing';

export const approvalTone = (value?: string | null): Tone =>
  value === 'yes' ? 'success' : value === 'no' ? 'danger' : 'info';

export const isPending = (value?: string | null) => value !== 'yes' && value !== 'no';

/** The filter chips, with the values the route's `?status=` reads. */
export const STATUS_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'inprocessing', label: 'In Processing' },
  { id: 'yes', label: 'Approved' },
  { id: 'no', label: 'Not Approved' },
] as const;
export type StatusFilter = (typeof STATUS_FILTERS)[number]['id'];

/** 'mine' reads the per-person path (an approver's collection GET returns everyone's). */
export async function listLeaveRequests(
  scope: 'mine' | 'all',
  userId?: string,
  status?: StatusFilter,
): Promise<LeaveRequest[]> {
  const filter = status && status !== 'all' ? { status } : {};
  const path =
    scope === 'mine' && userId
      ? `/api/leave-requests/${userId}`
      : `/api/leave-requests${qs(filter)}`;
  const res = await api.get<LeaveRequest[]>(path);
  const rows = res.data ?? [];
  // the per-person path has no status filter on the server: apply it here
  return scope === 'mine' && status && status !== 'all'
    ? rows.filter((r) => (status === 'inprocessing' ? isPending(r.approvalStatus) : r.approvalStatus === status))
    : rows;
}

/** Reads one request out of the list the caller may see (no single-record GET exists). */
export async function getLeaveRequest(id: string): Promise<LeaveRequest | null> {
  const res = await api.get<LeaveRequest[]>('/api/leave-requests');
  return (res.data ?? []).find((r) => r._id === id) ?? null;
}

export async function createLeaveRequest(input: LeaveInput, requestedBy: string): Promise<LeaveRequest> {
  return (await api.post<LeaveRequest>('/api/leave-requests', { ...input, requestedBy })).data;
}

export async function updateLeaveRequest(id: string, patch: Partial<LeaveInput>): Promise<LeaveRequest> {
  return (await api.put<LeaveRequest>('/api/leave-requests', { _id: id, ...patch })).data;
}

export async function deleteLeaveRequest(id: string): Promise<void> {
  await api.delete(`/api/leave-requests/${id}`);
}

/** Approve ('yes') or reject ('no'); the approver is stamped, as the web's save does. */
export async function decideLeaveRequest(
  id: string,
  decision: 'yes' | 'no',
  remarks: string,
  approverId: string,
): Promise<LeaveRequest> {
  return (
    await api.put<LeaveRequest>('/api/leave-requests', {
      _id: id,
      approvalStatus: decision,
      approvalRemarks: remarks.trim() || 'nil',
      approvedBy: approverId,
    })
  ).data;
}

/** Whole calendar days between two instants, both ends counted (IST). */
export function leaveDays(start?: string | null, end?: string | null): number {
  if (!start) return 0;
  const day = (v: string) => {
    const d = new Date(v);
    return Math.floor((d.getTime() + 5.5 * 3600_000) / 86_400_000);
  };
  const a = day(start);
  const b = end ? day(end) : a;
  return Number.isFinite(a) && Number.isFinite(b) ? Math.max(1, b - a + 1) : 0;
}

export const personName = (p?: Person | string | null) =>
  p && typeof p === 'object' ? `${p.firstName ?? ''} ${p.lastName ?? ''}`.trim() || p.email || '—' : '—';

export const personInitials = (p?: Person | string | null) =>
  p && typeof p === 'object'
    ? `${p.firstName?.[0] ?? ''}${p.lastName?.[0] ?? ''}`.toUpperCase() || '•'
    : '•';

export const ownerId = (p?: Person | string | null) => (p && typeof p === 'object' ? p._id : (p ?? ''));
