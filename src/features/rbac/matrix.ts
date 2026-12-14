/*
 * Pure helpers behind the role editor, the user access panel and the audit
 * log (RBAC blueprint §8). No React, no fetch: everything here is unit-tested
 * in tests/rbac/ui-matrix.test.ts.
 *
 * A matrix is the catalogue's `Grants` shape, { "LV-REQ": ["view", "approve"] }.
 * Every helper returns a NEW, normalised matrix: actions in catalogue order,
 * no unsupported actions, no empty rows, and `view` present on every row that
 * holds anything (rule A1: any action implies view).
 */
import { ACTIONS, ACTION_LABELS, MODULES, getModule, supports } from "@/lib/rbac/catalogue";
import type { Action, Grants, ModuleDef } from "@/lib/rbac/catalogue";

export type Matrix = Record<string, Action[]>;

/** Checkbox state of a row or a column. */
export type TriState = "all" | "some" | "none";

const ORDER = new Map<string, number>(ACTIONS.map((a, i) => [a, i]));

/** Catalogue order, supported only, de-duplicated, view implied; an empty row is dropped. */
function setRow(grants: Matrix, moduleKey: string, actions: Iterable<string>): Matrix {
  const def = getModule(moduleKey);
  const next: Matrix = { ...grants };
  if (!def) {
    delete next[moduleKey];
    return next;
  }
  const wanted = new Set<string>([...actions].filter((a) => def.actions.includes(a as Action)));
  if (wanted.size > 0) wanted.add("view");
  const kept = def.actions.filter((a) => wanted.has(a));
  if (kept.length) next[moduleKey] = kept;
  else delete next[moduleKey];
  return next;
}

/** Any stored/wire matrix → a clean Matrix (unknown modules and actions dropped). */
export function cleanGrants(grants: Grants | Record<string, readonly string[] | undefined> | null | undefined): Matrix {
  let out: Matrix = {};
  for (const [moduleKey, actions] of Object.entries(grants ?? {})) {
    if (!getModule(moduleKey) || !actions?.length) continue;
    out = setRow(out, moduleKey, actions);
  }
  return out;
}

/** Every supported action on every module: how a super-admin role is drawn. */
export function everyGrant(): Matrix {
  const out: Matrix = {};
  for (const m of MODULES) out[m.key] = [...m.actions];
  return out;
}

export const has = (grants: Matrix, moduleKey: string, action: string) =>
  grants[moduleKey]?.includes(action as Action) ?? false;

/**
 * Tick or untick one box.
 *  - ticking any action also ticks view;
 *  - unticking view clears the whole row (nothing can be held without view);
 *  - unsupported actions are ignored.
 */
export function toggleAction(grants: Matrix, moduleKey: string, action: Action, on: boolean): Matrix {
  if (!supports(moduleKey, action)) return grants;
  const current = new Set<string>(grants[moduleKey] ?? []);
  if (on) {
    current.add(action);
  } else if (action === "view") {
    current.clear();
  } else {
    current.delete(action);
  }
  return setRow(grants, moduleKey, current);
}

/** Row toggle: every supported action of the module, or none. */
export function toggleRow(grants: Matrix, moduleKey: string, on: boolean): Matrix {
  const def = getModule(moduleKey);
  if (!def) return grants;
  return setRow(grants, moduleKey, on ? def.actions : []);
}

/** Column toggle across a set of modules (a group): only modules supporting the action are touched. */
export function toggleColumn(grants: Matrix, moduleKeys: readonly string[], action: Action, on: boolean): Matrix {
  let next = grants;
  for (const key of moduleKeys) next = toggleAction(next, key, action, on);
  return next;
}

export function rowState(grants: Matrix, moduleKey: string): TriState {
  const def = getModule(moduleKey);
  const held = grants[moduleKey]?.length ?? 0;
  if (!def || held === 0) return "none";
  return held >= def.actions.length ? "all" : "some";
}

export function columnState(grants: Matrix, moduleKeys: readonly string[], action: Action): TriState {
  const relevant = moduleKeys.filter((key) => supports(key, action));
  if (relevant.length === 0) return "none";
  const held = relevant.filter((key) => has(grants, key, action)).length;
  return held === 0 ? "none" : held === relevant.length ? "all" : "some";
}

/* ---------- grouping and search ---------- */

export type ModuleGroup = { group: string; modules: ModuleDef[] };

/** Modules whose name or key matches `query` (case-insensitive), grouped in catalogue order. */
export function groupModules(query = "", modules: readonly ModuleDef[] = MODULES): ModuleGroup[] {
  const needle = query.trim().toLowerCase();
  const groups: ModuleGroup[] = [];
  for (const m of modules) {
    if (needle && !m.name.toLowerCase().includes(needle) && !m.key.toLowerCase().includes(needle)) continue;
    let group = groups.find((g) => g.group === m.group);
    if (!group) groups.push((group = { group: m.group, modules: [] }));
    group.modules.push(m);
  }
  return groups;
}

/* ---------- diffing ---------- */

export type ModuleChange = { module: string; actions: Action[] };
export type GrantsDiff = { granted: ModuleChange[]; removed: ModuleChange[] };

/** What moves from `before` to `after`, per module, in catalogue order. */
export function diffGrants(before: Matrix, after: Matrix): GrantsDiff {
  const granted: ModuleChange[] = [];
  const removed: ModuleChange[] = [];
  for (const m of MODULES) {
    const was = new Set<string>(before[m.key] ?? []);
    const now = new Set<string>(after[m.key] ?? []);
    const added = m.actions.filter((a) => now.has(a) && !was.has(a));
    const gone = m.actions.filter((a) => was.has(a) && !now.has(a));
    if (added.length) granted.push({ module: m.key, actions: [...added] });
    if (gone.length) removed.push({ module: m.key, actions: [...gone] });
  }
  return { granted, removed };
}

/** Number of (module, action) boxes that differ. */
export const changeCount = (diff: GrantsDiff) =>
  [...diff.granted, ...diff.removed].reduce((sum, change) => sum + change.actions.length, 0);

/** Does the diff touch a sensitive module (rule R8: a reason is then required)? */
export const touchesSensitive = (diff: GrantsDiff) =>
  [...diff.granted, ...diff.removed].some((change) => getModule(change.module)?.sensitive);

/** "Leave requests (all): Approve, Export" */
export const describeChange = (change: ModuleChange) =>
  `${getModule(change.module)?.name ?? change.module}: ${change.actions.map((a) => ACTION_LABELS[a]).join(", ")}`;

/** A role that carries a sensitive right: super admin, or any grant on a sensitive module. */
export function isSensitiveRole(role: { superAdmin?: boolean; grants?: Grants | Matrix | null }): boolean {
  if (role.superAdmin) return true;
  return Object.entries(role.grants ?? {}).some(([key, actions]) => (actions?.length ?? 0) > 0 && getModule(key)?.sensitive);
}

/** Roles added and removed between two id lists. */
export function diffIds(before: readonly string[], after: readonly string[]) {
  const was = new Set(before);
  const now = new Set(after);
  return { added: after.filter((id) => !was.has(id)), removed: before.filter((id) => !now.has(id)) };
}

export const sameIds = (a: readonly string[], b: readonly string[]) => {
  const { added, removed } = diffIds(a, b);
  return added.length === 0 && removed.length === 0;
};

/* ---------- audit rows ---------- */

type Snapshot = Record<string, unknown> | null | undefined;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * The grants inside an audit snapshot, whatever form the server stored them in:
 *  - `{ grants: { "LV-REQ": ["view"] } }`
 *  - `{ permissions: ["LV-REQ:view", …] }` (the migration's form)
 *  - `{ permissions: [{ module, action }, …] }` (the stored role form)
 *  - a bare grants object.
 * `superAdmin: true` expands to every grant.
 */
export function snapshotGrants(snapshot: Snapshot): Matrix | null {
  if (!isRecord(snapshot)) return null;
  if (snapshot.superAdmin === true) return everyGrant();
  if (isRecord(snapshot.grants)) return cleanGrants(snapshot.grants as Record<string, string[]>);
  if (Array.isArray(snapshot.permissions)) {
    const raw: Record<string, string[]> = {};
    for (const item of snapshot.permissions) {
      let moduleKey: string | undefined;
      let action: string | undefined;
      if (typeof item === "string") {
        const at = item.lastIndexOf(":");
        moduleKey = item.slice(0, at);
        action = item.slice(at + 1);
      } else if (isRecord(item)) {
        moduleKey = String(item.module ?? "");
        action = String(item.action ?? "");
      }
      if (moduleKey && action) (raw[moduleKey] ??= []).push(action);
    }
    return cleanGrants(raw);
  }
  const keys = Object.keys(snapshot);
  if (keys.length && keys.every((key) => getModule(key) && Array.isArray(snapshot[key]))) {
    return cleanGrants(snapshot as Record<string, string[]>);
  }
  return null;
}

/** The role names (or ids, when no name is known) inside a user_roles snapshot. */
export function snapshotRoles(snapshot: Snapshot, names: ReadonlyMap<string, string> = new Map()): string[] | null {
  if (!isRecord(snapshot)) return null;
  if (Array.isArray(snapshot.roles)) {
    return snapshot.roles.map((role) =>
      isRecord(role) ? String(role.name ?? names.get(String(role._id)) ?? role._id ?? "") : names.get(String(role)) ?? String(role)
    );
  }
  if (Array.isArray(snapshot.roleNames)) return snapshot.roleNames.map(String);
  if (Array.isArray(snapshot.roleIds)) return snapshot.roleIds.map((id) => names.get(String(id)) ?? String(id));
  if (Array.isArray(snapshot.roleKeys)) return snapshot.roleKeys.map(String);
  return null;
}

export type AuditLike = {
  entityType: string;
  operation: string;
  entityName?: string | null;
  before?: Snapshot;
  after?: Snapshot;
};

const list = (items: string[]) =>
  items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;

const actionWords = (change: ModuleChange) => `${change.module} ${change.actions.join(", ")}`;

/**
 * One audit row as a sentence: "Granted LV-REQ approve to Recruiter",
 * "Assigned Recruiter to Priya", "Created role Recruiter".
 */
export function auditSentence(entry: AuditLike, roleNames: ReadonlyMap<string, string> = new Map()): string {
  const name = entry.entityName || "(unnamed)";
  const before = isRecord(entry.before) ? entry.before : null;
  const after = isRecord(entry.after) ? entry.after : null;

  if (entry.entityType === "role") {
    if (entry.operation === "create") {
      const from = after && typeof after.copiedFromName === "string" ? ` (copied from ${after.copiedFromName})` : "";
      return `Created role ${name}${from}`;
    }
    if (entry.operation === "delete") return `Deleted role ${name}`;
    const parts: string[] = [];
    if (before && after && before.name !== after.name && after.name !== undefined) parts.push(`Renamed role ${String(before.name)} to ${String(after.name)}`);
    if (before && after && (before.description ?? "") !== (after.description ?? "") && after.description !== undefined) {
      parts.push(`${parts.length ? "updated" : "Updated"} the description of ${String(after.name ?? name)}`);
    }
    const grantsChanged = diffGrants(snapshotGrants(before) ?? {}, snapshotGrants(after) ?? {});
    if (parts.length === 0 && changeCount(grantsChanged) > 0) return permissionsSentence(grantsChanged, name);
    return parts.length ? parts.join("; ") : `Updated role ${name}`;
  }

  if (entry.entityType === "role_permissions") {
    const diff = diffGrants(snapshotGrants(before) ?? {}, snapshotGrants(after) ?? {});
    return permissionsSentence(diff, name);
  }

  if (entry.entityType === "user_roles") {
    const was = snapshotRoles(before, roleNames) ?? [];
    const now = snapshotRoles(after, roleNames) ?? [];
    const { added, removed } = diffIds(was, now);
    const parts: string[] = [];
    if (added.length) parts.push(`Assigned ${list(added)} to ${name}`);
    if (removed.length) parts.push(`${parts.length ? "removed" : "Removed"} ${list(removed)} from ${name}`);
    return parts.length ? parts.join("; ") : `Updated roles of ${name}`;
  }

  return `${entry.operation} ${entry.entityType} ${name}`;
}

function permissionsSentence(diff: GrantsDiff, roleName: string) {
  const parts: string[] = [];
  if (diff.granted.length) parts.push(`Granted ${diff.granted.map(actionWords).join("; ")} to ${roleName}`);
  if (diff.removed.length) parts.push(`${parts.length ? "removed" : "Removed"} ${diff.removed.map(actionWords).join("; ")} from ${roleName}`);
  return parts.length ? parts.join("; ") : `Saved permissions of ${roleName} (no change)`;
}

/** Human labels for the audit entity types. */
export const ENTITY_TYPE_LABELS: Record<string, string> = {
  role: "Role",
  role_permissions: "Role permissions",
  user_roles: "User roles",
};

/** Shortest reason accepted for a sensitive change (rule R8). */
export const MIN_REASON = 10;
