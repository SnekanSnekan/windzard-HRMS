// One way to call the HRMS API, in two modes (EXPO_PUBLIC_API_MODE, as in the Enterprise app):
//
//   mock (default): the in-app demo engine in src/mock answers the SAME paths the web API serves,
//                   with the same JSON, so a screen never knows which mode it is in.
//   real:           the HRMS API at EXPO_PUBLIC_API_URL, with the bearer token from the mobile
//                   login (MOBILE-APP-PLAN.md §7, B1/B2 — server side not built yet).
//
// Every HRMS route answers `{ data, message, total?, page?, limit? }`, or `{ message }` on error.

import { recordServerDate } from '../lib/server-clock';

export type ApiMode = 'mock' | 'real';
export const API_MODE: ApiMode = process.env.EXPO_PUBLIC_API_MODE === 'real' ? 'real' : 'mock';
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? '';

/**
 * The demo engine, loaded only in mock mode. EXPO_PUBLIC_* values are inlined at build time, so in
 * a real-mode build this condition is a constant and Metro drops the require — no demo accounts or
 * seed data ship in store builds (MOBILE-APP-PLAN.md risks).
 */
export const demo: typeof import('../mock') | null =
  process.env.EXPO_PUBLIC_API_MODE === 'real'
    ? null
    : // eslint-disable-next-line @typescript-eslint/no-require-imports -- conditional on purpose
      (require('../mock') as typeof import('../mock'));

export type Envelope<T> = {
  data: T;
  message?: string;
  total?: number;
  page?: number;
  limit?: number;
};

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

let bearer: string | null = null;
/** Set by the session after login / restore; cleared on logout. */
export function setBearer(token: string | null): void {
  bearer = token;
}

/** Query string from a plain object; undefined / empty values are left out. */
export function qs(params: Record<string, string | number | boolean | undefined | null>): string {
  const parts = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
  return parts.length ? `?${parts.join('&')}` : '';
}

/** Calls `path` (e.g. "/api/leave-requests?limit=20") and returns the whole envelope. */
export async function request<T>(method: Method, path: string, body?: unknown): Promise<Envelope<T>> {
  if (demo) {
    const res = await demo.mockRequest(method, path, body);
    if (res.status >= 400) throw new ApiError(res.body.message ?? 'Something went wrong', res.status);
    return res.body as Envelope<T>;
  }
  let res: Response;
  const sentAt = Date.now();
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch {
    throw new ApiError('No connection. Check your internet and try again.', 0);
  }
  // every response's Date header tunes the server-aligned clock the attendance timer runs on
  recordServerDate(res.headers.get('date'), sentAt, Date.now(), res.headers.has('age'));
  const json = (await res.json().catch(() => ({}))) as Envelope<T> & { message?: string };
  if (!res.ok) throw new ApiError(json.message ?? `Request failed (${res.status})`, res.status);
  return json;
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, body),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, body),
  delete: <T>(path: string) => request<T>('DELETE', path),
};
