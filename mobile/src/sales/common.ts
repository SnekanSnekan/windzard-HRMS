import { Linking } from 'react-native';
import { api } from '../api/client';

// Small helpers shared by the sales-task, job and internship screens.

/** A populated person ref as the web prints it. */
export type PersonRef = { _id?: string; firstName?: string; lastName?: string; email?: string } | string | null | undefined;

export const personName = (p: PersonRef): string =>
  p && typeof p === 'object' ? `${p.firstName ?? ''} ${p.lastName ?? ''}`.trim() || (p.email ?? '') : '';

/** The id behind a ref, populated or bare. */
export const idOf = (v: { _id?: string } | string | null | undefined): string =>
  !v ? '' : typeof v === 'object' ? (v._id ?? '') : v;

/** A populated `{ name }` ref's name. */
export const nameOf = (v: { name?: string } | string | null | undefined): string =>
  v && typeof v === 'object' ? (v.name ?? '') : '';

/** yyyy-mm-dd of a stored date ("" when none), the web's toDateInput. */
export function toDay(value: string | null | undefined): string {
  if (!value) return '';
  if (/^\d{4}-\d{2}-\d{2}/.test(value)) return value.slice(0, 10);
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
}

/** Today in IST, yyyy-mm-dd. */
export const todayIst = () => new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);

/** The web's page sizes (src/features/resources/list-query.ts): any other `limit` is ignored. */
export const PAGE_SIZE = 50;

/** A paged list envelope, flattened. */
export type Page<T> = { rows: T[]; total: number; page: number };

export async function getPage<T>(path: string, params: Record<string, string | number | undefined>): Promise<Page<T>> {
  const search = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join('&');
  const res = await api.get<T[]>(`${path}?${search}`);
  return { rows: res.data ?? [], total: res.total ?? res.data?.length ?? 0, page: res.page ?? 1 };
}

/**
 * Opens a stored file: an http(s) URL as it is, a storage key through POST /api/files/sign
 * (the web's file preview does the same). Throws with a readable message when it cannot.
 */
export async function openFile(ref: string): Promise<void> {
  const value = ref.trim();
  if (!value) throw new Error('No file');
  let url = value;
  if (!/^https?:/i.test(value)) {
    const res = (await api.post<never>('/api/files/sign', { keys: [value] })) as unknown as { urls?: Record<string, string | null> };
    const signed = res.urls?.[value];
    if (!signed) throw new Error('This file could not be opened');
    url = signed;
  }
  await Linking.openURL(url);
}

/** A file reference worth showing (the web's isRealFile, minus blob:/data: previews). */
export const isRealFile = (v: unknown): v is string =>
  typeof v === 'string' && v.trim() !== '' && v.trim().toLowerCase() !== 'nil' && v.trim() !== 'required';

export const fileName = (ref: string) => decodeURIComponent(ref.split(/[?#]/)[0]!.split('/').pop() ?? ref);
