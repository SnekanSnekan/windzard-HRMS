import { api, qs } from './client';
import { approvalLabel, approvalTone, isPending, type Person, type StatusFilter } from './leave';

// Payslip requests, as the web's /api/payslip-requests (src/server/crud/hr-records.ts
// payslipRequests):
//
//   GET    /api/payslip-requests[?status=…]       PY-REQ:view → everyone's; SS-PSL → own
//   GET    /api/payslip-requests/{userId}         one person's
//   POST   /api/payslip-requests { payslipPeriod } requestedBy forced to the caller (self)
//   PUT    /api/payslip-requests { _id, ... }     status / approvedBy / payslip need PY-REQ:approve
//   DELETE /api/payslip-requests/{recordId}       own only while In Processing
//
// An employee sets only the "Payslip Month"; status, remarks, approver and the attached payslip
// are the approver's (src/features/payslips/payslip-requests.tsx).

export type PayslipRequest = {
  _id: string;
  requestedBy?: Person | null;
  approvedBy?: Person | null;
  payslipPeriod?: string | null;
  status?: string;
  remarks?: string;
  payslip?: { _id: string } | string | null;
  createdAt?: string;
  updatedAt?: string;
};

export const payslipRequestKeys = {
  all: ['payslip-requests'] as const,
  list: (scope: 'mine' | 'all', userId: string | undefined) => ['payslip-requests', scope, userId ?? ''] as const,
};

/** Same three states and labels as leave (request-status.ts STATUS_CHOICES). */
export const statusLabel = approvalLabel;
export const statusTone = approvalTone;

export async function listPayslipRequests(
  scope: 'mine' | 'all',
  userId?: string,
  status?: StatusFilter,
): Promise<PayslipRequest[]> {
  const filter = status && status !== 'all' ? { status } : {};
  const path =
    scope === 'mine' && userId ? `/api/payslip-requests/${userId}` : `/api/payslip-requests${qs(filter)}`;
  const rows = (await api.get<PayslipRequest[]>(path)).data ?? [];
  return scope === 'mine' && status && status !== 'all'
    ? rows.filter((r) => (status === 'inprocessing' ? isPending(r.status) : r.status === status))
    : rows;
}

export async function getPayslipRequest(id: string): Promise<PayslipRequest | null> {
  const rows = (await api.get<PayslipRequest[]>('/api/payslip-requests')).data ?? [];
  return rows.find((r) => r._id === id) ?? null;
}

/** `payslipPeriod` is the month input's value, "yyyy-mm", as the web sends it. */
/** requestedBy is the caller, as the web sends it: without it an HR/admin's own request has no owner. */
export async function createPayslipRequest(payslipPeriod: string, requestedBy: string): Promise<PayslipRequest> {
  return (await api.post<PayslipRequest>('/api/payslip-requests', { payslipPeriod, requestedBy })).data;
}

export async function updatePayslipRequest(id: string, payslipPeriod: string): Promise<PayslipRequest> {
  return (await api.put<PayslipRequest>('/api/payslip-requests', { _id: id, payslipPeriod })).data;
}

export async function deletePayslipRequest(id: string): Promise<void> {
  await api.delete(`/api/payslip-requests/${id}`);
}

export async function decidePayslipRequest(
  id: string,
  decision: 'yes' | 'no',
  remarks: string,
  approverId: string,
): Promise<PayslipRequest> {
  return (
    await api.put<PayslipRequest>('/api/payslip-requests', {
      _id: id,
      status: decision,
      remarks: remarks.trim() || 'nil',
      approvedBy: approverId,
    })
  ).data;
}

/** "yyyy-mm" of a stored period, for the month picker. */
export function monthValue(v?: string | null): string {
  if (!v) return '';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return /^\d{4}-\d{2}/.test(v) ? v.slice(0, 7) : '';
  return new Date(d.getTime() + 5.5 * 3600_000).toISOString().slice(0, 7);
}
