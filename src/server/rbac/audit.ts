/*
 * RBAC audit trail (rule R15): building rows and reading them back.
 *
 * Rows are WRITTEN by src/server/rbac/roles-service.ts, inside the same
 * transaction as the change they describe. This file builds them (so every
 * row has the same shape) and serves GET /api/rbac/audit.
 *
 * The query parsing and filter building are pure, so they are unit-tested
 * without a database; listAudit() is the thin Mongoose read.
 */
import type { Violation } from "@/server/rbac/rules";
import { isObjectId } from "@/server/http/object-id";
import { messages } from "@/server/http/messages";

export type AuditEntityType = "role" | "role_permissions" | "user_roles";
export type AuditOperation = "create" | "update" | "delete";

export type AuditRow = {
  actor: string;
  onBehalfOf: string | null;
  entityType: AuditEntityType;
  entityId: string;
  operation: AuditOperation;
  before: unknown;
  after: unknown;
  reason: string | null;
  ip: string | null;
  userAgent: string | null;
};

export type AuditCaller = { _id: string; actorId?: string | null };
export type AuditMeta = { ip: string | null; userAgent: string | null };

export function auditRow(
  caller: AuditCaller,
  meta: AuditMeta | null | undefined,
  row: Pick<AuditRow, "entityType" | "entityId" | "operation" | "before" | "after"> & { reason?: string | null }
): AuditRow {
  return {
    actor: String(caller._id),
    onBehalfOf: caller.actorId ? String(caller.actorId) : null,
    entityType: row.entityType,
    entityId: String(row.entityId),
    operation: row.operation,
    before: row.before ?? null,
    after: row.after ?? null,
    reason: row.reason ?? null,
    ip: meta?.ip ?? null,
    userAgent: meta?.userAgent ?? null,
  };
}

/* ------------------------------------------------------------------ *
 * GET /api/rbac/audit — query
 * ------------------------------------------------------------------ */

export const AUDIT_DEFAULT_LIMIT = 25;
export const AUDIT_MAX_LIMIT = 100;
const ENTITY_TYPES: readonly AuditEntityType[] = ["role", "role_permissions", "user_roles"];

export type AuditQuery = {
  from: Date | null;
  /** Exclusive upper bound. */
  toExclusive: Date | null;
  actorId: string | null;
  entityType: AuditEntityType | null;
  roleId: string | null;
  userId: string | null;
  page: number;
  limit: number;
};

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

function parseDate(raw: string): Date | null {
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
}

function parsePositiveInt(raw: string | null, fallback: number): number | null {
  if (raw === null || raw.trim() === "") return fallback;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 1 ? n : null;
}

const bad = (message: string, details: Record<string, unknown>, code = "INVALID_INPUT"): Violation => ({
  status: 400,
  code,
  message,
  details,
});

/** Parses the query string, or returns a 400 violation. Pure. */
export function parseAuditQuery(params: URLSearchParams): AuditQuery | Violation {
  const get = (k: string) => {
    const v = params.get(k);
    return v === null || v.trim() === "" ? null : v.trim();
  };

  const fromRaw = get("from");
  const toRaw = get("to");
  const from = fromRaw ? parseDate(fromRaw) : null;
  if (fromRaw && !from) return bad("`from` must be an ISO date.", { field: "from" });
  let toExclusive: Date | null = null;
  if (toRaw) {
    const to = parseDate(toRaw);
    if (!to) return bad("`to` must be an ISO date.", { field: "to" });
    // a bare date means "up to the end of that day"
    toExclusive = DATE_ONLY.test(toRaw) ? new Date(to.getTime() + 24 * 60 * 60 * 1000) : new Date(to.getTime() + 1);
  }

  const ids: Record<"actorId" | "roleId" | "userId", string | null> = { actorId: null, roleId: null, userId: null };
  for (const key of ["actorId", "roleId", "userId"] as const) {
    const v = get(key);
    if (v && !isObjectId(v)) return bad(messages.errors.missingId, { field: key }, "INVALID_ID");
    ids[key] = v;
  }

  const entityTypeRaw = get("entityType");
  if (entityTypeRaw && !ENTITY_TYPES.includes(entityTypeRaw as AuditEntityType)) {
    return bad(`entityType must be one of ${ENTITY_TYPES.join(", ")}.`, { field: "entityType" });
  }

  const page = parsePositiveInt(params.get("page"), 1);
  if (page === null) return bad("`page` must be a positive whole number.", { field: "page" });
  const limitRaw = parsePositiveInt(params.get("limit"), AUDIT_DEFAULT_LIMIT);
  if (limitRaw === null) return bad("`limit` must be a positive whole number.", { field: "limit" });

  return {
    from,
    toExclusive,
    ...ids,
    entityType: (entityTypeRaw as AuditEntityType | null) ?? null,
    page,
    limit: Math.min(limitRaw, AUDIT_MAX_LIMIT),
  };
}

/**
 * The Mongo filter for a query. Pure: `oid` turns an id string into whatever
 * the driver stores (an ObjectId in the app, the string itself in a test).
 *
 *  roleId  role / role_permissions rows for that role, AND user_roles rows
 *          whose before/after roleIds contain it;
 *  userId  user_roles rows for that user.
 */
export function buildAuditFilter(q: AuditQuery, oid: (id: string) => unknown = (id) => id): Record<string, unknown> {
  const and: Record<string, unknown>[] = [];
  if (q.from || q.toExclusive) {
    const range: Record<string, Date> = {};
    if (q.from) range.$gte = q.from;
    if (q.toExclusive) range.$lt = q.toExclusive;
    and.push({ createdAt: range });
  }
  if (q.actorId) and.push({ actor: oid(q.actorId) });
  if (q.entityType) and.push({ entityType: q.entityType });
  if (q.roleId) {
    // roleIds in before/after are Mixed: match the ObjectId and the string form
    const either = { $in: [oid(q.roleId), q.roleId] };
    and.push({
      $or: [
        { entityType: { $in: ["role", "role_permissions"] }, entityId: oid(q.roleId) },
        { entityType: "user_roles", $or: [{ "before.roleIds": either }, { "after.roleIds": either }] },
      ],
    });
  }
  if (q.userId) and.push({ entityType: "user_roles", entityId: oid(q.userId) });
  if (!and.length) return {};
  return and.length === 1 ? and[0] : { $and: and };
}

/* ------------------------------------------------------------------ *
 * GET /api/rbac/audit — read
 * ------------------------------------------------------------------ */

export type AuditEntry = {
  _id: string;
  createdAt: Date;
  actor: { _id: string; name: string; email: string } | null;
  onBehalfOf: { _id: string; name: string } | null;
  entityType: AuditEntityType;
  entityId: string;
  entityName: string | null;
  operation: AuditOperation;
  before: unknown;
  after: unknown;
  reason: string | null;
};

type StoredAudit = {
  _id: unknown;
  createdAt: Date;
  actor?: unknown;
  onBehalfOf?: unknown;
  entityType: AuditEntityType;
  entityId: unknown;
  operation: AuditOperation;
  before?: unknown;
  after?: unknown;
  reason?: string | null;
};

type UserLite = { _id: unknown; firstName?: string; lastName?: string; email?: string };

export const fullName = (u: { firstName?: string; lastName?: string } | null | undefined) =>
  [u?.firstName, u?.lastName].filter(Boolean).join(" ").trim();

export async function listAudit(q: AuditQuery): Promise<{ data: AuditEntry[]; total: number; page: number; limit: number }> {
  const [{ connectDB }, { default: mongoose }, { default: RbacAudit }, { default: User }, { default: Role }] = await Promise.all([
    import("@/config/dbConfig"),
    import("mongoose"),
    import("@/models/RbacAudit"),
    import("@/models/User"),
    import("@/models/Role"),
  ]);
  await connectDB();

  const filter = buildAuditFilter(q, (id) => new mongoose.Types.ObjectId(id));
  const [rows, total] = await Promise.all([
    RbacAudit.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((q.page - 1) * q.limit)
      .limit(q.limit)
      .lean<StoredAudit[]>(),
    RbacAudit.countDocuments(filter),
  ]);

  // names in bulk: actors, on-behalf-of admins, and the users/roles rows are about
  const userIds = new Set<string>();
  const roleIds = new Set<string>();
  for (const r of rows) {
    if (r.actor) userIds.add(String(r.actor));
    if (r.onBehalfOf) userIds.add(String(r.onBehalfOf));
    if (r.entityType === "user_roles") userIds.add(String(r.entityId));
    else roleIds.add(String(r.entityId));
  }
  const [users, roles] = await Promise.all([
    userIds.size
      ? User.find({ _id: { $in: [...userIds] } }).select("firstName lastName email").lean<UserLite[]>()
      : Promise.resolve([] as UserLite[]),
    // deleted roles too: their history is still worth a name
    roleIds.size
      ? Role.find({ _id: { $in: [...roleIds] } }).select("name").lean<Array<{ _id: unknown; name: string }>>()
      : Promise.resolve([] as Array<{ _id: unknown; name: string }>),
  ]);
  const userById = new Map(users.map((u) => [String(u._id), u]));
  const roleById = new Map(roles.map((r) => [String(r._id), r.name]));

  const person = (id: unknown) => {
    if (!id) return null;
    const u = userById.get(String(id));
    return { _id: String(id), name: fullName(u) || "Unknown user", email: u?.email ?? "" };
  };

  const data = rows.map((r): AuditEntry => {
    const entityId = String(r.entityId);
    const actor = person(r.actor);
    const behalf = person(r.onBehalfOf);
    return {
      _id: String(r._id),
      createdAt: r.createdAt,
      actor,
      onBehalfOf: behalf ? { _id: behalf._id, name: behalf.name } : null,
      entityType: r.entityType,
      entityId,
      entityName:
        r.entityType === "user_roles" ? fullName(userById.get(entityId)) || null : roleById.get(entityId) ?? null,
      operation: r.operation,
      before: r.before ?? null,
      after: r.after ?? null,
      reason: r.reason ?? null,
    };
  });

  return { data, total, page: q.page, limit: q.limit };
}
