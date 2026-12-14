/*
 * RBAC administration service — roles, matrices and user role assignments.
 *
 *   node --import ./tests/rbac/lib/service-hook.mjs --test tests/rbac/roles-service.test.ts
 *
 * Offline: the real service (src/server/rbac/roles-service.ts) runs over the
 * in-memory store in tests/rbac/lib/fake-store.ts, which keeps the guarantees
 * the Mongoose store gives (revision-filtered writes, all-or-nothing
 * transactions). Rule R5's database check and the after-commit cache calls are
 * injected, so the test sees exactly when they run. The Mongoose store itself
 * (queries, the real Atlas transaction) is not exercised here.
 */

import { test, describe, beforeEach } from "node:test";
import assert from "node:assert/strict";

import { HttpError } from "@/server/auth/session";
import { allGrants, grantsToPairs, pairsToGrants } from "../../src/lib/rbac/catalogue.ts";
import { EMPLOYEE_GRANTS } from "../../src/lib/rbac/default-matrix.ts";
import { createRolesService } from "../../src/server/rbac/roles-service.ts";
import { createFakeStore, fakeRole, newId, type FakeRole, type FakeUser } from "./lib/fake-store.ts";

/* ------------------------------------------------------------------ *
 * Fixtures
 * ------------------------------------------------------------------ */

const SUPER = { superAdmin: true, grants: {} };
const HR_GRANTS = {
  ...EMPLOYEE_GRANTS,
  "AD-ROL": ["view", "create", "edit", "delete"],
  "AD-USR": ["view", "edit"],
  "LV-REQ": ["view", "approve"],
} as const;
const HR_ACCESS = { superAdmin: false, grants: HR_GRANTS as any };

let admin: FakeRole, employee: FakeRole, approver: FakeRole, payroll: FakeRole;
let alice: FakeUser, bob: FakeUser, carol: FakeUser, legacy: FakeUser;
let fake: ReturnType<typeof createFakeStore>;
let committed: Array<{ version: number; userId?: string }>;
let superChecks: Array<{ userId: string; stillSuper: boolean }>;
let lastSuperAdmin: string | null;
let svc: ReturnType<typeof createRolesService>;

const META = { ip: "10.0.0.1", userAgent: "test" };
const asSuper = () => ({ _id: alice._id, access: SUPER });
const asHr = () => ({ _id: bob._id, access: HR_ACCESS });

beforeEach(() => {
  admin = fakeRole({ name: "Admin", key: "admin", isSystem: true, superAdmin: true });
  employee = fakeRole({ name: "Employee", key: "employee", isSystem: true, permissions: grantsToPairs(EMPLOYEE_GRANTS) });
  approver = fakeRole({ name: "Leave approver", permissions: grantsToPairs({ "LV-REQ": ["view", "approve"] }), revision: 3 });
  payroll = fakeRole({ name: "Payroll", permissions: grantsToPairs({ "PY-PSL": ["view", "create"] }) });

  alice = { _id: newId(), firstName: "Alice", lastName: "Admin", userType: "employer", roleIds: [employee._id, admin._id], rolesRevision: 1 };
  bob = { _id: newId(), firstName: "Bob", lastName: "HR", userType: "employee", roleIds: [employee._id, approver._id], rolesRevision: 2 };
  carol = { _id: newId(), firstName: "Carol", lastName: "Staff", userType: "employee", roleIds: [employee._id], rolesRevision: 1 };
  legacy = { _id: newId(), firstName: "Leo", lastName: "Legacy", userType: "employer" };

  fake = createFakeStore({ roles: [payroll, approver, employee, admin], users: [alice, bob, carol, legacy], version: 7 });
  committed = [];
  superChecks = [];
  lastSuperAdmin = null;
  svc = createRolesService(fake.store, {
    afterCommit: (version, userId) => committed.push({ version, userId }),
    keepsASuperAdmin: async (userId, stillSuper) => {
      superChecks.push({ userId, stillSuper });
      if (!stillSuper && userId === lastSuperAdmin) throw new HttpError("last", 422, "LAST_SUPER_ADMIN");
    },
  });
});

/** Awaits `p` and asserts it rejects with an HttpError of this status and code. */
async function rejects(p: Promise<unknown>, status: number, code: string) {
  await assert.rejects(p, (e: any) => {
    assert.ok(e instanceof HttpError, `expected HttpError, got ${e}`);
    assert.equal(e.code, code, e.message);
    assert.equal(e.status, status);
    return true;
  });
}

const unchanged = () => {
  assert.equal(fake.state.version, 7, "version must not move");
  assert.equal(fake.state.audits.length, 0, "no audit row");
  assert.equal(committed.length, 0, "no after-commit");
};

/* ------------------------------------------------------------------ *
 * Reads
 * ------------------------------------------------------------------ */

describe("GET roles", () => {
  test("system roles first, then by name; Admin shows every grant; counts include unassigned users", async () => {
    const list = await svc.listRoles();
    assert.deepEqual(list.map((r) => r.name), ["Admin", "Employee", "Leave approver", "Payroll"]);
    const [a, e, l] = list;
    assert.deepEqual(a.grants, allGrants());
    assert.equal(a.superAdmin, true);
    assert.equal(a.isSystem, true);
    assert.equal(a.key, "admin");
    // alice + legacy (employer, unassigned)
    assert.equal(a.userCount, 2);
    // alice, bob, carol + legacy by fallback
    assert.equal(e.userCount, 4);
    assert.equal(l.userCount, 1);
    assert.equal(l.key, null);
    assert.equal(l.revision, 3);
    assert.deepEqual(Object.keys(a).sort(), [
      "_id", "copiedFrom", "description", "grants", "isSystem", "key", "name", "revision", "superAdmin", "updatedAt", "updatedBy", "userCount",
    ]);
  });

  test("getRole: bad id 400, missing 404", async () => {
    await rejects(svc.getRole("nope"), 400, "INVALID_ID");
    await rejects(svc.getRole(newId()), 404, "NOT_FOUND");
    assert.equal((await svc.getRole(payroll._id)).name, "Payroll");
  });
});

/* ------------------------------------------------------------------ *
 * Create / rename / delete
 * ------------------------------------------------------------------ */

describe("POST roles", () => {
  test("creates a custom role, bumps the version and audits it", async () => {
    const role = await svc.createRole(asSuper(), META, { name: "  Recruiter ", description: "Hires" });
    assert.equal(role.name, "Recruiter");
    assert.equal(role.isSystem, false);
    assert.equal(role.superAdmin, false);
    assert.equal(role.key, null);
    assert.equal(role.revision, 1);
    assert.deepEqual(role.grants, {});
    assert.deepEqual(role.updatedBy, { _id: alice._id, name: "Alice Admin" });
    assert.equal(fake.state.version, 8);
    assert.deepEqual(committed, [{ version: 8, userId: undefined }]);
    const [row] = fake.state.audits;
    assert.equal(row.entityType, "role");
    assert.equal(row.operation, "create");
    assert.equal(row.entityId, role._id);
    assert.equal(row.actor, alice._id);
    assert.equal(row.ip, "10.0.0.1");
  });

  test("copying Admin gives a NON-super-admin role with every grant explicitly", async () => {
    const role = await svc.createRole(asSuper(), META, { name: "Deputy", copyFromRoleId: admin._id });
    assert.equal(role.superAdmin, false);
    assert.equal(role.copiedFrom, admin._id);
    assert.deepEqual(role.grants, allGrants());
    const stored = fake.state.roles.find((r) => r._id === role._id)!;
    assert.deepEqual(pairsToGrants(stored.permissions), allGrants());
  });

  test("copying a role whose grants the caller lacks is escalation", async () => {
    await rejects(svc.createRole(asHr(), META, { name: "Deputy", copyFromRoleId: admin._id }), 422, "ESCALATION");
    unchanged();
    const ok = await svc.createRole(asHr(), META, { name: "Approver 2", copyFromRoleId: approver._id });
    assert.deepEqual(ok.grants, { "LV-REQ": ["view", "approve"] });
  });

  test("R13: invalid and duplicate (case-insensitive) names", async () => {
    await rejects(svc.createRole(asSuper(), META, { name: "ab" }), 422, "INVALID_NAME");
    await rejects(svc.createRole(asSuper(), META, { name: "payROLL" }), 409, "DUPLICATE_NAME");
    unchanged();
  });

  test("R13: the unique-index E11000 is reported as DUPLICATE_NAME and rolls back", async () => {
    fake.knobs.simulateDuplicateKey = true;
    await rejects(svc.createRole(asSuper(), META, { name: "Racing" }), 409, "DUPLICATE_NAME");
    unchanged();
  });

  test("bad / missing copy source", async () => {
    await rejects(svc.createRole(asSuper(), META, { name: "Copy", copyFromRoleId: "x" }), 400, "INVALID_ID");
    await rejects(svc.createRole(asSuper(), META, { name: "Copy", copyFromRoleId: newId() }), 404, "NOT_FOUND");
  });
});

describe("PATCH role", () => {
  test("renames, revision += 1, audits before/after", async () => {
    const role = await svc.updateRole(asSuper(), META, approver._id, { name: "Leave lead", revision: 3 });
    assert.equal(role.name, "Leave lead");
    assert.equal(role.revision, 4);
    const row = fake.state.audits[0];
    assert.deepEqual(row.before, { name: "Leave approver", description: "" });
    assert.deepEqual(row.after, { name: "Leave lead", description: "" });
  });

  test("R4: system roles are locked", async () => {
    await rejects(svc.updateRole(asSuper(), META, admin._id, { name: "Boss", revision: 1 }), 422, "SYSTEM_ROLE_LOCKED");
    unchanged();
  });

  test("R14: stale revision → 409 with currentRevision; a lost race too", async () => {
    await assert.rejects(svc.updateRole(asSuper(), META, approver._id, { name: "X role", revision: 2 }), (e: any) => {
      assert.equal(e.code, "REVISION_CONFLICT");
      assert.deepEqual(e.details, { currentRevision: 3 });
      return true;
    });
    await rejects(svc.updateRole(asSuper(), META, approver._id, { name: "X role" }), 400, "INVALID_INPUT");
    fake.knobs.simulateRace = true;
    await assert.rejects(svc.updateRole(asSuper(), META, approver._id, { name: "X role", revision: 3 }), (e: any) => {
      assert.equal(e.code, "REVISION_CONFLICT");
      assert.equal(e.status, 409);
      assert.equal(e.details.currentRevision, 4);
      return true;
    });
    assert.equal(fake.state.audits.length, 0);
  });

  test("R13: renaming onto another role's name; same name in other case is fine", async () => {
    await rejects(svc.updateRole(asSuper(), META, approver._id, { name: "PAYROLL", revision: 3 }), 409, "DUPLICATE_NAME");
    const r = await svc.updateRole(asSuper(), META, approver._id, { name: "LEAVE APPROVER", revision: 3 });
    assert.equal(r.name, "LEAVE APPROVER");
  });
});

describe("DELETE role", () => {
  test("R10: a role someone holds → 409 ROLE_IN_USE with userCount", async () => {
    await assert.rejects(svc.deleteRole(asSuper(), META, approver._id, { revision: 3 }), (e: any) => {
      assert.equal(e.code, "ROLE_IN_USE");
      assert.equal(e.status, 409);
      assert.deepEqual(e.details, { userCount: 1 });
      return true;
    });
    unchanged();
  });

  test("soft-deletes an unused custom role and audits it", async () => {
    assert.deepEqual(await svc.deleteRole(asSuper(), META, payroll._id, { revision: 1 }), { _id: payroll._id });
    const stored = fake.state.roles.find((r) => r._id === payroll._id)!;
    assert.equal(stored.isDeleted, true);
    assert.ok(stored.deletedAt instanceof Date);
    assert.ok(!(await svc.listRoles()).some((r) => r._id === payroll._id));
    await rejects(svc.getRole(payroll._id), 404, "NOT_FOUND");
    const row = fake.state.audits[0];
    assert.equal(row.operation, "delete");
    assert.deepEqual(row.before, { name: "Payroll", description: "", grants: { "PY-PSL": ["view", "create"] } });
    assert.equal(row.after, null);
    // the name is free again
    const again = await svc.createRole(asSuper(), META, { name: "Payroll" });
    assert.equal(again.name, "Payroll");
  });

  test("R4 / R14", async () => {
    await rejects(svc.deleteRole(asSuper(), META, employee._id, { revision: 1 }), 422, "SYSTEM_ROLE_LOCKED");
    await rejects(svc.deleteRole(asSuper(), META, payroll._id, { revision: 9 }), 409, "REVISION_CONFLICT");
    await rejects(svc.deleteRole(asSuper(), META, payroll._id, {}), 400, "INVALID_INPUT");
    unchanged();
  });
});

/* ------------------------------------------------------------------ *
 * Matrix
 * ------------------------------------------------------------------ */

describe("PUT role permissions", () => {
  test("replaces the matrix (implied view added), revision += 1, audit holds before/after grants", async () => {
    const role = await svc.replacePermissions(asSuper(), META, approver._id, { revision: 3, grants: { "LV-REQ": ["approve", "export"], "AT-ATT": ["edit"] } });
    assert.deepEqual(role.grants, { "AT-ATT": ["view", "edit"], "LV-REQ": ["view", "approve", "export"] });
    assert.equal(role.revision, 4);
    const row = fake.state.audits[0];
    assert.equal(row.entityType, "role_permissions");
    assert.deepEqual(row.before, { "LV-REQ": ["view", "approve"] });
    assert.deepEqual(row.after, role.grants);
    assert.equal(fake.state.version, 8);
  });

  test("R3: unsupported action / unknown module → 422", async () => {
    await rejects(svc.replacePermissions(asSuper(), META, approver._id, { revision: 3, grants: { "HR-DIR": ["delete"] } }), 422, "UNSUPPORTED_ACTION");
    await rejects(svc.replacePermissions(asSuper(), META, approver._id, { revision: 3, grants: { "XX-NOPE": ["view"] } }), 422, "UNKNOWN_MODULE");
    await rejects(svc.replacePermissions(asSuper(), META, approver._id, { revision: 3, grants: "all" }), 400, "INVALID_INPUT");
    unchanged();
  });

  test("R4: Admin's permissions cannot be edited; Employee's can", async () => {
    await rejects(svc.replacePermissions(asSuper(), META, admin._id, { revision: 1, grants: {} }), 422, "SYSTEM_ROLE_LOCKED");
    const saved = await svc.replacePermissions(asSuper(), META, employee._id, {
      revision: 1,
      grants: { ...EMPLOYEE_GRANTS, "HR-ORG": ["view"] },
    });
    assert.ok(saved.grants["HR-ORG"]?.includes("view"));
    assert.equal(saved.isSystem, true);
  });

  test("R7: a non-super-admin may only add/remove pairs they hold", async () => {
    await assert.rejects(
      svc.replacePermissions(asHr(), META, approver._id, { revision: 3, grants: { "LV-REQ": ["view", "approve", "delete"] } }),
      (e: any) => {
        assert.equal(e.code, "ESCALATION");
        assert.deepEqual(e.details.permissions, ["LV-REQ:delete"]);
        return true;
      }
    );
    await assert.rejects(svc.replacePermissions(asHr(), META, payroll._id, { revision: 1, grants: {} }), (e: any) => {
      assert.equal(e.code, "ESCALATION");
      assert.deepEqual(e.details.permissions, ["PY-PSL:view", "PY-PSL:create"]);
      return true;
    });
    unchanged();
    const ok = await svc.replacePermissions(asHr(), META, approver._id, { revision: 3, grants: { "LV-REQ": ["view"] } });
    assert.deepEqual(ok.grants, { "LV-REQ": ["view"] });
  });

  test("R8: a sensitive module change needs a reason (≥ 10 chars), stored in the audit", async () => {
    await rejects(svc.replacePermissions(asSuper(), META, approver._id, { revision: 3, grants: { "LV-REQ": ["view", "approve"], "HR-PAY": ["view"] } }), 422, "REASON_REQUIRED");
    await rejects(
      svc.replacePermissions(asSuper(), META, approver._id, { revision: 3, grants: { "LV-REQ": ["view", "approve"], "HR-PAY": ["view"] }, reason: "  short   " }),
      422,
      "REASON_REQUIRED"
    );
    unchanged();
    await svc.replacePermissions(asSuper(), META, approver._id, {
      revision: 3,
      grants: { "LV-REQ": ["view", "approve"], "HR-PAY": ["view"] },
      reason: "  Runs payroll from April  ",
    });
    assert.equal(fake.state.audits[0].reason, "Runs payroll from April");
    // a non-sensitive change needs none
    await svc.replacePermissions(asSuper(), META, approver._id, { revision: 4, grants: { "LV-REQ": ["view"], "HR-PAY": ["view"] } });
  });

  test("R15: the change and its audit row roll back together", async () => {
    fake.knobs.failAudit = true;
    await assert.rejects(svc.replacePermissions(asSuper(), META, approver._id, { revision: 3, grants: { "LV-REQ": ["view"] } }), /audit write failed/);
    const stored = fake.state.roles.find((r) => r._id === approver._id)!;
    assert.equal(stored.revision, 3);
    assert.deepEqual(pairsToGrants(stored.permissions), { "LV-REQ": ["view", "approve"] });
    unchanged();
  });
});

/* ------------------------------------------------------------------ *
 * User role assignments
 * ------------------------------------------------------------------ */

describe("GET user roles", () => {
  test("roles, effective access, sources and assignable for the caller", async () => {
    const view = await svc.getUserRoles(asHr(), carol._id);
    assert.equal(view.userId, carol._id);
    assert.equal(view.revision, 1);
    assert.deepEqual(view.roleIds, [employee._id]);
    assert.deepEqual(view.roles, [{ _id: employee._id, key: "employee", name: "Employee", superAdmin: false }]);
    assert.deepEqual(view.effective, { superAdmin: false, grants: EMPLOYEE_GRANTS });
    assert.deepEqual(view.sources["SS-LV:view"], ["Employee"]);
    assert.equal(view.self, false);
    // HR holds Employee + Leave approver grants, not Admin or Payroll
    assert.deepEqual(view.assignable.sort(), [employee._id, approver._id].sort());
    const asAdmin = await svc.getUserRoles(asSuper(), carol._id);
    assert.equal(asAdmin.assignable.length, 4);
  });

  test("a user with no roleIds reports the resolver fallback (by userType)", async () => {
    const view = await svc.getUserRoles(asSuper(), legacy._id);
    assert.deepEqual(view.roleIds, [employee._id, admin._id]);
    assert.equal(view.effective.superAdmin, true);
    assert.deepEqual(view.effective.grants, allGrants());
    assert.deepEqual(view.sources["SS-LV:view"], ["Employee", "Admin"]);
    assert.equal(view.revision, 1);
  });

  test("self: true and nothing assignable when the target is the caller", async () => {
    const view = await svc.getUserRoles(asHr(), bob._id);
    assert.equal(view.self, true);
    assert.deepEqual(view.assignable, []);
  });

  test("bad id 400, missing 404", async () => {
    await rejects(svc.getUserRoles(asSuper(), "1"), 400, "INVALID_ID");
    await rejects(svc.getUserRoles(asSuper(), newId()), 404, "NOT_FOUND");
  });
});

describe("PUT user roles", () => {
  test("assigns, keeps Employee, syncs legacy fields, revision += 1, audits names, forgets caches", async () => {
    const view = await svc.setUserRoles(asSuper(), META, carol._id, { roleIds: [approver._id], revision: 1 });
    assert.deepEqual(view.roleIds, [employee._id, approver._id]);
    assert.equal(view.revision, 2);
    const stored = fake.state.users.find((u) => u._id === carol._id)!;
    assert.deepEqual(stored.roleIds, [employee._id, approver._id]);
    assert.equal(stored.rolesRevision, 2);
    assert.equal(stored.userType, "employee");
    assert.equal(stored.isAdmin, false);
    assert.equal(stored.role, "employee");
    const row = fake.state.audits[0];
    assert.equal(row.entityType, "user_roles");
    assert.equal(row.entityId, carol._id);
    assert.deepEqual(row.before, { roleIds: [employee._id], roleNames: ["Employee"] });
    assert.deepEqual(row.after, { roleIds: [employee._id, approver._id], roleNames: ["Employee", "Leave approver"] });
    assert.deepEqual(committed, [{ version: 8, userId: carol._id }]);
  });

  test("granting Admin needs a reason and sets the legacy employer fields", async () => {
    await rejects(svc.setUserRoles(asSuper(), META, carol._id, { roleIds: [employee._id, admin._id], revision: 1 }), 422, "REASON_REQUIRED");
    unchanged();
    await svc.setUserRoles(asSuper(), META, carol._id, { roleIds: [admin._id], revision: 1, reason: "New office manager" });
    const stored = fake.state.users.find((u) => u._id === carol._id)!;
    assert.deepEqual(stored.roleIds, [employee._id, admin._id]);
    assert.equal(stored.userType, "employer");
    assert.equal(stored.isAdmin, true);
    assert.equal(stored.role, "employer");
    assert.equal(fake.state.audits[0].reason, "New office manager");
  });

  test("R6: nobody changes their own roles (nor the admin behind a switched session)", async () => {
    await rejects(svc.setUserRoles(asHr(), META, bob._id, { roleIds: [], revision: 2 }), 422, "SELF_ASSIGNMENT");
    await rejects(
      svc.setUserRoles({ _id: carol._id, actorId: alice._id, access: HR_ACCESS }, META, alice._id, { roleIds: [], revision: 1 }),
      422,
      "SELF_ASSIGNMENT"
    );
    unchanged();
  });

  test("R7: a non-super-admin cannot give or take roles beyond their own grants", async () => {
    await assert.rejects(svc.setUserRoles(asHr(), META, carol._id, { roleIds: [payroll._id], revision: 1 }), (e: any) => {
      assert.equal(e.code, "ESCALATION");
      assert.deepEqual(e.details.roles, [{ _id: payroll._id, name: "Payroll" }]);
      assert.deepEqual(e.details.permissions, ["PY-PSL:view", "PY-PSL:create"]);
      return true;
    });
    await rejects(svc.setUserRoles(asHr(), META, carol._id, { roleIds: [admin._id], revision: 1, reason: "x".repeat(20) }), 422, "ESCALATION");
    // removing Admin from someone is also out of reach
    await rejects(svc.setUserRoles(asHr(), META, alice._id, { roleIds: [], revision: 1, reason: "x".repeat(20) }), 422, "ESCALATION");
    unchanged();
    const ok = await svc.setUserRoles(asHr(), META, carol._id, { roleIds: [approver._id], revision: 1 });
    assert.deepEqual(ok.roleIds, [employee._id, approver._id]);
  });

  test("R5: removing the last super admin's Admin role is refused", async () => {
    // another super admin (not alice herself: that would be R6)
    const asSuper = () => ({ _id: legacy._id, access: SUPER });
    lastSuperAdmin = alice._id;
    await rejects(svc.setUserRoles(asSuper(), META, alice._id, { roleIds: [employee._id], revision: 1, reason: "Stepping down now" }), 422, "LAST_SUPER_ADMIN");
    unchanged();
    assert.deepEqual(superChecks.at(-1), { userId: alice._id, stillSuper: false });
    lastSuperAdmin = null;
    await svc.setUserRoles(asSuper(), META, alice._id, { roleIds: [employee._id], revision: 1, reason: "Stepping down now" });
    assert.equal(fake.state.users.find((u) => u._id === alice._id)!.userType, "employee");
  });

  test("R14: stale revision and a lost race → 409 with currentRevision", async () => {
    await assert.rejects(svc.setUserRoles(asSuper(), META, bob._id, { roleIds: [], revision: 1 }), (e: any) => {
      assert.equal(e.code, "REVISION_CONFLICT");
      assert.deepEqual(e.details, { currentRevision: 2 });
      return true;
    });
    fake.knobs.simulateRace = true;
    await assert.rejects(svc.setUserRoles(asSuper(), META, bob._id, { roleIds: [], revision: 2 }), (e: any) => {
      assert.equal(e.code, "REVISION_CONFLICT");
      assert.equal(e.details.currentRevision, 3);
      return true;
    });
    unchanged();
  });

  test("input: bad ids 400, unknown role 404, missing user 404, missing revision 400", async () => {
    await rejects(svc.setUserRoles(asSuper(), META, "x", { roleIds: [], revision: 1 }), 400, "INVALID_ID");
    await rejects(svc.setUserRoles(asSuper(), META, carol._id, { roleIds: ["bad"], revision: 1 }), 400, "INVALID_ID");
    await rejects(svc.setUserRoles(asSuper(), META, carol._id, { roleIds: "all", revision: 1 }), 400, "INVALID_INPUT");
    await rejects(svc.setUserRoles(asSuper(), META, carol._id, { roleIds: [] }), 400, "INVALID_INPUT");
    await rejects(svc.setUserRoles(asSuper(), META, carol._id, { roleIds: [newId()], revision: 1 }), 404, "NOT_FOUND");
    await rejects(svc.setUserRoles(asSuper(), META, newId(), { roleIds: [], revision: 1 }), 404, "NOT_FOUND");
    unchanged();
  });

  test("an empty list leaves the user with Employee only", async () => {
    const view = await svc.setUserRoles(asSuper(), META, bob._id, { roleIds: [], revision: 2 });
    assert.deepEqual(view.roleIds, [employee._id]);
  });

  test("an unchanged assignment writes nothing", async () => {
    const view = await svc.setUserRoles(asSuper(), META, carol._id, { roleIds: [employee._id], revision: 1 });
    assert.equal(view.revision, 1);
    unchanged();
  });

  test("a legacy (unassigned) user gets their fallback stored on first save", async () => {
    const view = await svc.setUserRoles(asSuper(), META, legacy._id, { roleIds: [employee._id, admin._id], revision: 1 });
    assert.deepEqual(view.roleIds, [employee._id, admin._id]);
    assert.equal(view.revision, 2);
    assert.deepEqual(fake.state.users.find((u) => u._id === legacy._id)!.roleIds, [employee._id, admin._id]);
    assert.equal(fake.state.audits.length, 1);
  });
});
