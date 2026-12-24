import type { Tone } from '../theme/theme';
import { api, qs } from './client';

// Payslips, as GET /api/payslips and GET /api/payslips/[payslipId] return them
// (src/server/crud/hr-records.ts `payslips`, src/models/Payslip.ts). Amounts are stored as text
// ("12,000"). The list is scoped by the server: SS-PSL reads the caller's own, PY-PSL every
// payslip. `user` is populated with the fields the web's payslip template prints.

type Named = { _id: string; name?: string };

export type PayslipUser = {
  _id: string;
  titles?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  mobileNumber?: string;
  userCode?: string;
  designation?: Named | string | null;
  workLocation?: Named | string | null;
  workingShift?: string;
  panNumber?: string;
  pfNumber?: string;
  bankName?: string;
  accountNumber?: string;
};

export type Payslip = {
  _id: string;
  user?: PayslipUser | string | null;
  payslipDateAndTime?: string | null;
  lossOfPay?: string;
  lossOfPayDays?: string;
  pf?: string;
  esi?: string;
  tds?: string;
  otherDeductions?: string;
  totalEarnings?: string | number | null;
  totalDeductions?: string | number | null;
  netEarnings?: string | number | null;
  status?: string;
  /* snapshot of the employee and earnings when the payslip was made (all optional) */
  firstName?: string;
  lastName?: string;
  email?: string;
  role?: string;
  location?: string;
  shift?: string;
  bankName?: string;
  accountNumber?: string;
  ifscCode?: string;
  pfNumber?: string;
  esiNumber?: string;
  panNumber?: string;
  basicSalary?: string;
  hra?: string;
  conveyance?: string;
  telephoneAllowance?: string;
  otherAllowance?: string;
  stipend?: string;
  createdAt?: string;
  updatedAt?: string;
};

export const payslipKeys = {
  all: ['payslips'] as const,
  list: (scope: 'mine' | 'all') => ['payslips', 'list', scope] as const,
  one: (id: string) => ['payslips', 'one', id] as const,
};

const ownerId = (p: Payslip) => (p.user && typeof p.user === 'object' ? p.user._id : (p.user ?? ''));

/**
 * Newest first. `mine` narrows to `userId` when given (an admin holds PY-PSL and the server returns
 * everyone's); for an employee the server already returns only their own.
 */
export async function listPayslips(scope: 'mine' | 'all', userId?: string): Promise<Payslip[]> {
  const res = await api.get<Payslip[]>(`/api/payslips${qs({ sort: 'payslipDateAndTime', order: 'desc' })}`);
  const rows = (res.data ?? []).slice();
  const mine = scope === 'mine' && userId ? rows.filter((p) => ownerId(p) === userId) : rows;
  return mine.sort((a, b) => time(b.payslipDateAndTime) - time(a.payslipDateAndTime));
}

export async function getPayslip(id: string): Promise<Payslip> {
  const res = await api.get<Payslip>(`/api/payslips/${encodeURIComponent(id)}`);
  return res.data;
}

const time = (v: string | null | undefined) => (v ? new Date(v).getTime() || 0 : 0);

/** "12,000" / 12000 → 12000; blank or "nil" → 0. */
export function amount(v: string | number | null | undefined): number {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  const n = Number.parseFloat(String(v ?? '').replace(/[,₹\s]/g, ''));
  return Number.isFinite(n) ? n : 0;
}

const nameOf = (v: Named | string | null | undefined) => (v && typeof v === 'object' ? (v.name ?? '') : '');

/** The employee details a payslip prints: the snapshot on the payslip first, then the populated user. */
export function payslipEmployee(p: Payslip) {
  const u = p.user && typeof p.user === 'object' ? p.user : undefined;
  const first = p.firstName ?? u?.firstName ?? '';
  const last = p.lastName ?? u?.lastName ?? '';
  return {
    name: `${first} ${last}`.trim(),
    email: p.email ?? u?.email ?? '',
    employeeId: u?.userCode ?? '',
    designation: nameOf(u?.designation) || p.role || '',
    location: nameOf(u?.workLocation) || p.location || '',
    shift: p.shift ?? u?.workingShift ?? '',
    panNumber: p.panNumber ?? u?.panNumber ?? '',
    pfNumber: p.pfNumber ?? u?.pfNumber ?? '',
    bankName: p.bankName ?? u?.bankName ?? '',
    accountNumber: p.accountNumber ?? u?.accountNumber ?? '',
  };
}

/** Earnings rows, in the web template's order and labels. */
export const earningsOf = (p: Payslip) =>
  [
    { label: 'Basic', value: p.basicSalary },
    { label: 'HRA', value: p.hra },
    { label: 'Conveyance', value: p.conveyance },
    { label: 'Telephone Bill', value: p.telephoneAllowance },
    { label: 'Other Allowance', value: p.otherAllowance },
    ...(amount(p.stipend) ? [{ label: 'Stipend', value: p.stipend }] : []),
  ] as const;

/** Deduction rows, in the web template's order and labels. */
export const deductionsOf = (p: Payslip) =>
  [
    { label: 'TDS for salaries', value: p.tds },
    { label: 'Loss of Pay', value: p.lossOfPay },
    { label: 'PF', value: p.pf },
    { label: 'ESI', value: p.esi },
    { label: 'Other Deductions', value: p.otherDeductions },
  ] as const;

/** Status pill tone for a payslip status (the web shows the text as stored). */
export function payslipTone(status: string | undefined): Tone {
  const s = (status ?? '').trim().toLowerCase();
  if (s === 'paid' || s === 'approved' || s === 'yes') return 'success';
  if (s === 'pending' || s === 'inprocessing') return 'warning';
  if (s === 'rejected' || s === 'no') return 'danger';
  return 'neutral';
}

/* ---------- HR writes (web payslip-editor-page.tsx; PY-PSL create / edit / delete) ---------- */

/** POST /api/payslips with the web form's body. */
export async function createPayslip(body: Record<string, unknown>): Promise<string | undefined> {
  return (await api.post<unknown>('/api/payslips', body)).message;
}

/** PUT /api/payslips { _id, ...fields }. */
export async function updatePayslip(id: string, body: Record<string, unknown>): Promise<string | undefined> {
  return (await api.put<unknown>('/api/payslips', { ...body, _id: id })).message;
}

/** DELETE /api/payslips/[payslipId]. */
export async function deletePayslip(id: string): Promise<string | undefined> {
  return (await api.delete<unknown>(`/api/payslips/${encodeURIComponent(id)}`)).message;
}
