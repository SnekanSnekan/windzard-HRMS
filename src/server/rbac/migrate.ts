import type { mongo } from "mongoose";

// via mongoose's re-export: `mongodb` is not a direct dependency, so a strict
// pnpm install (Vercel) cannot resolve it by name
type ClientSession = mongo.ClientSession;
type Db = mongo.Db;
type MongoClient = mongo.MongoClient;
type ObjectId = mongo.ObjectId;

import { grantsToPairs, type GrantPair } from "@/lib/rbac/catalogue";
import { SYSTEM_ROLES, initialRoleKeysFor, type SystemRoleDef, type SystemRoleKey } from "@/lib/rbac/default-matrix";

/*
 * RBAC migration (blueprint T2): brings a database to the RBAC model.
 *
 *  1. Upserts the two system roles from src/lib/rbac/default-matrix.ts. Code is
 *     the source of truth for system roles (they are locked, rule R4), so a
 *     role that drifted from code is put back and its revision increased.
 *  2. Gives every user with no role assignment the role(s) for their legacy
 *     `userType`: employer → Employee + Admin, anything else → Employee.
 *     Everyone holds Employee (blueprint §5.1); an admin also holds Admin, so
 *     removing Admin later leaves them a normal employee rather than nothing.
 *     Users who already have roles are never touched.
 *  3. Increases `permissionsVersion` if anything changed.
 *  4. Writes one audit row per change (actor null = the migration).
 *
 * All of it runs in ONE transaction (rule R15): it commits whole or not at all.
 * Idempotent: a second run changes nothing and writes nothing.
 *
 * Written against the native driver (not the Mongoose models) so the same code
 * runs from scripts/rbac-migrate.mjs and from inside the app.
 */

export const MIGRATION_REASON = "RBAC migration: role assigned from legacy userType";

type StoredRole = {
  _id: ObjectId;
  key?: string;
  name: string;
  description?: string;
  superAdmin?: boolean;
  permissions?: GrantPair[];
  isDeleted?: boolean;
  revision?: number;
};

/** The fields of a system role that code owns. */
export function desiredSystemRole(def: SystemRoleDef) {
  return {
    key: def.key,
    name: def.name,
    nameLower: def.name.toLowerCase(),
    description: def.description,
    isSystem: true,
    superAdmin: def.superAdmin,
    permissions: grantsToPairs(def.grants),
    isDeleted: false,
    deletedAt: null,
  };
}

/*
 * Admin's permissions belong to code (it is a super admin). Employee's are
 * seeded from code when the role is created and are then edited in the matrix,
 * so after creation the migration never compares or rewrites them.
 */
const codeOwnsPermissions = (def: SystemRoleDef) => def.superAdmin;

const comparable = (r: Partial<StoredRole>, withPermissions = true) => ({
  name: r.name,
  description: r.description ?? "",
  superAdmin: Boolean(r.superAdmin),
  ...(withPermissions ? { permissions: (r.permissions ?? []).map((p) => `${p.module}:${p.action}`).sort() } : {}),
  isDeleted: Boolean(r.isDeleted),
});

/** "create" when missing, "update" when it drifted from code, null when it matches. */
export function systemRoleChange(existing: StoredRole | null, def: SystemRoleDef): "create" | "update" | null {
  if (!existing) return "create";
  const own = codeOwnsPermissions(def);
  return JSON.stringify(comparable(existing, own)) === JSON.stringify(comparable(desiredSystemRole(def), own)) ? null : "update";
}

/** The system roles a legacy user starts with. Employee first; Admin added for employers. */
export const initialRoleKeys = initialRoleKeysFor;

export type MigrationReport = {
  dryRun: boolean;
  roles: { created: string[]; updated: string[]; unchanged: string[] };
  users: { admin: number; employee: number; alreadyAssigned: number };
  permissionsVersion: { before: number | null; after: number | null };
};

const NO_ROLES = { $or: [{ roleIds: { $exists: false } }, { roleIds: null }, { roleIds: { $size: 0 } }] };

export async function migrateRbac(db: Db, client: MongoClient, { dryRun = true } = {}): Promise<MigrationReport> {
  const roles = db.collection<StoredRole & Record<string, unknown>>("roles");
  const users = db.collection("users");
  const state = db.collection<{ _id: string; permissionsVersion?: number }>("rbacstate");
  const audits = db.collection("rbacaudits");

  // Indexes first: index builds are not allowed inside a transaction on an
  // existing collection, and they must exist before step 1 relies on them.
  if (!dryRun) {
    await roles.createIndex({ key: 1 }, { unique: true, partialFilterExpression: { key: { $type: "string" } } });
    await roles.createIndex({ nameLower: 1 }, { unique: true, partialFilterExpression: { isDeleted: false } });
    await audits.createIndex({ createdAt: -1 });
    await audits.createIndex({ entityType: 1, entityId: 1, createdAt: -1 });
    await audits.createIndex({ actor: 1 });
  }

  const report: MigrationReport = {
    dryRun,
    roles: { created: [], updated: [], unchanged: [] },
    users: { admin: 0, employee: 0, alreadyAssigned: 0 },
    permissionsVersion: { before: null, after: null },
  };

  const run = async (session?: ClientSession) => {
    const opts = session ? { session } : {};
    const now = new Date();
    // withTransaction retries this function on a transient error: start each attempt clean
    report.roles = { created: [], updated: [], unchanged: [] };
    report.users = { admin: 0, employee: 0, alreadyAssigned: 0 };
    const auditRows: Record<string, unknown>[] = [];
    const audit = (row: Record<string, unknown>) =>
      auditRows.push({ actor: null, onBehalfOf: null, reason: null, ip: null, userAgent: "rbac-migrate", createdAt: now, ...row });

    report.permissionsVersion.before = (await state.findOne({ _id: "rbac" }, opts))?.permissionsVersion ?? null;

    // ── 1. system roles ──────────────────────────────────────────────
    const roleIdByKey = {} as Record<SystemRoleKey, ObjectId | null>;
    for (const def of SYSTEM_ROLES) {
      const existing = (await roles.findOne({ key: def.key }, opts)) as StoredRole | null;
      const change = systemRoleChange(existing, def);
      const desired = desiredSystemRole(def);

      if (change === "create") {
        // a custom role may already use the name: refuse rather than rename someone's role
        const clash = await roles.findOne({ nameLower: desired.nameLower, isDeleted: { $ne: true } }, opts);
        if (clash) {
          throw new Error(`A role named "${clash.name}" already exists; rename it before running the RBAC migration.`);
        }
        report.roles.created.push(def.key);
        if (dryRun) {
          roleIdByKey[def.key] = null;
          continue;
        }
        const doc = { ...desired, copiedFrom: null, revision: 1, createdBy: null, updatedBy: null, createdAt: now, updatedAt: now };
        const { insertedId } = await roles.insertOne(doc as never, opts);
        roleIdByKey[def.key] = insertedId as ObjectId;
        audit({ entityType: "role", entityId: insertedId, operation: "create", before: null, after: desired });
        continue;
      }

      roleIdByKey[def.key] = existing!._id;
      if (change === "update") {
        report.roles.updated.push(def.key);
        if (!dryRun) {
          const own = codeOwnsPermissions(def);
          const { permissions: _codePermissions, ...rest } = desired;
          const set = own ? desired : rest;
          await roles.updateOne({ _id: existing!._id }, { $set: { ...set, updatedAt: now, updatedBy: null }, $inc: { revision: 1 } }, opts);
          audit({
            entityType: own ? "role_permissions" : "role",
            entityId: existing!._id,
            operation: "update",
            before: comparable(existing!, own),
            after: comparable(own ? desired : { ...existing!, ...rest }, own),
          });
        }
      } else {
        report.roles.unchanged.push(def.key);
      }
    }

    // ── 2. user assignments ──────────────────────────────────────────
    const pending = await users.find(NO_ROLES, { ...opts, projection: { _id: 1, userType: 1 } }).toArray();
    report.users.alreadyAssigned = await users.countDocuments({ $nor: [NO_ROLES] }, opts);

    const writes = [];
    for (const user of pending) {
      const keys = initialRoleKeys(user.userType as string | undefined);
      if (keys.includes("admin")) report.users.admin++;
      else report.users.employee++;
      if (dryRun) continue;

      const roleIds = keys.map((k) => roleIdByKey[k]!);
      // the filter repeats NO_ROLES so a concurrent assignment is never overwritten
      writes.push({ updateOne: { filter: { _id: user._id, ...NO_ROLES }, update: { $set: { roleIds, rolesRevision: 1 } } } });
      audit({
        entityType: "user_roles",
        entityId: user._id,
        operation: "create",
        before: { roleIds: [] },
        after: { roleIds, roleKeys: keys, fromUserType: user.userType ?? null },
        reason: MIGRATION_REASON,
      });
    }
    if (writes.length) await users.bulkWrite(writes, opts);

    // ── 3. version + 4. audit ────────────────────────────────────────
    const changed = report.roles.created.length + report.roles.updated.length + pending.length > 0;
    if (!dryRun && changed) {
      const next = await state.findOneAndUpdate(
        { _id: "rbac" },
        { $inc: { permissionsVersion: 1 }, $set: { updatedAt: now }, $setOnInsert: { createdAt: now } },
        // the document itself, not driver 5's { value } wrapper (driver 6's default)
        { ...opts, upsert: true, returnDocument: "after", includeResultMetadata: false }
      );
      report.permissionsVersion.after = next?.permissionsVersion ?? null;
      if (auditRows.length) await audits.insertMany(auditRows, opts);
    } else {
      report.permissionsVersion.after = report.permissionsVersion.before;
    }
  };

  if (dryRun) {
    await run();
  } else {
    const session = client.startSession();
    try {
      await session.withTransaction(() => run(session));
    } finally {
      await session.endSession();
    }
  }
  return report;
}
