/*
 * Effective-permission resolver (blueprint §6.1, §6.2).
 *
 *   effective(user) = super admin among their roles ? ALL
 *                   : ⋃ permissions of their (non-deleted) roles ∩ catalogue
 *
 * Inactive users never reach here: readSession() refuses them first.
 *
 * Caching: everything is keyed by the company-wide `permissionsVersion`
 * (src/models/RbacState.ts), which every RBAC write increases in the same
 * transaction. The version itself is re-read at most once per VERSION_TTL_MS,
 * so a change applies on the next request (rule R9) on every server instance,
 * at the cost of one tiny indexed read per second per instance.
 *
 * Models are imported lazily, as in src/server/auth/session.ts, so proxy.ts
 * does not pull Mongoose into its import graph.
 */
import { pairsToGrants, type GrantPair, type Grants, type Action, type ModuleKey } from "@/lib/rbac/catalogue";
import { initialRoleKeysFor, SYSTEM_ROLES } from "@/lib/rbac/default-matrix";

export type Access = {
  version: number;
  superAdmin: boolean;
  grants: Grants;
  /** The roles that produced this access (ids as strings). */
  roleIds: string[];
};

/** The subset of a role document the resolver needs. */
export type RoleLite = {
  _id: string;
  key?: string | null;
  name: string;
  superAdmin: boolean;
  grants: Grants;
};

const VERSION_TTL_MS = 1_000;
const ACCESS_MAX_ENTRIES = 5_000;

/** Union of roles. Pure, so it is unit-tested directly. */
export function computeAccess(roles: readonly RoleLite[], version: number): Access {
  const superAdmin = roles.some((r) => r.superAdmin);
  const merged: Record<string, Set<string>> = {};
  if (!superAdmin) {
    for (const role of roles) {
      for (const [module, actions] of Object.entries(role.grants)) {
        const set = (merged[module] ??= new Set());
        for (const a of actions ?? []) set.add(a);
      }
    }
  }
  // back through the catalogue: stable order, unknown pairs dropped
  const pairs: GrantPair[] = Object.entries(merged).flatMap(([module, set]) => [...set].map((action) => ({ module, action })));
  return { version, superAdmin, grants: superAdmin ? {} : pairsToGrants(pairs), roleIds: roles.map((r) => String(r._id)) };
}

/** System roles straight from code: used before the migration has created them. */
const codeRole = (key: string): RoleLite => {
  const def = SYSTEM_ROLES.find((r) => r.key === key)!;
  return { _id: `system:${key}`, key, name: def.name, superAdmin: def.superAdmin, grants: def.grants };
};

/* ------------------------------------------------------------------ *
 * Version
 * ------------------------------------------------------------------ */

let versionCache: { value: number; at: number } | null = null;

async function models() {
  const [{ connectDB }, { default: Role }, { default: RbacState, RBAC_STATE_ID }, { default: User }] = await Promise.all([
    import("@/config/dbConfig"),
    import("@/models/Role"),
    import("@/models/RbacState"),
    import("@/models/User"),
  ]);
  await connectDB();
  return { Role, RbacState, RBAC_STATE_ID, User };
}

/** The current company-wide permissions version (0 before the migration has run). */
export async function currentVersion(): Promise<number> {
  const now = Date.now();
  if (versionCache && now - versionCache.at < VERSION_TTL_MS) return versionCache.value;
  const { RbacState, RBAC_STATE_ID } = await models();
  const doc = await RbacState.findById(RBAC_STATE_ID).select("permissionsVersion").lean<{ permissionsVersion?: number } | null>();
  const value = doc?.permissionsVersion ?? 0;
  versionCache = { value, at: now };
  return value;
}

/** Called by RBAC writes after commit, so this instance sees its own change at once. */
export function noteVersion(version: number) {
  versionCache = { value: version, at: Date.now() };
}

/* ------------------------------------------------------------------ *
 * Roles (all of them: a company has a handful) per version
 * ------------------------------------------------------------------ */

let rolesCache: { version: number; byId: Map<string, RoleLite>; byKey: Map<string, RoleLite> } | null = null;

export async function rolesAt(version: number) {
  if (rolesCache && rolesCache.version === version) return rolesCache;
  const { Role } = await models();
  const docs = await Role.find({ isDeleted: { $ne: true } })
    .select("key name superAdmin permissions")
    .lean<Array<{ _id: unknown; key?: string; name: string; superAdmin?: boolean; permissions?: GrantPair[] }>>();
  const byId = new Map<string, RoleLite>();
  const byKey = new Map<string, RoleLite>();
  for (const d of docs) {
    const role: RoleLite = { _id: String(d._id), key: d.key ?? null, name: d.name, superAdmin: Boolean(d.superAdmin), grants: pairsToGrants(d.permissions) };
    byId.set(role._id, role);
    if (role.key) byKey.set(role.key, role);
  }
  rolesCache = { version, byId, byKey };
  return rolesCache;
}

/* ------------------------------------------------------------------ *
 * Access per user
 * ------------------------------------------------------------------ */

const accessCache = new Map<string, Access>();

function remember(userId: string, access: Access) {
  if (accessCache.size >= ACCESS_MAX_ENTRIES) {
    const oldest = accessCache.keys().next().value;
    if (oldest !== undefined) accessCache.delete(oldest);
  }
  accessCache.set(userId, access);
}

/**
 * The roles a user holds. A user with no assignment yet (created before the
 * migration, or by a path that has not assigned roles) falls back to the
 * system role(s) for their legacy `userType`, so nobody is locked out.
 */
export function rolesForUser(
  user: { roleIds?: unknown[] | null; userType?: string } | null,
  roles: { byId: Map<string, RoleLite>; byKey: Map<string, RoleLite> }
): RoleLite[] {
  const ids = (user?.roleIds ?? []).map(String);
  if (ids.length) return ids.map((id) => roles.byId.get(id)).filter((r): r is RoleLite => Boolean(r));
  return initialRoleKeysFor(user?.userType).map((key) => roles.byKey.get(key) ?? codeRole(key));
}

/** Effective permissions for a user, cached until the permissions version changes. Throws on a DB failure. */
export async function resolveAccess(userId: string): Promise<Access> {
  const version = await currentVersion();
  const hit = accessCache.get(userId);
  if (hit && hit.version === version) return hit;

  const { User } = await models();
  const [user, roles] = await Promise.all([
    User.findById(userId).select("roleIds userType").lean<{ roleIds?: unknown[]; userType?: string } | null>(),
    rolesAt(version),
  ]);
  const access = computeAccess(rolesForUser(user, roles), version);
  remember(userId, access);
  return access;
}

/** Drops cached access (one user, or everyone). */
export function forgetAccess(userId?: string) {
  if (userId) accessCache.delete(userId);
  else accessCache.clear();
}

export type { Action, ModuleKey };
