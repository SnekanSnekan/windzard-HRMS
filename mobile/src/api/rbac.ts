import { ApiError, api, qs, request } from './client';

// Roles & permissions and the RBAC audit log (web src/features/rbac/api.ts + matrix.ts).
// The module catalogue comes from GET /api/rbac/catalogue, so the matrix helpers below take it
// as an argument instead of importing the web's static catalogue.

export type Action = 'view' | 'create' | 'edit' | 'delete' | 'approve' | 'export';
export type Matrix = Record<string, Action[]>;

export type Role = {
  _id: string;
  key: string | null;
  name: string;
  description: string;
  isSystem: boolean;
  superAdmin: boolean;
  revision: number;
  userCount: number;
  grants: Record<string, string[]>;
  copiedFrom: string | null;
  updatedAt: string | null;
  updatedBy: { _id: string; name: string } | null;
};

export type ModuleDef = {
  key: string;
  group: string;
  name: string;
  description: string;
  actions: Action[];
  sensitive: boolean;
  selfService: boolean;
};

export type Catalogue = {
  actions: { key: Action; label: string }[];
  groups: unknown;
  modules: ModuleDef[];
};

export type AuditEntry = {
  _id: string;
  createdAt: string;
  actor: { _id: string; name: string; email?: string } | null;
  onBehalfOf: { _id: string; name: string; email?: string } | string | null;
  entityType: string;
  entityId: string;
  entityName: string | null;
  operation: string;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  reason: string | null;
};

export type AuditFilters = {
  from?: string;
  to?: string;
  actorId?: string;
  entityType?: string;
  roleId?: string;
  userId?: string;
  page?: number;
  limit?: number;
};

export const rbacKeys = {
  all: ['rbac'] as const,
  roles: () => ['rbac', 'roles'] as const,
  role: (id: string) => ['rbac', 'role', id] as const,
  catalogue: () => ['rbac', 'catalogue'] as const,
  audit: (f: AuditFilters) => ['rbac', 'audit', f] as const,
};

const enc = encodeURIComponent;

export const rbacApi = {
  roles: async () => (await api.get<Role[]>('/api/roles')).data ?? [],
  role: async (id: string) => (await api.get<Role>(`/api/roles/${enc(id)}`)).data,
  catalogue: async () => (await api.get<Catalogue>('/api/rbac/catalogue')).data,
  createRole: (body: { name: string; description?: string; copyFromRoleId?: string }) => api.post<Role>('/api/roles', body),
  updateRole: (id: string, body: { name?: string; description?: string; revision: number }) =>
    api.patch<Role>(`/api/roles/${enc(id)}`, body),
  savePermissions: (id: string, body: { revision: number; grants: Matrix; reason?: string }) =>
    api.put<Role>(`/api/roles/${enc(id)}/permissions`, body),
  // api.delete takes no body; the role delete needs { revision }
  deleteRole: (id: string, revision: number) => request<unknown>('DELETE', `/api/roles/${enc(id)}`, { revision }),
  audit: async (f: AuditFilters) => {
    const res = await api.get<AuditEntry[]>(`/api/rbac/audit${qs(f)}`);
    const rows = res.data ?? [];
    return { rows, total: res.total ?? rows.length, page: res.page ?? f.page ?? 1, limit: res.limit ?? f.limit ?? rows.length };
  },
};

/** The mobile client keeps only status + message; the RBAC codes map to these statuses. */
export const isConflict = (e: unknown) => e instanceof ApiError && e.status === 409; // REVISION_CONFLICT
export const isReasonRequired = (e: unknown) => e instanceof ApiError && e.status === 422 && /reason/i.test(e.message);

/** Shortest reason accepted for a sensitive change (rule R8). */
export const MIN_REASON = 10;

export const ENTITY_TYPE_LABELS: Record<string, string> = {
  role: 'Role',
  role_permissions: 'Role permissions',
  user_roles: 'User roles',
};

/** web role-dialogs nameError */
export function roleNameError(name: string): string | undefined {
  const t = name.trim();
  if (!t) return 'Enter a role name';
  if (t.length < 3 || t.length > 50) return 'Role names must be 3–50 characters';
  return undefined;
}

/* ---------- matrix (web matrix.ts, catalogue-driven) ---------- */

export function moduleMap(cat: Catalogue | undefined): Map<string, ModuleDef> {
  return new Map((cat?.modules ?? []).map((m) => [m.key, m]));
}

function setRow(grants: Matrix, def: ModuleDef | undefined, key: string, actions: Iterable<string>): Matrix {
  const next: Matrix = { ...grants };
  if (!def) {
    delete next[key];
    return next;
  }
  const wanted = new Set<string>([...actions].filter((a) => def.actions.includes(a as Action)));
  if (wanted.size > 0) wanted.add('view');
  const kept = def.actions.filter((a) => wanted.has(a));
  if (kept.length) next[key] = kept;
  else delete next[key];
  return next;
}

export function cleanGrants(grants: Record<string, readonly string[] | undefined> | null | undefined, mods: Map<string, ModuleDef>): Matrix {
  let out: Matrix = {};
  for (const [key, actions] of Object.entries(grants ?? {})) {
    if (!mods.has(key) || !actions?.length) continue;
    out = setRow(out, mods.get(key), key, actions);
  }
  return out;
}

export function everyGrant(mods: Map<string, ModuleDef>): Matrix {
  const out: Matrix = {};
  for (const m of mods.values()) out[m.key] = [...m.actions];
  return out;
}

export const has = (g: Matrix, key: string, action: string) => g[key]?.includes(action as Action) ?? false;

/** Ticking any action ticks view; unticking view clears the row. */
export function toggleAction(g: Matrix, def: ModuleDef, action: Action, on: boolean): Matrix {
  if (!def.actions.includes(action)) return g;
  const cur = new Set<string>(g[def.key] ?? []);
  if (on) cur.add(action);
  else if (action === 'view') cur.clear();
  else cur.delete(action);
  return setRow(g, def, def.key, cur);
}

export const toggleRow = (g: Matrix, def: ModuleDef, on: boolean) => setRow(g, def, def.key, on ? def.actions : []);

export type ModuleChange = { module: string; actions: Action[] };
export type GrantsDiff = { granted: ModuleChange[]; removed: ModuleChange[] };

export function diffGrants(before: Matrix, after: Matrix, mods: Map<string, ModuleDef>): GrantsDiff {
  const granted: ModuleChange[] = [];
  const removed: ModuleChange[] = [];
  for (const m of mods.values()) {
    const was = new Set<string>(before[m.key] ?? []);
    const now = new Set<string>(after[m.key] ?? []);
    const added = m.actions.filter((a) => now.has(a) && !was.has(a));
    const gone = m.actions.filter((a) => was.has(a) && !now.has(a));
    if (added.length) granted.push({ module: m.key, actions: added });
    if (gone.length) removed.push({ module: m.key, actions: gone });
  }
  return { granted, removed };
}

export const changeCount = (d: GrantsDiff) => [...d.granted, ...d.removed].reduce((n, c) => n + c.actions.length, 0);
export const touchesSensitive = (d: GrantsDiff, mods: Map<string, ModuleDef>) =>
  [...d.granted, ...d.removed].some((c) => mods.get(c.module)?.sensitive);

export type ModuleGroup = { group: string; modules: ModuleDef[] };
export function groupModules(query: string, modules: readonly ModuleDef[]): ModuleGroup[] {
  const needle = query.trim().toLowerCase();
  const groups: ModuleGroup[] = [];
  for (const m of modules) {
    if (needle && !m.name.toLowerCase().includes(needle) && !m.key.toLowerCase().includes(needle)) continue;
    let g = groups.find((x) => x.group === m.group);
    if (!g) groups.push((g = { group: m.group, modules: [] }));
    g.modules.push(m);
  }
  return groups;
}

/* ---------- audit sentences (web matrix.ts auditSentence) ---------- */

type Snapshot = Record<string, unknown> | null | undefined;
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

export function snapshotGrants(snap: Snapshot, mods: Map<string, ModuleDef>): Matrix | null {
  if (!isRecord(snap)) return null;
  if (snap.superAdmin === true) return everyGrant(mods);
  if (isRecord(snap.grants)) return cleanGrants(snap.grants as Record<string, string[]>, mods);
  if (Array.isArray(snap.permissions)) {
    const raw: Record<string, string[]> = {};
    for (const item of snap.permissions) {
      let key: string | undefined;
      let action: string | undefined;
      if (typeof item === 'string') {
        const at = item.lastIndexOf(':');
        key = item.slice(0, at);
        action = item.slice(at + 1);
      } else if (isRecord(item)) {
        key = String(item.module ?? '');
        action = String(item.action ?? '');
      }
      if (key && action) (raw[key] ??= []).push(action);
    }
    return cleanGrants(raw, mods);
  }
  const keys = Object.keys(snap);
  if (keys.length && keys.every((k) => mods.has(k) && Array.isArray(snap[k]))) return cleanGrants(snap as Record<string, string[]>, mods);
  return null;
}

function snapshotRoles(snap: Snapshot, names: ReadonlyMap<string, string>): string[] | null {
  if (!isRecord(snap)) return null;
  if (Array.isArray(snap.roles)) {
    return snap.roles.map((r) =>
      isRecord(r) ? String(r.name ?? names.get(String(r._id)) ?? r._id ?? '') : names.get(String(r)) ?? String(r),
    );
  }
  if (Array.isArray(snap.roleNames)) return snap.roleNames.map(String);
  if (Array.isArray(snap.roleIds)) return snap.roleIds.map((id) => names.get(String(id)) ?? String(id));
  if (Array.isArray(snap.roleKeys)) return snap.roleKeys.map(String);
  return null;
}

const andList = (items: string[]) =>
  items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
const actionWords = (c: ModuleChange) => `${c.module} ${c.actions.join(', ')}`;

function permissionsSentence(d: GrantsDiff, roleName: string) {
  const parts: string[] = [];
  if (d.granted.length) parts.push(`Granted ${d.granted.map(actionWords).join('; ')} to ${roleName}`);
  if (d.removed.length) parts.push(`${parts.length ? 'removed' : 'Removed'} ${d.removed.map(actionWords).join('; ')} from ${roleName}`);
  return parts.length ? parts.join('; ') : `Saved permissions of ${roleName} (no change)`;
}

export function auditSentence(e: AuditEntry, mods: Map<string, ModuleDef>, roleNames: ReadonlyMap<string, string>): string {
  const name = e.entityName || '(unnamed)';
  const before = isRecord(e.before) ? e.before : null;
  const after = isRecord(e.after) ? e.after : null;
  if (e.entityType === 'role') {
    if (e.operation === 'create') {
      const from = after && typeof after.copiedFromName === 'string' ? ` (copied from ${after.copiedFromName})` : '';
      return `Created role ${name}${from}`;
    }
    if (e.operation === 'delete') return `Deleted role ${name}`;
    const parts: string[] = [];
    if (before && after && before.name !== after.name && after.name !== undefined) parts.push(`Renamed role ${String(before.name)} to ${String(after.name)}`);
    if (before && after && (before.description ?? '') !== (after.description ?? '') && after.description !== undefined) {
      parts.push(`${parts.length ? 'updated' : 'Updated'} the description of ${String(after.name ?? name)}`);
    }
    const d = diffGrants(snapshotGrants(before, mods) ?? {}, snapshotGrants(after, mods) ?? {}, mods);
    if (parts.length === 0 && changeCount(d) > 0) return permissionsSentence(d, name);
    return parts.length ? parts.join('; ') : `Updated role ${name}`;
  }
  if (e.entityType === 'role_permissions') {
    return permissionsSentence(diffGrants(snapshotGrants(before, mods) ?? {}, snapshotGrants(after, mods) ?? {}, mods), name);
  }
  if (e.entityType === 'user_roles') {
    const was = snapshotRoles(before, roleNames) ?? [];
    const now = snapshotRoles(after, roleNames) ?? [];
    const added = now.filter((x) => !was.includes(x));
    const removed = was.filter((x) => !now.includes(x));
    const parts: string[] = [];
    if (added.length) parts.push(`Assigned ${andList(added)} to ${name}`);
    if (removed.length) parts.push(`${parts.length ? 'removed' : 'Removed'} ${andList(removed)} from ${name}`);
    return parts.length ? parts.join('; ') : `Updated roles of ${name}`;
  }
  return `${e.operation} ${e.entityType} ${name}`;
}
