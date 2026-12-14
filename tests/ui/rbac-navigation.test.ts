/*
 * RBAC in the browser shell (blueprint §10): the one navigation tree and the
 * page guard's permission map.
 *
 *   node --import ./tests/auth/lib/alias-hook.mjs --test tests/ui/rbac-navigation.test.ts
 *
 * Offline: pure functions only.
 */
import assert from "node:assert/strict";
import test, { describe } from "node:test";

import { canAny } from "@/lib/rbac/can";
import { EMPLOYEE_GRANTS } from "@/lib/rbac/default-matrix";
import { navigationFor } from "@/ui/layout/navigation";
import { pageModuleName, pagePermissions } from "@/ui/rbac/page-permissions";

const ADMIN = { superAdmin: true, grants: {} };
const EMPLOYEE = { superAdmin: false, grants: EMPLOYEE_GRANTS };

const menu = (access: Parameters<typeof navigationFor>[0]) =>
  navigationFor(access).map((group) => [group.label, group.links.map((link) => link.label)]);

describe("navigation", () => {
  test("the admin's menu is the old one plus Administration", () => {
    assert.deepEqual(menu(ADMIN), [
      ["Home", ["Home"]],
      ["Users", ["Users", "Attendance", "Leave Requests", "Holidays"]],
      ["Tasks", ["All Tasks", "Experiences", "Status"]],
      ["Sale Tasks", ["Sales Tasks", "Sales Status", "Clients"]],
      ["Recruitment", ["Job Postings"]],
      ["Organisation", ["Departments", "Designations", "States", "Cities"]],
      ["Payslips", ["All payslips", "Requests", "Internships", "Employee Letters", "Letter Templates"]],
      ["Notices", ["All Notices", "All Events"]],
      ["Administration", ["Roles & permissions", "Audit log"]],
    ]);
  });

  test("the employee's menu is exactly the old one", () => {
    assert.deepEqual(menu(EMPLOYEE), [
      ["Home", ["Home"]],
      ["Tasks", ["Tasks"]],
      ["Requests", ["Leave Request", "Payslip Request"]],
    ]);
  });

  test("nothing shows before the permissions are known", () => {
    assert.deepEqual(navigationFor(null), []);
  });

  test("a custom role sees only its modules, and an empty group is hidden", () => {
    const leaveApprover = { superAdmin: false, grants: { ...EMPLOYEE_GRANTS, "LV-REQ": ["view", "approve"] as ("view" | "approve")[] } };
    const groups = menu(leaveApprover);
    assert.deepEqual(groups.find(([label]) => label === "Users"), ["Users", ["Leave Requests"]]);
    // the self-service twin steps aside for the all-rows screen
    assert.deepEqual(groups.find(([label]) => label === "Requests"), ["Requests", ["Payslip Request"]]);
    assert.equal(groups.some(([label]) => label === "Organisation"), false);
  });
});

describe("page permissions", () => {
  test("the most specific pattern wins", () => {
    assert.deepEqual(pagePermissions("/payslips/abc123/edit"), ["PY-PSL:edit"]);
    assert.deepEqual(pagePermissions("/payslips"), ["PY-PSL:view", "SS-PSL:view"]);
    assert.deepEqual(pagePermissions("/sales-tasks/status"), ["SL-MST:view"]);
    assert.deepEqual(pagePermissions("/jobs/abc/applicants"), ["RC-CAN:view"]);
    assert.deepEqual(pagePermissions("/admin/roles/xyz"), ["AD-ROL:view"]);
    assert.deepEqual(pagePermissions("/allusers/abc"), ["HR-EMP:view"]);
  });

  test("open pages and undeclared pages", () => {
    assert.deepEqual(pagePermissions("/dashboard"), []);
    assert.deepEqual(pagePermissions("/settings/"), []);
    assert.equal(pagePermissions("/nowhere"), null, "deny by default");
    // a path that merely starts with the same letters is a different page
    assert.equal(pagePermissions("/tasks-archive"), null);
  });

  test("every link in the admin's menu opens for the admin, and the employee's for the employee", () => {
    for (const [access, groups] of [
      [ADMIN, navigationFor(ADMIN)],
      [EMPLOYEE, navigationFor(EMPLOYEE)],
    ] as const) {
      for (const link of groups.flatMap((group) => group.links)) {
        const perms = pagePermissions(link.href);
        assert.ok(perms, `${link.href} is declared`);
        assert.ok(perms.length === 0 || canAny(access, perms), `${link.href} opens`);
      }
    }
  });

  test("the employee is kept out of the admin screens", () => {
    for (const path of ["/allusers", "/holidays", "/jobs", "/departments", "/letter-templates", "/notices", "/admin/roles", "/admin/audit"]) {
      assert.equal(canAny(EMPLOYEE, pagePermissions(path) ?? []), false, path);
    }
  });

  test("the access-denied page names the module", () => {
    assert.equal(pageModuleName("/admin/audit"), "Audit log");
    assert.equal(pageModuleName("/allusers"), "Employee records");
    assert.equal(pageModuleName("/dashboard"), null);
  });
});
