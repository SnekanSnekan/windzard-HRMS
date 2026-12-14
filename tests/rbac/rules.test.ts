/*
 * RBAC administration rules — the pure decisions behind the roles API.
 *
 *   node --import ./tests/auth/lib/alias-hook.mjs --test tests/rbac/rules.test.ts
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { allGrants, MODULES } from "../../src/lib/rbac/catalogue.ts";
import type { AccessLike } from "../../src/lib/rbac/can.ts";
import { EMPLOYEE_GRANTS } from "../../src/lib/rbac/default-matrix.ts";
import * as r from "../../src/server/rbac/rules.ts";
import { buildAuditFilter, parseAuditQuery, auditRow } from "../../src/server/rbac/audit.ts";

const SUPER = { superAdmin: true, grants: {} };
const HR: AccessLike = {
  superAdmin: false,
  grants: { ...EMPLOYEE_GRANTS, "AD-ROL": ["view", "edit"], "AD-USR": ["view", "edit"], "LV-REQ": ["view", "approve"], "HR-EMP": ["view"] },
};

const role = (over: Partial<r.RuleRole> = {}): r.RuleRole => ({ _id: "r1", name: "Role", grants: {}, ...over });

describe("R13 — names", () => {
  test("trims and accepts 3..50 characters", () => {
    assert.deepEqual(r.validateRoleName("  Recruiter  "), { name: "Recruiter" });
    assert.deepEqual(r.validateRoleName("abc"), { name: "abc" });
    assert.deepEqual(r.validateRoleName("x".repeat(50)), { name: "x".repeat(50) });
  });
  test("rejects short, long, blank and non-string names with INVALID_NAME / 422", () => {
    for (const bad of ["ab", "  ab  ", "x".repeat(51), "", "   ", undefined, null, 42, {}]) {
      const v = r.validateRoleName(bad);
      assert.ok(r.isViolation(v), `expected violation for ${JSON.stringify(bad)}`);
      assert.equal((v as r.Violation).code, "INVALID_NAME");
      assert.equal((v as r.Violation).status, 422);
    }
  });
  test("description: optional, trimmed, max 300", () => {
    assert.deepEqual(r.validateDescription(undefined), { description: "" });
    assert.deepEqual(r.validateDescription("  hi "), { description: "hi" });
    assert.ok(r.isViolation(r.validateDescription("x".repeat(301))));
    assert.ok(r.isViolation(r.validateDescription(5)));
  });
  test("uniqueness is case-insensitive and ignores the role itself", () => {
    assert.equal(r.nameKey("  ReCruiter "), "recruiter");
    assert.equal(r.duplicateName("Recruiter", null), null);
    assert.equal(r.duplicateName("Recruiter", { _id: "r1" }, "r1"), null);
    const v = r.duplicateName("Recruiter", { _id: "r2" }, "r1");
    assert.equal(v?.code, "DUPLICATE_NAME");
    assert.equal(v?.status, 409);
  });
});

describe("R4 — system roles are locked", () => {
  test("system role → SYSTEM_ROLE_LOCKED 422; custom role passes", () => {
    const v = r.systemRoleLocked({ isSystem: true, name: "Admin" });
    assert.equal(v?.code, "SYSTEM_ROLE_LOCKED");
    assert.equal(v?.status, 422);
    assert.equal(r.systemRoleLocked({ isSystem: false, name: "Custom" }), null);
  });

  test("permissions: only a built-in super-admin role (Admin) is locked", () => {
    assert.equal(r.systemPermissionsLocked({ isSystem: true, superAdmin: true, name: "Admin" })?.code, "SYSTEM_ROLE_LOCKED");
    assert.equal(r.systemPermissionsLocked({ isSystem: true, superAdmin: false, name: "Employee" }), null);
    assert.equal(r.systemPermissionsLocked({ isSystem: false, superAdmin: false, name: "Custom" }), null);
  });
});

describe("R14 — revisions", () => {
  test("parseRevision accepts positive integers (and numeric strings) only", () => {
    assert.equal(r.parseRevision(3), 3);
    assert.equal(r.parseRevision("2"), 2);
    for (const bad of [0, -1, 1.5, "x", "", null, undefined, {}]) assert.equal(r.parseRevision(bad), null);
  });
  test("mismatch → 409 REVISION_CONFLICT with currentRevision", () => {
    assert.equal(r.revisionConflict(2, 2), null);
    const v = r.revisionConflict(1, 4);
    assert.equal(v?.code, "REVISION_CONFLICT");
    assert.equal(v?.status, 409);
    assert.deepEqual(v?.details, { currentRevision: 4 });
  });
  test("a missing stored revision counts as 1", () => {
    assert.equal(r.revisionConflict(1, undefined), null);
    assert.equal(r.revisionConflict(1, null), null);
    assert.equal(r.revisionConflict(2, null)?.details?.currentRevision, 1);
  });
});

describe("R10 — role in use", () => {
  test("held by anyone → 409 ROLE_IN_USE with userCount", () => {
    assert.equal(r.roleInUse(0), null);
    const v = r.roleInUse(3);
    assert.equal(v?.code, "ROLE_IN_USE");
    assert.equal(v?.status, 409);
    assert.deepEqual(v?.details, { userCount: 3 });
  });
});

describe("R6 — self assignment", () => {
  test("own id or the admin behind a switched session → SELF_ASSIGNMENT", () => {
    assert.equal(r.selfAssignment("u1", { _id: "u1" })?.code, "SELF_ASSIGNMENT");
    assert.equal(r.selfAssignment("admin", { _id: "u1", actorId: "admin" })?.code, "SELF_ASSIGNMENT");
    assert.equal(r.selfAssignment("u2", { _id: "u1", actorId: "admin" }), null);
    assert.equal(r.selfAssignment("u2", { _id: "u1" }), null);
    assert.equal(r.selfAssignment("u1", { _id: "u1" })?.status, 422);
  });
});

describe("matrix diff", () => {
  test("added and removed pairs in catalogue order", () => {
    const d = r.diffGrants({ "LV-REQ": ["view", "approve"], "HR-DIR": ["view"] }, { "LV-REQ": ["view", "edit"], "AT-ATT": ["view"] });
    assert.deepEqual(d.added, ["AT-ATT:view", "LV-REQ:edit"]);
    assert.deepEqual(d.removed, ["HR-DIR:view", "LV-REQ:approve"]);
  });
  test("no change → empty", () => {
    assert.deepEqual(r.diffGrants(EMPLOYEE_GRANTS, EMPLOYEE_GRANTS), { added: [], removed: [] });
  });
});

describe("R7 — no escalation (matrix edit)", () => {
  test("super admin may change anything", () => {
    assert.equal(r.matrixEscalation(SUPER, {}, allGrants()), null);
  });
  test("adding a pair the caller holds passes", () => {
    assert.equal(r.matrixEscalation(HR, {}, { "LV-REQ": ["view", "approve"] }), null);
  });
  test("adding a pair the caller lacks → ESCALATION listing it", () => {
    const v = r.matrixEscalation(HR, {}, { "LV-REQ": ["view", "delete"], "PY-PSL": ["view"] });
    assert.equal(v?.code, "ESCALATION");
    assert.equal(v?.status, 422);
    assert.deepEqual(v?.details?.permissions, ["LV-REQ:delete", "PY-PSL:view"]);
  });
  test("REMOVING a pair the caller lacks is also escalation", () => {
    const v = r.matrixEscalation(HR, { "PY-PSL": ["view", "export"] }, {});
    assert.deepEqual(v?.details?.permissions, ["PY-PSL:view", "PY-PSL:export"]);
  });
  test("unchanged pairs the caller lacks are not counted", () => {
    assert.equal(r.matrixEscalation(HR, { "PY-PSL": ["view"] }, { "PY-PSL": ["view"], "LV-REQ": ["view"] }), null);
  });
  test("copying: every copied pair must be held", () => {
    assert.equal(r.copyEscalation(HR, EMPLOYEE_GRANTS), null);
    assert.equal(r.copyEscalation(HR, allGrants())?.code, "ESCALATION");
    assert.equal(r.copyEscalation(SUPER, allGrants()), null);
  });
});

describe("R7 — no escalation (assignment)", () => {
  const admin = role({ _id: "a", name: "Admin", superAdmin: true });
  const employee = role({ _id: "e", name: "Employee", grants: EMPLOYEE_GRANTS });
  const approver = role({ _id: "l", name: "Leave approver", grants: { "LV-REQ": ["view", "approve"] } });
  const payroll = role({ _id: "p", name: "Payroll", grants: { "PY-PSL": ["view"] } });

  test("canAssignRole: subset only; a super-admin role only by a super admin", () => {
    assert.equal(r.canAssignRole(HR, employee), true);
    assert.equal(r.canAssignRole(HR, approver), true);
    assert.equal(r.canAssignRole(HR, payroll), false);
    assert.equal(r.canAssignRole(HR, admin), false);
    assert.equal(r.canAssignRole(SUPER, admin), true);
  });
  test("assignmentEscalation lists the offending roles and permissions", () => {
    assert.equal(r.assignmentEscalation(HR, [approver, employee]), null);
    assert.equal(r.assignmentEscalation(SUPER, [admin, payroll]), null);
    const v = r.assignmentEscalation(HR, [approver, payroll, admin]);
    assert.equal(v?.code, "ESCALATION");
    assert.equal(v?.status, 422);
    assert.deepEqual(v?.details?.roles, [
      { _id: "p", name: "Payroll" },
      { _id: "a", name: "Admin" },
    ]);
    assert.deepEqual(v?.details?.permissions, ["PY-PSL:view", "*"]);
  });
});

describe("R8 — reasons", () => {
  test("cleanReason trims; blank is null", () => {
    assert.equal(r.cleanReason("  because   "), "because");
    assert.equal(r.cleanReason("   "), null);
    assert.equal(r.cleanReason(5), null);
  });
  test("matrix: needed only when a sensitive module changes", () => {
    const sensitive = MODULES.filter((m) => m.sensitive).map((m) => m.key);
    assert.ok(sensitive.includes("HR-PAY"));
    assert.equal(r.matrixNeedsReason({}, { "LV-REQ": ["view"] }), false);
    assert.equal(r.matrixNeedsReason({}, { "HR-PAY": ["view"] }), true);
    assert.equal(r.matrixNeedsReason({ "HR-PAY": ["view"] }, {}), true);
    // unchanged sensitive grants do not count
    assert.equal(r.matrixNeedsReason({ "HR-PAY": ["view"] }, { "HR-PAY": ["view"], "LV-REQ": ["view"] }), false);
  });
  test("assignment: needed for a super-admin role or one with a sensitive grant", () => {
    assert.equal(r.assignmentNeedsReason([role({ grants: { "LV-REQ": ["view"] } })]), false);
    assert.equal(r.assignmentNeedsReason([role({ superAdmin: true })]), true);
    assert.equal(r.assignmentNeedsReason([role({ grants: { "AD-USR": ["view"] } })]), true);
    assert.equal(r.assignmentNeedsReason([]), false);
  });
  test("reasonRequired: ≥ 10 trimmed characters", () => {
    assert.equal(r.reasonRequired(false, null), null);
    assert.equal(r.reasonRequired(true, "Promotion to HR lead"), null);
    assert.equal(r.reasonRequired(true, "x".repeat(10)), null);
    const v = r.reasonRequired(true, "too short");
    assert.equal(v?.code, "REASON_REQUIRED");
    assert.equal(v?.status, 422);
    assert.equal(r.reasonRequired(true, null)?.code, "REASON_REQUIRED");
  });
});

describe("assignment helpers", () => {
  test("withEmployeeRole adds Employee when missing and de-duplicates", () => {
    assert.deepEqual(r.withEmployeeRole(["a"], "e"), ["e", "a"]);
    assert.deepEqual(r.withEmployeeRole(["a", "e", "a"], "e"), ["a", "e"]);
    assert.deepEqual(r.withEmployeeRole([], "e"), ["e"]);
    assert.deepEqual(r.withEmployeeRole(["a"], null), ["a"]);
  });
  test("diffIds", () => {
    assert.deepEqual(r.diffIds(["e", "a"], ["e", "l"]), { added: ["l"], removed: ["a"] });
  });
  test("legacyFields follow the super-admin role", () => {
    assert.deepEqual(r.legacyFields([{ superAdmin: false }, { superAdmin: true }]), { userType: "employer", isAdmin: true, role: "employer" });
    assert.deepEqual(r.legacyFields([{ superAdmin: false }]), { userType: "employee", isAdmin: false, role: "employee" });
    assert.deepEqual(r.legacyFields([]), { userType: "employee", isAdmin: false, role: "employee" });
  });
  test("permissionSources names every role giving each permission", () => {
    const s = r.permissionSources([
      role({ name: "Employee", grants: EMPLOYEE_GRANTS }),
      role({ name: "Recruiter", grants: { "HR-DIR": ["view"], "RC-JOB": ["view", "create"] } }),
    ]);
    assert.deepEqual(s["HR-DIR:view"], ["Employee", "Recruiter"]);
    assert.deepEqual(s["RC-JOB:create"], ["Recruiter"]);
    assert.equal(s["PY-PSL:view"], undefined);
    const all = r.permissionSources([role({ name: "Admin", superAdmin: true })]);
    assert.deepEqual(all["AD-ROL:delete"], ["Admin"]);
  });
  test("displayGrants: super-admin roles show every supported action", () => {
    assert.deepEqual(r.displayGrants({ superAdmin: true, grants: {} }), allGrants());
    assert.deepEqual(r.displayGrants({ superAdmin: false, grants: EMPLOYEE_GRANTS }), EMPLOYEE_GRANTS);
  });
  test("body parsers", () => {
    assert.deepEqual(r.parseRoleIds(["a", "b"]), ["a", "b"]);
    assert.equal(r.parseRoleIds("a"), null);
    assert.equal(r.parseRoleIds([1]), null);
    assert.deepEqual(r.parseGrantsInput({ "LV-REQ": ["view"] }), { "LV-REQ": ["view"] });
    assert.equal(r.parseGrantsInput([]), null);
    assert.equal(r.parseGrantsInput({ "LV-REQ": "view" }), null);
    assert.equal(r.parseGrantsInput(null), null);
  });
});

describe("audit query", () => {
  const q = (s: string) => parseAuditQuery(new URLSearchParams(s));
  const ID = "0123456789abcdef01234567";

  test("defaults: page 1, limit 25; limit capped at 100", () => {
    const a = q("") as any;
    assert.equal(a.page, 1);
    assert.equal(a.limit, 25);
    assert.equal((q("limit=500") as any).limit, 100);
  });
  test("bad values → 400", () => {
    for (const s of ["from=nope", "to=nope", "page=0", "limit=-1", "entityType=foo", "actorId=x", "roleId=1", "userId=zz"]) {
      const v = q(s);
      assert.ok(r.isViolation(v), s);
      assert.equal((v as r.Violation).status, 400, s);
    }
  });
  test("a bare `to` date includes the whole day", () => {
    const a = q("from=2026-01-01&to=2026-01-31") as any;
    assert.equal(a.from.toISOString(), "2026-01-01T00:00:00.000Z");
    assert.equal(a.toExclusive.toISOString(), "2026-02-01T00:00:00.000Z");
  });
  test("roleId matches role rows and assignment rows containing it", () => {
    const f = buildAuditFilter(q(`roleId=${ID}`) as any) as any;
    assert.deepEqual(f.$or[0], { entityType: { $in: ["role", "role_permissions"] }, entityId: ID });
    assert.equal(f.$or[1].entityType, "user_roles");
    assert.deepEqual(f.$or[1].$or[0], { "before.roleIds": { $in: [ID, ID] } });
  });
  test("filters combine with $and; userId restricts to user_roles", () => {
    const f = buildAuditFilter(q(`userId=${ID}&actorId=${ID}&entityType=user_roles`) as any) as any;
    assert.deepEqual(f.$and, [{ actor: ID }, { entityType: "user_roles" }, { entityType: "user_roles", entityId: ID }]);
    assert.deepEqual(buildAuditFilter(q("") as any), {});
  });
  test("auditRow carries actor, onBehalfOf and request meta", () => {
    const row = auditRow({ _id: "u1", actorId: "a1" }, { ip: "1.2.3.4", userAgent: "UA" }, {
      entityType: "role",
      entityId: "r1",
      operation: "create",
      before: null,
      after: { name: "X" },
    });
    assert.deepEqual(row, {
      actor: "u1",
      onBehalfOf: "a1",
      entityType: "role",
      entityId: "r1",
      operation: "create",
      before: null,
      after: { name: "X" },
      reason: null,
      ip: "1.2.3.4",
      userAgent: "UA",
    });
  });
});
