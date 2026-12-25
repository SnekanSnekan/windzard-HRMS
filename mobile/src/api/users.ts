import { api, qs } from './client';
import type { Access } from './types';
import { can } from '../lib/can';
import { sectionFieldNames } from '../users/fields';

// Users, as the web's routes serve them:
//   GET    /api/users/allusers?q&<UserFilters>&sort&page&limit   list (paged when page/limit given)
//   GET    /api/users/:userId                                    one record (refs populated)
//   POST   /api/users/register   { …fields }                     create (HR-EMP:create)
//   PUT    /api/users/register   { _id, …fields }                update (HR-EMP:edit, or SS-PRF:edit on self)
//   DELETE /api/users/:userId                                    HR-EMP:delete
//   POST   /api/users/change-password { currentPassword, newPassword }
//   GET    /api/users/currentuser                                the caller's own full record

type Ref = { _id: string; name?: string; firstName?: string; lastName?: string; email?: string } | string | null;

export type UserDoc = {
  _id: string;
  userCode?: string;
  titles?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  mobileNumber?: string;
  activeStatus?: string;
  joinedDate?: string;
  department?: Ref;
  designation?: Ref;
  workLocation?: Ref;
  signedBy?: Ref;
  photo?: string[];
  roleIds?: string[];
  education?: Record<string, unknown>[];
  exEmployement?: Record<string, unknown>[];
  empExpDetails?: string;
  documentChecklist?: string[];
  address?: string;
  [key: string]: unknown;
};

/** The Users page's filters, as on the web; '' = not set. Days are yyyy-MM-dd, both inclusive. */
export const NO_USER_FILTERS = {
  dept: '',
  designation: '',
  status: '',
  role: '',
  location: '',
  jobType: '',
  shift: '',
  workingFor: '',
  joinedFrom: '',
  joinedTo: '',
};
export type UserFilters = typeof NO_USER_FILTERS;

export type UserListParams = Partial<UserFilters> & { q?: string; page: number; limit: number };

export const userKeys = {
  all: ['users'] as const,
  list: (p: Omit<UserListParams, 'page' | 'limit'>) => ['users', 'list', p] as const,
  one: (id: string) => ['users', 'one', id] as const,
  options: (endpoint: string) => ['users', 'options', endpoint] as const,
  me: ['users', 'me'] as const,
};

export async function listUsers(p: UserListParams) {
  const res = await api.get<UserDoc[]>(`/api/users/allusers${qs(p)}`);
  return { rows: res.data ?? [], total: res.total ?? 0, page: p.page };
}

export const getUser = async (id: string) => (await api.get<UserDoc>(`/api/users/${id}`)).data;

export const createUser = (body: Record<string, unknown>) => api.post<null>('/api/users/register', body);
export const updateUser = (id: string, body: Record<string, unknown>) => api.put<UserDoc>('/api/users/register', { ...body, _id: id });
export const deleteUser = (id: string) => api.delete<null>(`/api/users/${id}`);

export const getCurrentUser = async () => (await api.get<UserDoc>('/api/users/currentuser')).data;
export const changePassword = (currentPassword: string, newPassword: string) =>
  api.post<null>('/api/users/change-password', { currentPassword, newPassword });

/** Rows for a picker (cities, departments, designations, users). */
export const listOptions = async (endpoint: string) => (await api.get<Record<string, unknown>[]>(endpoint)).data ?? [];

export const refId = (raw: unknown): string =>
  raw && typeof raw === 'object' && '_id' in raw ? String((raw as { _id: unknown })._id) : raw == null ? '' : String(raw);

export const refLabel = (raw: unknown): string => {
  if (!raw || typeof raw !== 'object') return '';
  const r = raw as { name?: string; email?: string; firstName?: string; lastName?: string };
  return r.name ?? r.email ?? `${r.firstName ?? ''} ${r.lastName ?? ''}`.trim();
};

export const userName = (u: Pick<UserDoc, 'firstName' | 'lastName'>) => `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim() || '—';

/* ---------- what the caller may see and do (web user-access.ts) ---------- */

export const PAY_SECTIONS = ['salary', 'bank', 'earnings'] as const;
export const DOCUMENT_FIELDS = ['aadhar', 'panNumber', 'documentChecklist'] as const;

export function userRights(access: Access | null | undefined) {
  return {
    view: can(access, 'HR-EMP', 'view'),
    create: can(access, 'HR-EMP', 'create'),
    edit: can(access, 'HR-EMP', 'edit'),
    remove: can(access, 'HR-EMP', 'delete'),
    payView: can(access, 'HR-PAY', 'view'),
    payEdit: can(access, 'HR-PAY', 'edit'),
    docView: can(access, 'HR-DOC', 'view'),
    docCreate: can(access, 'HR-DOC', 'create'),
    docEdit: can(access, 'HR-DOC', 'edit'),
    activate: can(access, 'AD-USR', 'edit'),
  };
}
export type UserRights = ReturnType<typeof userRights>;

/** Fields left out entirely (hidden) and shown but not changeable (locked); neither is sent. */
export function formFieldRules(rights: UserRights, isEdit: boolean) {
  const hidden = new Set<string>();
  const locked = new Set<string>();
  for (const section of PAY_SECTIONS) {
    for (const name of sectionFieldNames(section)) {
      if (!rights.payView) hidden.add(name);
      else if (!rights.payEdit) locked.add(name);
    }
  }
  const docWrite = isEdit ? rights.docEdit : rights.docCreate || rights.docEdit;
  for (const name of DOCUMENT_FIELDS) {
    if (!rights.docView && !docWrite) hidden.add(name);
    else if (!docWrite) locked.add(name);
  }
  if (!rights.activate) locked.add('activeStatus');
  return { hidden, locked };
}
