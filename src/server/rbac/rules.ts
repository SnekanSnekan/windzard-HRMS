/*
 * RBAC administration rules (blueprint §7), as PURE decisions.
 *
 * Nothing here touches the database, the session or Next: every function takes
 * plain values and returns either a value or a `Violation` (or null when the
 * rule passes). src/server/rbac/roles-service.ts turns a violation into an
 * HttpError. Keeping them pure is what lets tests/rbac/rules.test.ts pin every
 * rule without a database.
 *
 * Error codes are part of the API contract the roles editor is built against.
 */
import { allGrants, getModule, grantsToPairs, MODULES, type Grants } from "@/lib/rbac/catalogue";
import { can, holdsAll, type AccessLike } from "@/lib/rbac/can";

export type Violation = {
  status: number;
  code: string;
  message: string;
  details?: Record<string, unknown>;
};

const violation = (status: number, code: string, message: string, details?: Record<string, unknown>): Violation => ({
  status,
  code,
  message,
  ...(details ? { details } : {}),
});

/** A role as the rules see it. */
export type RuleRole = {
  _id: string;
  key?: string | null;
  name: string;
  isSystem?: boolean;
  superAdmin?: boolean;
  grants: Grants;
};

/** What holding a role gives: a super-admin role is treated as every supported action. */
export const roleAccess = (role: Pick<RuleRole, "superAdmin" | "grants">): AccessLike => ({
  superAdmin: Boolean(role.superAdmin),
  grants: role.superAdmin ? {} : role.grants,
});

/** The grid a role shows: a super-admin role shows every supported action ticked. */
export const displayGrants = (role: Pick<RuleRole, "superAdmin" | "grants">): Grants =>
  role.superAdmin ? allGrants() : role.grants;

/* ------------------------------------------------------------------ *
 * R13 — role names
 * ------------------------------------------------------------------ */

export const NAME_MIN = 3;
export const NAME_MAX = 50;
export const DESCRIPTION_MAX = 300;

/** Trimmed name, or an INVALID_NAME violation (3–50 characters after trim). */
export function validateRoleName(raw: unknown): { name: string } | Violation {
  const name = typeof raw === "string" ? raw.trim() : "";
  if (name.length < NAME_MIN || name.length > NAME_MAX) {
    return violation(422, "INVALID_NAME", `A role name must be ${NAME_MIN} to ${NAME_MAX} characters long.`, {
      min: NAME_MIN,
      max: NAME_MAX,
    });
  }
  return { name };
}

/** Trimmed description ("" when absent), or an INVALID_INPUT violation. */
export function validateDescription(raw: unknown): { description: string } | Violation {
  if (raw === undefined || raw === null) return { description: "" };
  if (typeof raw !== "string") return violation(422, "INVALID_INPUT", "The description must be text.", { field: "description" });
  const description = raw.trim();
  if (description.length > DESCRIPTION_MAX) {
    return violation(422, "INVALID_INPUT", `The description can be at most ${DESCRIPTION_MAX} characters long.`, {
      field: "description",
      max: DESCRIPTION_MAX,
    });
  }
  return { description };
}

/** Case-insensitive uniqueness key (matches Role.nameLower). */
export const nameKey = (name: string) => name.trim().toLowerCase();

/** R13 uniqueness: `takenBy` is the other live role already using the name, if any. */
export function duplicateName(name: string, takenBy: { _id: string } | null | undefined, selfId?: string): Violation | null {
  if (!takenBy || (selfId && String(takenBy._id) === String(selfId))) return null;
  return violation(409, "DUPLICATE_NAME", `A role named "${name}" already exists.`, { name });
}

export const isViolation = (value: unknown): value is Violation =>
  Boolean(value && typeof value === "object" && "code" in value && "status" in value);

/* ------------------------------------------------------------------ *
 * R4 — system roles are locked
 * ------------------------------------------------------------------ */

export function systemRoleLocked(role: Pick<RuleRole, "isSystem" | "name">): Violation | null {
  if (!role.isSystem) return null;
  return violation(422, "SYSTEM_ROLE_LOCKED", `${role.name} is a built-in role and cannot be renamed or deleted.`);
}

/**
 * Matrix edits on a built-in role: Employee's permissions are the admin's to
 * shape, Admin's are not (a super admin holds everything, there is nothing to tick).
 */
export function systemPermissionsLocked(role: Pick<RuleRole, "isSystem" | "superAdmin" | "name">): Violation | null {
  if (!role.isSystem || !role.superAdmin) return null;
  return violation(422, "SYSTEM_ROLE_LOCKED", `${role.name} always has every permission and cannot be edited.`);
}

/* ------------------------------------------------------------------ *
 * R14 — optimistic concurrency
 * ------------------------------------------------------------------ */

/** Parses the `revision` a write must send: a positive integer, or null. */
export function parseRevision(raw: unknown): number | null {
  const n = typeof raw === "string" && raw.trim() !== "" ? Number(raw) : raw;
  return typeof n === "number" && Number.isInteger(n) && n >= 1 ? n : null;
}

export const REVISION_REQUIRED: Violation = violation(400, "INVALID_INPUT", "A revision is required.", { field: "revision" });

export function revisionConflict(sent: number, current: number | null | undefined): Violation | null {
  const currentRevision = current ?? 1;
  if (sent === currentRevision) return null;
  return violation(409, "REVISION_CONFLICT", "Someone else changed this in the meantime. Reload and try again.", {
    currentRevision,
  });
}

/* ------------------------------------------------------------------ *
 * R10 — a role in use cannot be deleted
 * ------------------------------------------------------------------ */

export function roleInUse(userCount: number): Violation | null {
  if (userCount <= 0) return null;
  return violation(
    409,
    "ROLE_IN_USE",
    `This role is assigned to ${userCount} user${userCount === 1 ? "" : "s"}. Remove it from them first.`,
    { userCount }
  );
}

/* ------------------------------------------------------------------ *
 * R6 — nobody changes their own roles
 * ------------------------------------------------------------------ */

export function isSelf(targetUserId: string, caller: { _id: string; actorId?: string | null }): boolean {
  const target = String(targetUserId);
  return target === String(caller._id) || (caller.actorId != null && target === String(caller.actorId));
}

export function selfAssignment(targetUserId: string, caller: { _id: string; actorId?: string | null }): Violation | null {
  if (!isSelf(targetUserId, caller)) return null;
  return violation(422, "SELF_ASSIGNMENT", "You cannot change your own roles. Ask another administrator.");
}

/* ------------------------------------------------------------------ *
 * Matrix diff
 * ------------------------------------------------------------------ */

export type PermKey = `${string}:${string}`;

const pairSet = (grants: Grants) => new Set(grantsToPairs(grants).map((p) => `${p.module}:${p.action}` as PermKey));

/** Which (module, action) pairs a save adds and removes, in catalogue order. */
export function diffGrants(before: Grants, after: Grants): { added: PermKey[]; removed: PermKey[] } {
  const b = pairSet(before);
  const a = pairSet(after);
  return { added: [...a].filter((p) => !b.has(p)), removed: [...b].filter((p) => !a.has(p)) };
}

const splitKey = (perm: string): [string, string] => {
  const at = perm.lastIndexOf(":");
  return [perm.slice(0, at), perm.slice(at + 1)];
};

/* ------------------------------------------------------------------ *
 * R7 — no privilege escalation
 * ------------------------------------------------------------------ */

/** Matrix edit: every pair the save adds or removes must be held by the caller. */
export function matrixEscalation(caller: AccessLike, before: Grants, after: Grants): Violation | null {
  if (caller.superAdmin) return null;
  const { added, removed } = diffGrants(before, after);
  const offending = [...added, ...removed].filter((p) => !can(caller, ...splitKey(p)));
  if (!offending.length) return null;
  return violation(422, "ESCALATION", "You can only grant or remove permissions you hold yourself.", {
    permissions: offending,
  });
}

/** Creating a role from a copy: every copied pair must be held by the caller. */
export function copyEscalation(caller: AccessLike, grants: Grants): Violation | null {
  return matrixEscalation(caller, {}, grants);
}

/** May the caller give (or take away) this role? A super-admin role only by a super admin. */
export const canAssignRole = (caller: AccessLike, role: Pick<RuleRole, "superAdmin" | "grants">) =>
  holdsAll(caller, roleAccess(role));

/** The pairs of `role` the caller does not hold ("*" for a super-admin role). */
function missingFor(caller: AccessLike, role: RuleRole): string[] {
  if (caller.superAdmin) return [];
  if (role.superAdmin) return ["*"];
  return grantsToPairs(role.grants)
    .filter((p) => !can(caller, p.module, p.action))
    .map((p) => `${p.module}:${p.action}`);
}

/** Assignment: every role added or removed must be one the caller may assign. */
export function assignmentEscalation(caller: AccessLike, changed: readonly RuleRole[]): Violation | null {
  if (caller.superAdmin) return null;
  const offending = changed.filter((r) => !canAssignRole(caller, r));
  if (!offending.length) return null;
  return violation(422, "ESCALATION", "You can only assign or remove roles whose permissions you hold yourself.", {
    roles: offending.map((r) => ({ _id: String(r._id), name: r.name })),
    permissions: [...new Set(offending.flatMap((r) => missingFor(caller, r)))],
  });
}

/* ------------------------------------------------------------------ *
 * R8 — a reason for sensitive changes
 * ------------------------------------------------------------------ */

export const REASON_MIN = 10;

/** The trimmed reason, or null when absent/blank. */
export const cleanReason = (raw: unknown): string | null =>
  typeof raw === "string" && raw.trim() ? raw.trim() : null;

export const isSensitiveModule = (module: string) => Boolean(getModule(module)?.sensitive);

export const hasSensitiveGrant = (role: Pick<RuleRole, "superAdmin" | "grants">) =>
  Boolean(role.superAdmin) ||
  Object.entries(role.grants).some(([m, actions]) => (actions?.length ?? 0) > 0 && isSensitiveModule(m));

/** Does this matrix save need a reason? (adds/removes anything on a sensitive module) */
export function matrixNeedsReason(before: Grants, after: Grants): boolean {
  const { added, removed } = diffGrants(before, after);
  return [...added, ...removed].some((p) => isSensitiveModule(splitKey(p)[0]));
}

/** Does this assignment need a reason? (adds/removes a super-admin role or one with a sensitive grant) */
export const assignmentNeedsReason = (changed: readonly RuleRole[]) => changed.some(hasSensitiveGrant);

export function reasonRequired(needed: boolean, reason: string | null): Violation | null {
  if (!needed) return null;
  if (reason && reason.length >= REASON_MIN) return null;
  return violation(422, "REASON_REQUIRED", `This change touches sensitive permissions: give a reason of at least ${REASON_MIN} characters.`, {
    min: REASON_MIN,
  });
}

/* ------------------------------------------------------------------ *
 * Assignment helpers
 * ------------------------------------------------------------------ */

/** Unique ids, original order, with the Employee role added if it is missing. */
export function withEmployeeRole(roleIds: readonly string[], employeeRoleId: string | null | undefined): string[] {
  const ids = [...new Set(roleIds.map(String))];
  if (employeeRoleId && !ids.includes(String(employeeRoleId))) ids.unshift(String(employeeRoleId));
  return ids;
}

/** Roles added and removed by an assignment change, by id. */
export function diffIds(before: readonly string[], after: readonly string[]) {
  const b = new Set(before.map(String));
  const a = new Set(after.map(String));
  return { added: [...a].filter((id) => !b.has(id)), removed: [...b].filter((id) => !a.has(id)) };
}

/** The legacy fields kept in step with holding a super-admin role. */
export function legacyFields(roles: readonly Pick<RuleRole, "superAdmin">[]) {
  const admin = roles.some((r) => Boolean(r.superAdmin));
  return admin
    ? { userType: "employer" as const, isAdmin: true, role: "employer" }
    : { userType: "employee" as const, isAdmin: false, role: "employee" };
}

/** "LV-REQ:view" → the names of the roles that give it, in catalogue order. */
export function permissionSources(roles: readonly RuleRole[]): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const m of MODULES) {
    for (const a of m.actions) {
      const names = roles.filter((r) => can(roleAccess(r), m.key, a)).map((r) => r.name);
      if (names.length) out[`${m.key}:${a}`] = names;
    }
  }
  return out;
}

/** Validates the `roleIds` body field: an array of strings. */
export function parseRoleIds(raw: unknown): string[] | null {
  if (!Array.isArray(raw) || raw.some((id) => typeof id !== "string")) return null;
  return raw as string[];
}

/** Validates the `grants` body field: { module: string[] }. */
export function parseGrantsInput(raw: unknown): Record<string, string[]> | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  for (const v of Object.values(raw)) {
    if (!Array.isArray(v) || v.some((a) => typeof a !== "string")) return null;
  }
  return raw as Record<string, string[]>;
}
