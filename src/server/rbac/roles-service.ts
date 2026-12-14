/*
 * RBAC administration service: roles, role matrices and user role assignments.
 *
 * Every rule decision is a pure function in ./rules.ts; this file orders them,
 * loads what they need and writes the result. Every write:
 *  - checks the `revision` it was sent (R14) in the update filter, so it is atomic;
 *  - increases RbacState.permissionsVersion and writes ONE audit row in the SAME
 *    transaction (R9, R15);
 *  - after commit, tells this instance's resolver cache about the new version.
 *
 * Storage goes through a small `RbacStore` interface. The app uses the Mongoose
 * one at the bottom of this file; tests/rbac/roles-service.test.ts drives the
 * same service with an in-memory store. Models are imported lazily, as in the
 * resolver, so importing this module never opens a connection by itself.
 */
import { allGrants, grantsToPairs, GrantError, normaliseGrants, pairsToGrants, type GrantPair, type Grants } from "@/lib/rbac/catalogue";
import type { AccessLike } from "@/lib/rbac/can";
import { initialRoleKeysFor, SYSTEM_ROLES } from "@/lib/rbac/default-matrix";
import { HttpError, forgetAccountFreshness } from "@/server/auth/session";
import { messages } from "@/server/http/messages";
import { isObjectId } from "@/server/http/object-id";
import { assertKeepsASuperAdmin } from "@/server/rbac/guards";
import { computeAccess, forgetAccess, noteVersion } from "@/server/rbac/resolver";
import { auditRow, fullName, type AuditMeta, type AuditRow } from "@/server/rbac/audit";
import * as rules from "@/server/rbac/rules";
import type { RuleRole, Violation } from "@/server/rbac/rules";

/* ------------------------------------------------------------------ *
 * Types
 * ------------------------------------------------------------------ */

export type Caller = { _id: string; actorId?: string | null; access: AccessLike };

export type StoredRole = {
  _id: string;
  key: string | null;
  name: string;
  description: string;
  isSystem: boolean;
  superAdmin: boolean;
  revision: number;
  permissions: GrantPair[];
  copiedFrom: string | null;
  updatedAt: Date | string | null;
  updatedBy: string | null;
};

export type StoredUser = {
  _id: string;
  roleIds?: string[] | null;
  rolesRevision?: number | null;
  userType?: string;
  firstName?: string;
  lastName?: string;
};

export type NewRole = {
  name: string;
  nameLower: string;
  description: string;
  isSystem: false;
  superAdmin: false;
  permissions: GrantPair[];
  copiedFrom: string | null;
  revision: 1;
  createdBy: string;
  updatedBy: string;
};

export type RoleSet = Partial<{
  name: string;
  nameLower: string;
  description: string;
  permissions: GrantPair[];
  revision: number;
  updatedBy: string;
  isDeleted: boolean;
  deletedAt: Date;
}>;

export type UserRolesSet = {
  roleIds: string[];
  rolesRevision: number;
  userType: "employer" | "employee";
  isAdmin: boolean;
  role: string;
};

/** Writes, all inside one transaction. */
export interface RbacTx {
  findLiveRoleByName(nameLower: string): Promise<{ _id: string } | null>;
  insertRole(doc: NewRole): Promise<string>;
  /** Applies `set` only if the live role still has `revision`. False otherwise. */
  updateRole(id: string, revision: number, set: RoleSet): Promise<boolean>;
  countHolders(roleId: string): Promise<number>;
  /** Applies `set` only if the user's rolesRevision (missing = 1) is still `revision`. */
  updateUserRoles(id: string, revision: number, set: UserRolesSet): Promise<boolean>;
  /** Upserts RbacState and returns the new permissionsVersion. */
  bumpVersion(): Promise<number>;
  audit(row: AuditRow): Promise<void>;
}

export type UserCounts = {
  /** roleId → users whose roleIds contain it. */
  byRole: Record<string, number>;
  /** users with no roleIds yet, who hold the system roles by legacy userType. */
  unassignedEmployers: number;
  unassignedOthers: number;
};

export interface RbacStore {
  /** Every live (not deleted) role. */
  listRoles(): Promise<StoredRole[]>;
  findRole(id: string): Promise<StoredRole | null>;
  userCounts(): Promise<UserCounts>;
  userNames(ids: string[]): Promise<Record<string, string>>;
  findUser(id: string): Promise<StoredUser | null>;
  transaction<T>(fn: (tx: RbacTx) => Promise<T>): Promise<T>;
}

export type RoleDto = {
  _id: string;
  key: string | null;
  name: string;
  description: string;
  isSystem: boolean;
  superAdmin: boolean;
  revision: number;
  userCount: number;
  grants: Grants;
  copiedFrom: string | null;
  updatedAt: Date | string | null;
  updatedBy: { _id: string; name: string } | null;
};

export type UserRolesView = {
  userId: string;
  revision: number;
  roleIds: string[];
  roles: Array<{ _id: string; key: string | null; name: string; superAdmin: boolean }>;
  effective: { superAdmin: boolean; grants: Grants };
  sources: Record<string, string[]>;
  assignable: string[];
  self: boolean;
};

export type Deps = {
  /** Rule R5 (src/server/rbac/guards.ts). */
  keepsASuperAdmin: (userId: string, stillSuperAfter: boolean) => Promise<void>;
  /** After-commit cache invalidation. */
  afterCommit: (version: number, userId?: string) => void;
};

/* ------------------------------------------------------------------ *
 * Helpers
 * ------------------------------------------------------------------ */

function enforce(v: Violation | null | undefined): void {
  if (v) throw new HttpError(v.message, v.status, v.code, v.details);
}

function unwrap<T extends object>(value: T | Violation): T {
  if (rules.isViolation(value)) throw new HttpError(value.message, value.status, value.code, value.details);
  return value as T;
}

const badId = (field?: string) => new HttpError(messages.errors.missingId, 400, "INVALID_ID", field ? { field } : undefined);
const roleNotFound = () => new HttpError("Role not found.", 404, "NOT_FOUND");
const userNotFound = () => new HttpError(messages.auth.noUser, 404, "NOT_FOUND");

function requireRevision(raw: unknown): number {
  const revision = rules.parseRevision(raw);
  if (revision === null) enforce(rules.REVISION_REQUIRED);
  return revision!;
}

const isDuplicateKey = (error: unknown) =>
  Boolean(error && typeof error === "object" && (error as { code?: unknown }).code === 11000);

const duplicateNameError = (name: string) => {
  const v = rules.duplicateName(name, { _id: "" })!;
  return new HttpError(v.message, v.status, v.code, v.details);
};

/** Thrown inside a transaction when the revision filter matched nothing. */
class StaleRevision extends Error {}

const toRuleRole = (r: StoredRole): RuleRole => ({
  _id: r._id,
  key: r.key,
  name: r.name,
  isSystem: r.isSystem,
  superAdmin: r.superAdmin,
  grants: pairsToGrants(r.permissions),
});

/** A system role straight from code, for a database the migration has not reached. */
const codeRole = (key: string): StoredRole => {
  const def = SYSTEM_ROLES.find((r) => r.key === key)!;
  return {
    _id: `system:${key}`,
    key,
    name: def.name,
    description: def.description,
    isSystem: true,
    superAdmin: def.superAdmin,
    revision: 1,
    permissions: grantsToPairs(def.grants),
    copiedFrom: null,
    updatedAt: null,
    updatedBy: null,
  };
};

/** The roles a user holds; a user with no roleIds holds the system roles for their userType (as the resolver). */
function heldRoles(user: StoredUser, byId: Map<string, StoredRole>, byKey: Map<string, StoredRole>): StoredRole[] {
  const ids = (user.roleIds ?? []).map(String);
  if (ids.length) return ids.map((id) => byId.get(id)).filter((r): r is StoredRole => Boolean(r));
  return initialRoleKeysFor(user.userType).map((key) => byKey.get(key) ?? codeRole(key));
}

const indexRoles = (roles: StoredRole[]) => ({
  byId: new Map(roles.map((r) => [r._id, r])),
  byKey: new Map(roles.filter((r) => r.key).map((r) => [r.key as string, r])),
});

const SORT = (a: StoredRole, b: StoredRole) =>
  Number(b.isSystem) - Number(a.isSystem) || a.name.localeCompare(b.name, undefined, { sensitivity: "base" });

function countFor(role: StoredRole, counts: UserCounts): number {
  let n = counts.byRole[role._id] ?? 0;
  if (role.key === "employee") n += counts.unassignedEmployers + counts.unassignedOthers;
  if (role.key === "admin") n += counts.unassignedEmployers;
  return n;
}

function toDto(role: StoredRole, counts: UserCounts, names: Record<string, string>): RoleDto {
  return {
    _id: role._id,
    key: role.key ?? null,
    name: role.name,
    description: role.description ?? "",
    isSystem: role.isSystem,
    superAdmin: role.superAdmin,
    revision: role.revision ?? 1,
    userCount: countFor(role, counts),
    grants: rules.displayGrants(toRuleRole(role)),
    copiedFrom: role.copiedFrom ?? null,
    updatedAt: role.updatedAt ?? null,
    updatedBy: role.updatedBy ? { _id: role.updatedBy, name: names[role.updatedBy] ?? "Unknown user" } : null,
  };
}

const auditGrants = (role: StoredRole) => pairsToGrants(role.permissions);

/* ------------------------------------------------------------------ *
 * The service
 * ------------------------------------------------------------------ */

export function createRolesService(store: RbacStore, deps: Partial<Deps> = {}) {
  const keepsASuperAdmin = deps.keepsASuperAdmin ?? assertKeepsASuperAdmin;
  const afterCommit =
    deps.afterCommit ??
    ((version: number, userId?: string) => {
      noteVersion(version);
      if (userId) {
        forgetAccess(userId);
        forgetAccountFreshness(userId);
      }
    });

  async function dtos(roles: StoredRole[]): Promise<RoleDto[]> {
    const [counts, names] = await Promise.all([
      store.userCounts(),
      store.userNames([...new Set(roles.map((r) => r.updatedBy).filter((id): id is string => Boolean(id)))]),
    ]);
    return roles.map((r) => toDto(r, counts, names));
  }

  async function loadRole(roleId: string): Promise<StoredRole> {
    if (!isObjectId(roleId)) throw badId("roleId");
    const role = await store.findRole(roleId);
    if (!role) throw roleNotFound();
    return role;
  }

  async function roleConflict(roleId: string): Promise<never> {
    const fresh = await store.findRole(roleId);
    if (!fresh) throw roleNotFound();
    enforce(rules.revisionConflict(-1, fresh.revision));
    throw roleNotFound(); // unreachable: -1 never matches
  }

  async function userConflict(userId: string): Promise<never> {
    const fresh = await store.findUser(userId);
    if (!fresh) throw userNotFound();
    enforce(rules.revisionConflict(-1, fresh.rolesRevision ?? 1));
    throw userNotFound();
  }

  /** Runs a role write; maps a stale revision and a duplicate-name index error. */
  async function roleWrite<T>(roleId: string | null, name: string | null, fn: (tx: RbacTx) => Promise<T>): Promise<T> {
    try {
      return await store.transaction(fn);
    } catch (error) {
      if (error instanceof StaleRevision && roleId) return roleConflict(roleId);
      if (isDuplicateKey(error) && name) throw duplicateNameError(name);
      throw error;
    }
  }

  async function getRole(roleId: string): Promise<RoleDto> {
    return (await dtos([await loadRole(roleId)]))[0];
  }

  async function userView(caller: Caller, user: StoredUser, liveRoles?: StoredRole[]): Promise<UserRolesView> {
    const roles = liveRoles ?? (await store.listRoles());
    const { byId, byKey } = indexRoles(roles);
    const held = heldRoles(user, byId, byKey);
    const heldRules = held.map(toRuleRole);
    const access = computeAccess(heldRules.map((r) => ({ ...r, superAdmin: Boolean(r.superAdmin) })), 0);
    const self = rules.isSelf(user._id, caller);
    return {
      userId: user._id,
      revision: user.rolesRevision ?? 1,
      roleIds: held.map((r) => r._id),
      roles: held.map((r) => ({ _id: r._id, key: r.key ?? null, name: r.name, superAdmin: r.superAdmin })),
      effective: { superAdmin: access.superAdmin, grants: access.superAdmin ? allGrants() : access.grants },
      sources: rules.permissionSources(heldRules),
      assignable: self ? [] : [...roles].sort(SORT).filter((r) => rules.canAssignRole(caller.access, toRuleRole(r))).map((r) => r._id),
      self,
    };
  }

  return {
    /* ── roles ─────────────────────────────────────────────────────── */

    async listRoles(): Promise<RoleDto[]> {
      const roles = (await store.listRoles()).sort(SORT);
      return dtos(roles);
    },

    getRole,

    async createRole(caller: Caller, meta: AuditMeta | null, body: Record<string, unknown>): Promise<RoleDto> {
      const { name } = unwrap(rules.validateRoleName(body.name));
      const { description } = unwrap(rules.validateDescription(body.description));

      let source: StoredRole | null = null;
      const copyFrom = body.copyFromRoleId;
      if (copyFrom !== undefined && copyFrom !== null && copyFrom !== "") {
        if (!isObjectId(copyFrom)) throw badId("copyFromRoleId");
        source = await store.findRole(copyFrom);
        if (!source) throw roleNotFound();
      }
      // copying a super-admin role gives a NORMAL role holding every action explicitly
      const grants: Grants = source ? rules.displayGrants(toRuleRole(source)) : {};
      enforce(rules.copyEscalation(caller.access, grants));
      const reason = rules.cleanReason(body.reason);

      const { id, version } = await roleWrite(null, name, async (tx) => {
        enforce(rules.duplicateName(name, await tx.findLiveRoleByName(rules.nameKey(name))));
        const id = await tx.insertRole({
          name,
          nameLower: rules.nameKey(name),
          description,
          isSystem: false,
          superAdmin: false,
          permissions: grantsToPairs(grants),
          copiedFrom: source?._id ?? null,
          revision: 1,
          createdBy: caller._id,
          updatedBy: caller._id,
        });
        const version = await tx.bumpVersion();
        await tx.audit(
          auditRow(caller, meta, {
            entityType: "role",
            entityId: id,
            operation: "create",
            before: null,
            after: { name, description, grants, copiedFrom: source?._id ?? null },
            reason,
          })
        );
        return { id, version };
      });
      afterCommit(version);
      return getRole(id);
    },

    async updateRole(caller: Caller, meta: AuditMeta | null, roleId: string, body: Record<string, unknown>): Promise<RoleDto> {
      const role = await loadRole(roleId);
      enforce(rules.systemRoleLocked(role));
      const revision = requireRevision(body.revision);
      const name = body.name === undefined ? role.name : unwrap(rules.validateRoleName(body.name)).name;
      const description =
        body.description === undefined ? role.description ?? "" : unwrap(rules.validateDescription(body.description)).description;
      enforce(rules.revisionConflict(revision, role.revision));

      const version = await roleWrite(roleId, name, async (tx) => {
        if (rules.nameKey(name) !== rules.nameKey(role.name)) {
          enforce(rules.duplicateName(name, await tx.findLiveRoleByName(rules.nameKey(name)), roleId));
        }
        const updated = await tx.updateRole(roleId, revision, {
          name,
          nameLower: rules.nameKey(name),
          description,
          revision: revision + 1,
          updatedBy: caller._id,
        });
        if (!updated) throw new StaleRevision();
        const version = await tx.bumpVersion();
        await tx.audit(
          auditRow(caller, meta, {
            entityType: "role",
            entityId: roleId,
            operation: "update",
            before: { name: role.name, description: role.description ?? "" },
            after: { name, description },
            reason: rules.cleanReason(body.reason),
          })
        );
        return version;
      });
      afterCommit(version);
      return getRole(roleId);
    },

    async replacePermissions(caller: Caller, meta: AuditMeta | null, roleId: string, body: Record<string, unknown>): Promise<RoleDto> {
      const role = await loadRole(roleId);
      enforce(rules.systemPermissionsLocked(role));
      const revision = requireRevision(body.revision);
      const input = rules.parseGrantsInput(body.grants);
      if (!input) throw new HttpError("`grants` must be an object of { module: actions[] }.", 400, "INVALID_INPUT", { field: "grants" });
      enforce(rules.revisionConflict(revision, role.revision));

      let next: Grants;
      try {
        next = normaliseGrants(input);
      } catch (error) {
        if (error instanceof GrantError) throw new HttpError(error.message, 422, error.code, error.details);
        throw error;
      }
      const before = auditGrants(role);
      enforce(rules.matrixEscalation(caller.access, before, next));
      const reason = rules.cleanReason(body.reason);
      enforce(rules.reasonRequired(rules.matrixNeedsReason(before, next), reason));

      const version = await roleWrite(roleId, null, async (tx) => {
        const updated = await tx.updateRole(roleId, revision, {
          permissions: grantsToPairs(next),
          revision: revision + 1,
          updatedBy: caller._id,
        });
        if (!updated) throw new StaleRevision();
        const version = await tx.bumpVersion();
        await tx.audit(
          auditRow(caller, meta, {
            entityType: "role_permissions",
            entityId: roleId,
            operation: "update",
            before,
            after: next,
            reason,
          })
        );
        return version;
      });
      afterCommit(version);
      return getRole(roleId);
    },

    async deleteRole(caller: Caller, meta: AuditMeta | null, roleId: string, body: Record<string, unknown>): Promise<{ _id: string }> {
      const role = await loadRole(roleId);
      enforce(rules.systemRoleLocked(role));
      const revision = requireRevision(body.revision);
      enforce(rules.revisionConflict(revision, role.revision));

      const version = await roleWrite(roleId, null, async (tx) => {
        enforce(rules.roleInUse(await tx.countHolders(roleId)));
        const updated = await tx.updateRole(roleId, revision, {
          isDeleted: true,
          deletedAt: new Date(),
          revision: revision + 1,
          updatedBy: caller._id,
        });
        if (!updated) throw new StaleRevision();
        const version = await tx.bumpVersion();
        await tx.audit(
          auditRow(caller, meta, {
            entityType: "role",
            entityId: roleId,
            operation: "delete",
            before: { name: role.name, description: role.description ?? "", grants: auditGrants(role) },
            after: null,
            reason: rules.cleanReason(body.reason),
          })
        );
        return version;
      });
      afterCommit(version);
      return { _id: roleId };
    },

    /* ── user assignments ──────────────────────────────────────────── */

    async getUserRoles(caller: Caller, userId: string): Promise<UserRolesView> {
      if (!isObjectId(userId)) throw badId("userId");
      const user = await store.findUser(userId);
      if (!user) throw userNotFound();
      return userView(caller, user);
    },

    async setUserRoles(caller: Caller, meta: AuditMeta | null, userId: string, body: Record<string, unknown>): Promise<UserRolesView> {
      if (!isObjectId(userId)) throw badId("userId");
      const requested = rules.parseRoleIds(body.roleIds);
      if (!requested) throw new HttpError("`roleIds` must be a list of role ids.", 400, "INVALID_INPUT", { field: "roleIds" });
      if (requested.some((id) => !isObjectId(id))) throw badId("roleIds");
      const revision = requireRevision(body.revision);
      enforce(rules.selfAssignment(userId, caller));

      const user = await store.findUser(userId);
      if (!user) throw userNotFound();

      const roles = await store.listRoles();
      const { byId, byKey } = indexRoles(roles);
      const unknown = [...new Set(requested)].filter((id) => !byId.has(id));
      if (unknown.length) throw new HttpError("Role not found.", 404, "NOT_FOUND", { roleIds: unknown });

      enforce(rules.revisionConflict(revision, user.rolesRevision ?? 1));

      const nextIds = rules.withEmployeeRole(requested, byKey.get("employee")?._id);
      const beforeRoles = heldRoles(user, byId, byKey);
      const beforeIds = beforeRoles.map((r) => r._id).filter((id) => !id.startsWith("system:"));
      const { added, removed } = rules.diffIds(beforeIds, nextIds);
      const changed = [...added, ...removed].map((id) => byId.get(id)).filter((r): r is StoredRole => Boolean(r)).map(toRuleRole);

      // The Employee role is always kept, so adding it back is not a grant the caller chose (R7 skips it).
      const employeeId = String(byKey.get("employee")?._id ?? "");
      enforce(rules.assignmentEscalation(caller.access, changed.filter((r) => String(r._id) !== employeeId)));
      const reason = rules.cleanReason(body.reason);
      enforce(rules.reasonRequired(rules.assignmentNeedsReason(changed), reason));

      const afterRoles = nextIds.map((id) => byId.get(id)!);
      await keepsASuperAdmin(userId, afterRoles.some((r) => r.superAdmin));

      // nothing to change, and the assignment is already stored: no write, no audit
      if (!added.length && !removed.length && (user.roleIds ?? []).length) return userView(caller, user, roles);

      const set: UserRolesSet = { roleIds: nextIds, rolesRevision: revision + 1, ...rules.legacyFields(afterRoles) };
      let version: number;
      try {
        version = await store.transaction(async (tx) => {
          if (!(await tx.updateUserRoles(userId, revision, set))) throw new StaleRevision();
          const version = await tx.bumpVersion();
          await tx.audit(
            auditRow(caller, meta, {
              entityType: "user_roles",
              entityId: userId,
              operation: "update",
              before: { roleIds: beforeIds, roleNames: beforeRoles.map((r) => r.name) },
              after: { roleIds: nextIds, roleNames: afterRoles.map((r) => r.name) },
              reason,
            })
          );
          return version;
        });
      } catch (error) {
        if (error instanceof StaleRevision) return userConflict(userId);
        throw error;
      }
      afterCommit(version, userId);
      return userView(caller, { ...user, roleIds: nextIds, rolesRevision: revision + 1, userType: set.userType }, roles);
    },
  };
}

export type RolesService = ReturnType<typeof createRolesService>;

/* ------------------------------------------------------------------ *
 * The Mongoose store
 * ------------------------------------------------------------------ */

async function models() {
  const [{ connectDB }, { default: mongoose }, { default: Role }, { default: User }, { default: RbacState, RBAC_STATE_ID }, { default: RbacAudit }] =
    await Promise.all([
      import("@/config/dbConfig"),
      import("mongoose"),
      import("@/models/Role"),
      import("@/models/User"),
      import("@/models/RbacState"),
      import("@/models/RbacAudit"),
    ]);
  await connectDB();
  return { mongoose, Role, User, RbacState, RBAC_STATE_ID, RbacAudit };
}

type RoleLean = {
  _id: unknown;
  key?: string | null;
  name: string;
  description?: string;
  isSystem?: boolean;
  superAdmin?: boolean;
  revision?: number;
  permissions?: GrantPair[];
  copiedFrom?: unknown;
  updatedAt?: Date;
  updatedBy?: unknown;
};

const fromLean = (d: RoleLean): StoredRole => ({
  _id: String(d._id),
  key: d.key ?? null,
  name: d.name,
  description: d.description ?? "",
  isSystem: Boolean(d.isSystem),
  superAdmin: Boolean(d.superAdmin),
  revision: d.revision ?? 1,
  permissions: (d.permissions ?? []).map((p) => ({ module: p.module, action: p.action })),
  copiedFrom: d.copiedFrom ? String(d.copiedFrom) : null,
  updatedAt: d.updatedAt ?? null,
  updatedBy: d.updatedBy ? String(d.updatedBy) : null,
});

const LIVE = { isDeleted: { $ne: true } };
const NO_ROLES = { $or: [{ roleIds: { $exists: false } }, { roleIds: null }, { roleIds: { $size: 0 } }] };

export const mongooseStore: RbacStore = {
  async listRoles() {
    const { Role } = await models();
    return (await Role.find(LIVE).lean<RoleLean[]>()).map(fromLean);
  },

  async findRole(id) {
    const { Role } = await models();
    const doc = await Role.findOne({ _id: id, ...LIVE }).lean<RoleLean | null>();
    return doc ? fromLean(doc) : null;
  },

  async userCounts() {
    const { User } = await models();
    const [byRole, unassigned] = await Promise.all([
      User.aggregate<{ _id: unknown; n: number }>([
        { $match: { "roleIds.0": { $exists: true } } },
        { $unwind: "$roleIds" },
        { $group: { _id: "$roleIds", n: { $sum: 1 } } },
      ]),
      User.aggregate<{ _id: string | null; n: number }>([{ $match: NO_ROLES }, { $group: { _id: "$userType", n: { $sum: 1 } } }]),
    ]);
    const counts: UserCounts = { byRole: {}, unassignedEmployers: 0, unassignedOthers: 0 };
    for (const r of byRole) counts.byRole[String(r._id)] = r.n;
    for (const u of unassigned) {
      if (u._id === "employer") counts.unassignedEmployers += u.n;
      else counts.unassignedOthers += u.n;
    }
    return counts;
  },

  async userNames(ids) {
    const valid = ids.filter((id) => isObjectId(id));
    if (!valid.length) return {};
    const { User } = await models();
    const users = await User.find({ _id: { $in: valid } })
      .select("firstName lastName")
      .lean<Array<{ _id: unknown; firstName?: string; lastName?: string }>>();
    return Object.fromEntries(users.map((u) => [String(u._id), fullName(u) || "Unknown user"]));
  },

  async findUser(id) {
    const { User } = await models();
    const u = await User.findById(id)
      .select("roleIds rolesRevision userType firstName lastName")
      .lean<{ _id: unknown; roleIds?: unknown[]; rolesRevision?: number; userType?: string; firstName?: string; lastName?: string } | null>();
    if (!u) return null;
    return {
      _id: String(u._id),
      roleIds: u.roleIds ? u.roleIds.map(String) : null,
      rolesRevision: u.rolesRevision ?? null,
      userType: u.userType,
      firstName: u.firstName,
      lastName: u.lastName,
    };
  },

  async transaction(fn) {
    const { mongoose, Role, User, RbacState, RBAC_STATE_ID, RbacAudit } = await models();
    const oid = (id: string) => new mongoose.Types.ObjectId(id);
    const session = await mongoose.startSession();

    const tx: RbacTx = {
      async findLiveRoleByName(nameLower) {
        const doc = await Role.findOne({ nameLower, ...LIVE }).select("_id").session(session).lean<{ _id: unknown } | null>();
        return doc ? { _id: String(doc._id) } : null;
      },
      async insertRole(doc) {
        const [created] = await Role.create([doc], { session });
        return String(created._id);
      },
      async updateRole(id, revision, set) {
        const res = await Role.updateOne({ _id: id, revision, ...LIVE }, { $set: set }, { session });
        return res.matchedCount === 1;
      },
      async countHolders(roleId) {
        return User.countDocuments({ roleIds: oid(roleId) }).session(session);
      },
      async updateUserRoles(id, revision, set) {
        const revisionFilter =
          revision === 1
            ? { $or: [{ rolesRevision: 1 }, { rolesRevision: { $exists: false } }, { rolesRevision: null }] }
            : { rolesRevision: revision };
        const res = await User.updateOne(
          { _id: id, ...revisionFilter },
          { $set: { ...set, roleIds: set.roleIds.map(oid) } },
          { session }
        );
        return res.matchedCount === 1;
      },
      async bumpVersion() {
        const doc = await RbacState.findOneAndUpdate(
          { _id: RBAC_STATE_ID },
          { $inc: { permissionsVersion: 1 } },
          { upsert: true, new: true, setDefaultsOnInsert: false, session }
        ).lean<{ permissionsVersion?: number } | null>();
        return doc?.permissionsVersion ?? 1;
      },
      async audit(row) {
        // roleIds in assignment rows are stored as ObjectIds, like the migration's
        const ids = (v: unknown) =>
          v && typeof v === "object" && Array.isArray((v as { roleIds?: unknown }).roleIds)
            ? { ...(v as object), roleIds: (v as { roleIds: string[] }).roleIds.filter(isObjectId).map(oid) }
            : v;
        await RbacAudit.create(
          [
            {
              ...row,
              actor: oid(row.actor),
              onBehalfOf: row.onBehalfOf ? oid(row.onBehalfOf) : null,
              entityId: oid(row.entityId),
              before: row.entityType === "user_roles" ? ids(row.before) : row.before,
              after: row.entityType === "user_roles" ? ids(row.after) : row.after,
            },
          ],
          { session }
        );
      },
    };

    let result!: Awaited<ReturnType<typeof fn>>;
    try {
      await session.withTransaction(async () => {
        result = await fn(tx);
      });
    } finally {
      await session.endSession();
    }
    return result;
  },
};

let instance: RolesService | null = null;

/** The app's service, over MongoDB. */
export function rolesService(): RolesService {
  return (instance ??= createRolesService(mongooseStore));
}
