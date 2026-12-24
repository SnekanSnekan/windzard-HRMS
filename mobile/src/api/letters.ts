import { api } from './client';

// Employee letters (src/server/crud/hr-records.ts employeeLetters). An employee holding SS-LTR
// reads only their own: the server filters the list by `user` = the caller.
//
//   GET /api/employee-letters                     → { data: EmployeeLetter[], message }
//   GET /api/employee-letters/[employeeLetterId]  → { data: EmployeeLetter, message }

type Named = { _id: string; name?: string };

export type LetterPerson = {
  _id: string;
  userCode?: string;
  titles?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  location?: string;
  joinedDate?: string;
  designation?: Named | string | null;
  workLocation?: Named | string | null;
  basicSalary?: string;
  hra?: string;
  conveyance?: string;
  telephoneAllowance?: string;
  otherAllowance?: string;
  stipend?: string;
};

export type EmployeeLetter = {
  _id: string;
  user?: LetterPerson | string | null;
  /** "Offer" or "Relieving" (the web form's two choices). */
  letterType?: string;
  signedBy?: LetterPerson | string | null;
  relievedDate?: string | null;
  /** The monthly salary the offer letter prints; blank → the earnings total. */
  salary?: string;
  reason?: string;
  createdAt?: string;
  updatedAt?: string;
};

export async function listMyLetters(): Promise<EmployeeLetter[]> {
  return (await api.get<EmployeeLetter[]>('/api/employee-letters')).data ?? [];
}

export async function getLetter(id: string): Promise<EmployeeLetter | null> {
  return (await api.get<EmployeeLetter>(`/api/employee-letters/${encodeURIComponent(id)}`)).data ?? null;
}

const kind = (t?: string) => (t ?? '').trim().toLowerCase();
export const isOfferLetter = (t?: string) => kind(t).startsWith('offer');
export const isRelievingLetter = (t?: string) => kind(t).startsWith('reliev');

/** "Offer Letter" / "Relieving Letter", as the web form labels them. */
export const letterTitle = (t?: string) =>
  isOfferLetter(t) ? 'Offer Letter' : isRelievingLetter(t) ? 'Relieving Letter' : t?.trim() || 'Letter';

export const person = (p: LetterPerson | string | null | undefined): LetterPerson | null =>
  p && typeof p === 'object' ? p : null;

export const named = (n: Named | string | null | undefined) => (n && typeof n === 'object' ? (n.name ?? '') : '');

/** The offer letter's salary: the typed one, else the sum of the earnings parts. */
export function letterSalary(l: EmployeeLetter): number {
  const typed = Number.parseFloat((l.salary ?? '').replace(/[,₹\s]/g, ''));
  if (!Number.isNaN(typed) && typed > 0) return typed;
  const u = person(l.user);
  if (!u) return 0;
  return [u.basicSalary, u.hra, u.conveyance, u.telephoneAllowance, u.otherAllowance, u.stipend]
    .map((v) => Number.parseFloat(v ?? '') || 0)
    .reduce((a, b) => a + b, 0);
}

export const letterKeys = { mine: ['employee-letters', 'mine'] as const, one: (id: string) => ['employee-letters', id] as const };

/* ---------- HR writes (web employee-letter-editor-page.tsx; LT-ISS create / edit / delete) ---------- */

export async function createLetter(body: Record<string, unknown>): Promise<string | undefined> {
  return (await api.post<unknown>('/api/employee-letters', body)).message;
}

export async function updateLetter(id: string, body: Record<string, unknown>): Promise<string | undefined> {
  return (await api.put<unknown>('/api/employee-letters', { ...body, _id: id })).message;
}

export async function deleteLetter(id: string): Promise<string | undefined> {
  return (await api.delete<unknown>(`/api/employee-letters/${encodeURIComponent(id)}`)).message;
}
