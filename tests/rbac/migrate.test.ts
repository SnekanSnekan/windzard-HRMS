/*
 * RBAC T2 — the migration that creates the system roles and assigns users.
 *
 *   node --import ./tests/auth/lib/alias-hook.mjs --test tests/rbac/migrate.test.ts
 *
 * Offline: migrateRbac() runs against a small in-memory stand-in for the
 * MongoDB driver that understands exactly the queries the migration sends.
 * The real transaction is exercised by `npm run rbac:migrate` against Atlas.
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { grantsToPairs, pairsToGrants } from "../../src/lib/rbac/catalogue.ts";
import { EMPLOYEE_GRANTS, SYSTEM_ROLES } from "../../src/lib/rbac/default-matrix.ts";
import {
  desiredSystemRole,
  initialRoleKeys,
  migrateRbac,
  systemRoleChange,
} from "../../src/server/rbac/migrate.ts";

/* ------------------------------------------------------------------ *
 * A minimal fake of the driver
 * ------------------------------------------------------------------ */

type Doc = Record<string, any>;
let nextId = 1;
const oid = () => ({ _fake: nextId++, toString() { return `oid${this._fake}`; } });

function matches(doc: Doc, filter: Doc): boolean {
  return Object.entries(filter).every(([key, cond]) => {
    if (key === "$or") return (cond as Doc[]).some((f) => matches(doc, f));
    if (key === "$nor") return !(cond as Doc[]).some((f) => matches(doc, f));
    const value = doc[key];
    if (cond && typeof cond === "object" && !Array.isArray(cond) && Object.keys(cond).some((k) => k.startsWith("$"))) {
      return Object.entries(cond).every(([op, arg]) => {
        if (op === "$exists") return (value !== undefined) === arg;
        if (op === "$size") return Array.isArray(value) && value.length === arg;
        if (op === "$ne") return value !== arg;
        throw new Error(`fake: unsupported ${op}`);
      });
    }
    if (cond === null) return value === null || value === undefined;
    return value === cond;
  });
}

function collection(rows: Doc[]) {
  return {
    rows,
    createIndex: async () => "ok",
    findOne: async (f: Doc) => rows.find((r) => matches(r, f)) ?? null,
    find: (f: Doc) => ({ toArray: async () => rows.filter((r) => matches(r, f)) }),
    countDocuments: async (f: Doc) => rows.filter((r) => matches(r, f)).length,
    insertOne: async (d: Doc) => {
      const _id = oid();
      rows.push({ ...d, _id });
      return { insertedId: _id };
    },
    insertMany: async (ds: Doc[]) => void rows.push(...ds),
    updateOne: async (f: Doc, u: Doc) => {
      const r = rows.find((x) => matches(x, f));
      if (!r) return;
      Object.assign(r, u.$set ?? {});
      for (const [k, n] of Object.entries(u.$inc ?? {})) r[k] = (r[k] ?? 0) + (n as number);
    },
    bulkWrite: async (ops: Doc[]) => {
      for (const { updateOne: { filter, update } } of ops) {
        const r = rows.find((x) => matches(x, filter));
        if (r) Object.assign(r, update.$set);
      }
    },
    findOneAndUpdate: async (f: Doc, u: Doc) => {
      let r: Doc | undefined = rows.find((x) => matches(x, f));
      if (!r) {
        r = { ...f, ...(u.$setOnInsert ?? {}) } as Doc;
        rows.push(r);
      }
      Object.assign(r, u.$set ?? {});
      for (const [k, n] of Object.entries(u.$inc ?? {})) r[k] = (r[k] ?? 0) + (n as number);
      return r;
    },
  };
}

function fakeDb(users: Doc[], roles: Doc[] = []) {
  const cols: Record<string, ReturnType<typeof collection>> = {
    users: collection(users),
    roles: collection(roles),
    rbacstate: collection([]),
    rbacaudits: collection([]),
  };
  let transactions = 0;
  const db = { collection: (name: string) => cols[name] };
  const client = {
    startSession: () => ({
      withTransaction: async (fn: () => Promise<void>) => {
        transactions++;
        await fn();
      },
      endSession: async () => {},
    }),
  };
  return { db: db as any, client: client as any, cols, transactions: () => transactions };
}

const legacyUsers = () => [
  { _id: oid(), email: "boss@x", userType: "employer" },
  { _id: oid(), email: "a@x", userType: "employee" },
  { _id: oid(), email: "b@x", userType: "employee" },
  { _id: oid(), email: "c@x" /* legacy row with no userType */ },
];

/* ------------------------------------------------------------------ *
 * Pure decisions
 * ------------------------------------------------------------------ */

describe("decisions", () => {
  test("employers start as Employee + Admin; everyone else as Employee", () => {
    assert.deepEqual(initialRoleKeys("employer"), ["employee", "admin"]);
    assert.deepEqual(initialRoleKeys("employee"), ["employee"]);
    assert.deepEqual(initialRoleKeys(undefined), ["employee"]);
  });

  test("a system role is created when missing, left alone when it matches code", () => {
    const def = SYSTEM_ROLES[1];
    assert.equal(systemRoleChange(null, def), "create");
    assert.equal(systemRoleChange({ _id: oid() as any, ...desiredSystemRole(def) }, def), null);
  });

  test("a system role that drifted from code is put back", () => {
    const admin = SYSTEM_ROLES.find((d) => d.key === "admin")!;
    const drifted = { _id: oid() as any, ...desiredSystemRole(admin), permissions: [{ module: "AD-ROL", action: "view" }] };
    assert.equal(systemRoleChange(drifted, admin), "update");
    const def = SYSTEM_ROLES[1];
    assert.equal(systemRoleChange({ _id: oid() as any, ...desiredSystemRole(def), isDeleted: true }, def), "update");
    assert.equal(systemRoleChange({ _id: oid() as any, ...desiredSystemRole(def), name: "Staff" }, def), "update");
  });

  test("Employee's permissions edited in the matrix are kept, not put back", () => {
    const employee = SYSTEM_ROLES.find((d) => d.key === "employee")!;
    const edited = { _id: oid() as any, ...desiredSystemRole(employee), permissions: [{ module: "HR-ORG", action: "view" }] };
    assert.equal(systemRoleChange(edited, employee), null);
  });

  test("permission order does not count as drift", () => {
    const def = SYSTEM_ROLES[1];
    const shuffled = { _id: oid() as any, ...desiredSystemRole(def) };
    shuffled.permissions = [...shuffled.permissions].reverse();
    assert.equal(systemRoleChange(shuffled, def), null);
  });

  test("grants survive the round trip through stored pairs", () => {
    assert.deepEqual(pairsToGrants(grantsToPairs(EMPLOYEE_GRANTS)), EMPLOYEE_GRANTS);
  });

  test("stored pairs outside the catalogue are dropped on read", () => {
    assert.deepEqual(
      pairsToGrants([
        { module: "HR-DIR", action: "view" },
        { module: "PY-RUN", action: "run" },
        { module: "HR-DIR", action: "delete" },
      ]),
      { "HR-DIR": ["view"] }
    );
  });
});

/* ------------------------------------------------------------------ *
 * migrateRbac()
 * ------------------------------------------------------------------ */

describe("migrateRbac", () => {
  test("dry run reports the plan and writes nothing", async () => {
    const f = fakeDb(legacyUsers());
    const report = await migrateRbac(f.db, f.client, { dryRun: true });

    assert.deepEqual(report.roles.created, ["admin", "employee"]);
    assert.deepEqual(report.users, { admin: 1, employee: 3, alreadyAssigned: 0 });
    assert.equal(f.cols.roles.rows.length, 0);
    assert.equal(f.cols.rbacaudits.rows.length, 0);
    assert.ok(f.cols.users.rows.every((u) => u.roleIds === undefined));
    assert.equal(f.transactions(), 0);
  });

  test("apply creates both system roles from code, in one transaction", async () => {
    const f = fakeDb(legacyUsers());
    await migrateRbac(f.db, f.client, { dryRun: false });

    assert.equal(f.transactions(), 1);
    const [admin, employee] = ["admin", "employee"].map((k) => f.cols.roles.rows.find((r) => r.key === k)!);
    assert.equal(admin.superAdmin, true);
    assert.deepEqual(admin.permissions, []);
    assert.equal(employee.superAdmin, false);
    assert.deepEqual(pairsToGrants(employee.permissions), EMPLOYEE_GRANTS);
    for (const r of [admin, employee]) {
      assert.equal(r.isSystem, true);
      assert.equal(r.revision, 1);
      assert.equal(r.isDeleted, false);
    }
  });

  test("apply assigns roles from userType and bumps the version", async () => {
    const f = fakeDb(legacyUsers());
    const report = await migrateRbac(f.db, f.client, { dryRun: false });
    const id = (k: string) => f.cols.roles.rows.find((r) => r.key === k)!._id;
    const byEmail = (e: string) => f.cols.users.rows.find((u) => u.email === e)!;

    assert.deepEqual(byEmail("boss@x").roleIds, [id("employee"), id("admin")]);
    assert.deepEqual(byEmail("a@x").roleIds, [id("employee")]);
    assert.deepEqual(byEmail("c@x").roleIds, [id("employee")]);
    assert.ok(f.cols.users.rows.every((u) => u.rolesRevision === 1));
    assert.deepEqual(report.permissionsVersion, { before: null, after: 1 });
  });

  test("apply writes one audit row per change: 2 roles + 4 users", async () => {
    const f = fakeDb(legacyUsers());
    await migrateRbac(f.db, f.client, { dryRun: false });
    const rows = f.cols.rbacaudits.rows;

    assert.equal(rows.filter((r) => r.entityType === "role" && r.operation === "create").length, 2);
    const userRows = rows.filter((r) => r.entityType === "user_roles");
    assert.equal(userRows.length, 4);
    for (const r of rows) assert.equal(r.actor, null, "the migration is the actor");
    for (const r of userRows) {
      assert.deepEqual(r.before, { roleIds: [] });
      assert.ok(r.reason, "assignment carries a reason");
    }
  });

  test("a second run changes nothing and writes nothing", async () => {
    const f = fakeDb(legacyUsers());
    await migrateRbac(f.db, f.client, { dryRun: false });
    const auditCount = f.cols.rbacaudits.rows.length;
    const snapshot = JSON.stringify(f.cols.users.rows);

    const again = await migrateRbac(f.db, f.client, { dryRun: false });
    assert.deepEqual(again.roles, { created: [], updated: [], unchanged: ["admin", "employee"] });
    assert.deepEqual(again.users, { admin: 0, employee: 0, alreadyAssigned: 4 });
    assert.deepEqual(again.permissionsVersion, { before: 1, after: 1 });
    assert.equal(f.cols.rbacaudits.rows.length, auditCount);
    assert.equal(JSON.stringify(f.cols.users.rows), snapshot);
  });

  test("users who already hold roles are never touched", async () => {
    const custom = { _id: oid(), name: "Recruiter", nameLower: "recruiter", isDeleted: false, permissions: [] };
    const users = [{ _id: oid(), email: "r@x", userType: "employer", roleIds: [custom._id] }, ...legacyUsers()];
    const f = fakeDb(users, [custom]);
    const report = await migrateRbac(f.db, f.client, { dryRun: false });

    assert.deepEqual(f.cols.users.rows[0].roleIds, [custom._id]);
    assert.equal(report.users.alreadyAssigned, 1);
  });

  test("Admin edited by hand is restored, with revision and audit", async () => {
    const f = fakeDb(legacyUsers());
    await migrateRbac(f.db, f.client, { dryRun: false });
    const admin = f.cols.roles.rows.find((r) => r.key === "admin")!;
    admin.superAdmin = false;
    admin.permissions.push({ module: "PY-PSL", action: "view" });

    const report = await migrateRbac(f.db, f.client, { dryRun: false });
    assert.deepEqual(report.roles.updated, ["admin"]);
    assert.equal(admin.superAdmin, true);
    assert.deepEqual(admin.permissions, []);
    assert.equal(admin.revision, 2);
    assert.equal(report.permissionsVersion.after, 2);
    assert.equal(f.cols.rbacaudits.rows.filter((r) => r.entityType === "role_permissions").length, 1);
  });

  test("Employee's edited permissions survive a re-run; a renamed Employee gets its name back", async () => {
    const f = fakeDb(legacyUsers());
    await migrateRbac(f.db, f.client, { dryRun: false });
    const employee = f.cols.roles.rows.find((r) => r.key === "employee")!;
    employee.permissions.push({ module: "PY-PSL", action: "view" });
    const edited = JSON.stringify(employee.permissions);

    let report = await migrateRbac(f.db, f.client, { dryRun: false });
    assert.deepEqual(report.roles.updated, []);
    assert.equal(JSON.stringify(employee.permissions), edited);

    employee.name = "Staff";
    report = await migrateRbac(f.db, f.client, { dryRun: false });
    assert.deepEqual(report.roles.updated, ["employee"]);
    assert.equal(employee.name, "Employee");
    assert.equal(JSON.stringify(employee.permissions), edited);
  });

  test("refuses when a custom role already uses a system role's name", async () => {
    const clash = { _id: oid(), name: "admin", nameLower: "admin", isDeleted: false };
    const f = fakeDb(legacyUsers(), [clash]);
    await assert.rejects(migrateRbac(f.db, f.client, { dryRun: false }), /already exists/);
  });
});
