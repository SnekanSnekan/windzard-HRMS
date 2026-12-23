import { api, qs } from './client';

// Notices, events and holidays, as the web's shared CRUD routes return them
// (src/server/crud/notices-events.ts, master-data.ts). Every signed-in person may list them.
//
//   GET /api/notices   ?page&limit&q&sort=name[.desc]   → { data: Notice[], message, total? }
//   GET /api/events    ?page&limit&q&sort=eventDate[.desc]
//   GET /api/holidays  ?page&limit&q&sort=date[.desc]
//
// The web has no GET for one notice or event (only DELETE), so getNotice reads the list.

export type DepartmentRef = { _id: string; name?: string };
export type ClientRef = { _id: string; clientName?: string; clientIndustry?: string };

export type Notice = {
  _id: string;
  name?: string;
  description?: string;
  reason?: string;
  /** Storage paths or URLs; the legacy default "required" entries are not files. */
  files?: string[];
  departments?: DepartmentRef[];
  clients?: ClientRef[];
  createdAt?: string;
  updatedAt?: string;
};

export type CompanyEvent = {
  _id: string;
  name?: string;
  description?: string;
  /** Shown by the web under the "Details" header. */
  reason?: string;
  eventDate?: string;
  files?: string[];
  departments?: DepartmentRef[];
  clients?: ClientRef[];
  createdAt?: string;
};

export type Holiday = {
  _id: string;
  /** The web's datetime field value: "yyyy-MM-ddTHH:mm" (IST wall time). */
  date?: string;
  reason?: string;
  user?: { _id: string; email?: string; firstName?: string; lastName?: string } | string | null;
  createdAt?: string;
};

export type ListParams = { page?: number; limit?: number; q?: string; sort?: string };

export async function listNotices(params: ListParams = {}): Promise<Notice[]> {
  return (await api.get<Notice[]>(`/api/notices${qs(params)}`)).data ?? [];
}

export async function getNotice(id: string): Promise<Notice | null> {
  return (await listNotices()).find((n) => n._id === id) ?? null;
}

export async function listEvents(params: ListParams = {}): Promise<CompanyEvent[]> {
  return (await api.get<CompanyEvent[]>(`/api/events${qs(params)}`)).data ?? [];
}

export async function listHolidays(params: ListParams = {}): Promise<Holiday[]> {
  return (await api.get<Holiday[]>(`/api/holidays${qs(params)}`)).data ?? [];
}

/** A stored file that is a real file (not the schema's "required" / "true" placeholder). */
export const realFiles = (files?: string[] | null): string[] =>
  (files ?? []).filter((f) => typeof f === 'string' && (/^https?:\/\//.test(f) || f.startsWith('/') || f.includes('.')));

/** The file name shown for a stored path or URL. */
export function fileName(path: string, index: number): string {
  const last = decodeURIComponent(path.split(/[?#]/)[0]?.split('/').pop() ?? '');
  return last || `File ${index + 1}`;
}

/** yyyy-mm-dd of a holiday ("yyyy-MM-ddTHH:mm" or an ISO string), on the IST calendar. */
export function holidayDay(h: Pick<Holiday, 'date'>): string {
  const raw = h.date ?? '';
  if (/^\d{4}-\d{2}-\d{2}/.test(raw) && !/[zZ]|[+-]\d{2}:?\d{2}$/.test(raw)) return raw.slice(0, 10);
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? '' : new Date(d.getTime() + 5.5 * 3600_000).toISOString().slice(0, 10);
}

/** Midday IST on a yyyy-mm-dd, safe to format in any timezone. */
export const dayInstant = (day: string) => new Date(`${day}T12:00:00+05:30`);

export const noticeKeys = {
  notices: ['notices'] as const,
  events: ['events'] as const,
  holidays: ['holidays'] as const,
};
