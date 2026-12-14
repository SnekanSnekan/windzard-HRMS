/*
 * The four role-permission mismatches, held at the proxy layer — now RBAC.
 *
 *   node --import ./tests/auth/lib/alias-hook.mjs --test tests/auth/role-permissions.test.mjs
 *
 * `authorize()` (src/helpers/access.ts) runs in proxy.ts before any route, from
 * the declarations in src/server/rbac/route-permissions.ts. It decides
 * reachability; the routes decide row ownership. Both halves must agree, and
 * it was their disagreement that produced all four historic defects:
 *
 *   PUT  /api/sales-tasks              route allowed the assignee, proxy said 403
 *   POST /api/letter-snapshots         route allowed any user,     proxy said 403
 *   DELETE /api/leave-requests/{id}    proxy allowed the employee, route said 403
 *   DELETE /api/payslip-requests/{id}  proxy allowed the employee, route said 403
 *
 * Sessions carry RBAC `access`: the Admin system role (super admin) and the
 * Employee system role (EMPLOYEE_GRANTS). The last block checks the ROUTE half
 * of each of the four against the same grants, through the resource configs
 * the routes are built from, so the two layers cannot drift apart again.
 */
import assert from "node:assert/strict";
import test, { describe } from "node:test";

const { authorize } = await import("../../src/helpers/access.ts");
const { can } = await import("../../src/lib/rbac/can.ts");
const { adminSession, employeeSession, EMPLOYEE_ACCESS } = await import("../api/lib/sessions.mjs");

const { hrRecords } = await import("../../src/server/crud/hr-records.ts");

const ANON = null;
const EMPLOYEE = employeeSession("6adf45fd460a54377d5435b4");
const ADMIN = adminSession("6adf45fd460a54377d5435b3");

/** authorize() returns null when allowed, or { status, message, code }. */
const verdict = (method, path, session) => {
  const denied = authorize(method, path, session);
  return denied ? denied.status : "ALLOWED";
};

const ID = "6ae0493ac8ef97de4e253fa4";

describe("the four operations in the policy table", () => {
  const CASES = [
    { label: "PUT /api/sales-tasks", method: "PUT", path: "/api/sales-tasks" },
    { label: "DELETE /api/leave-requests/{id}", method: "DELETE", path: `/api/leave-requests/${ID}` },
    { label: "DELETE /api/payslip-requests/{id}", method: "DELETE", path: `/api/payslip-requests/${ID}` },
  ];

  for (const { label, method, path } of CASES) {
    test(`${label} — anonymous is 401`, () => {
      assert.equal(verdict(method, path, ANON), 401);
    });
    test(`${label} — admin is allowed`, () => {
      assert.equal(verdict(method, path, ADMIN), "ALLOWED");
    });
    test(`${label} — employee reaches the route, which then checks ownership`, () => {
      assert.equal(verdict(method, path, EMPLOYEE), "ALLOWED");
    });
  }

  test("POST /api/letter-snapshots — anonymous is 401", () => {
    assert.equal(verdict("POST", "/api/letter-snapshots", ANON), 401);
  });
  test("POST /api/letter-snapshots — admin is allowed", () => {
    assert.equal(verdict("POST", "/api/letter-snapshots", ADMIN), "ALLOWED");
  });
  test("POST /api/letter-snapshots — employee is DENIED 403 (LT-ISS:create)", () => {
    const denied = authorize("POST", "/api/letter-snapshots", EMPLOYEE);
    assert.equal(denied?.status, 403);
    assert.equal(denied?.code, "FORBIDDEN");
    assert.deepEqual(denied?.details, { module: "LT-ISS", action: "create" });
  });
});

describe("the sales-task grant does not leak to its admin-only sub-path", () => {
  // /api/sales-tasks as a PREFIX would have opened these too, re-creating the
  // proxy-allows-route-refuses shape this change exists to remove
  for (const method of ["POST", "PUT"]) {
    test(`${method} /api/sales-tasks/status stays 403 for an employee`, () => {
      assert.equal(verdict(method, "/api/sales-tasks/status", EMPLOYEE), 403);
    });
  }
  test("DELETE /api/sales-tasks/{id} stays 403 for an employee", () => {
    assert.equal(verdict("DELETE", `/api/sales-tasks/${ID}`, EMPLOYEE), 403);
  });
  test("POST /api/sales-tasks (create) is 403 for an employee — only update (SS-SLS:edit) was granted", () => {
    // the route refused it anyway (no employeeCreate); the proxy now agrees
    assert.equal(verdict("POST", "/api/sales-tasks", EMPLOYEE), 403);
  });
});

describe("nothing else was widened", () => {
  const STILL_ADMIN_ONLY = [
    ["POST", "/api/states"],
    ["PUT", "/api/states"],
    ["DELETE", `/api/states/${ID}`],
    ["POST", "/api/payslips"],
    ["DELETE", `/api/payslips/${ID}`],
    ["POST", "/api/employee-letters"],
    ["DELETE", `/api/internships/${ID}`],
    ["POST", "/api/jobs"],
    ["POST", "/api/letter-templates"],
    ["DELETE", `/api/users/${ID}`],
  ];
  for (const [method, path] of STILL_ADMIN_ONLY) {
    test(`${method} ${path} is still 403 for an employee`, () => {
      assert.equal(verdict(method, path, EMPLOYEE), 403);
    });
    test(`${method} ${path} is allowed for an admin`, () => {
      assert.equal(verdict(method, path, ADMIN), "ALLOWED");
    });
  }

  test("every employee write still requires a session", () => {
    for (const [method, path] of [...STILL_ADMIN_ONLY, ["PUT", "/api/sales-tasks"], ["POST", "/api/letter-snapshots"]]) {
      assert.equal(verdict(method, path, ANON), 401, `${method} ${path} must be 401 anonymously`);
    }
  });

  test("the employee write list an employee already had is unchanged", () => {
    for (const path of ["/api/tasks", "/api/leave-requests", "/api/payslip-requests", "/api/attendance", "/api/users/change-password", "/api/files/upload"]) {
      assert.equal(verdict("POST", path, EMPLOYEE), "ALLOWED", `${path} must stay writable by an employee`);
    }
  });

  test("employee DELETE is still limited to the two request resources (files: the route decides per module)", () => {
    assert.equal(verdict("DELETE", `/api/leave-requests/${ID}`, EMPLOYEE), "ALLOWED");
    assert.equal(verdict("DELETE", `/api/payslip-requests/${ID}`, EMPLOYEE), "ALLOWED");
    assert.equal(verdict("DELETE", `/api/tasks/${ID}`, EMPLOYEE), 403);
    assert.equal(verdict("DELETE", `/api/attendance/${ID}`, EMPLOYEE), 403);
    // the proxy lets any session reach /api/files/[...key]; canDeleteObject() then
    // refuses an employee in every module (tests/auth/file-acl.test.mjs)
    assert.equal(verdict("DELETE", "/api/files/some/key.pdf", EMPLOYEE), "ALLOWED");
  });

  test("reads are unaffected — an employee may still GET", () => {
    for (const path of ["/api/sales-tasks", "/api/letter-snapshots", "/api/states", "/api/payslips"]) {
      assert.equal(verdict("GET", path, EMPLOYEE), "ALLOWED");
    }
  });

  test("the public allowlist is unchanged", () => {
    assert.equal(verdict("POST", "/api/users/login", ANON), "ALLOWED");
    assert.equal(verdict("POST", "/api/users/logout", ANON), "ALLOWED");
    assert.equal(verdict("POST", "/api/users/register", ANON), "ALLOWED");
    assert.equal(verdict("POST", "/api/job-applications", ANON), "ALLOWED");
    assert.equal(verdict("GET", "/api/public/jobs/abc123", ANON), "ALLOWED");
    assert.equal(verdict("GET", "/api/auth/session", ANON), "ALLOWED");
  });

  test("an undeclared path is refused (deny by default)", () => {
    assert.equal(verdict("GET", "/api/nothing-here", ADMIN), 403);
    assert.equal(verdict("PATCH", "/api/states", ADMIN), 403);
  });
});

describe("the route half agrees with the proxy half (same grants)", () => {
  /*
   * The routes are built from these configs (src/server/crud/hr-records.ts):
   * an employee reaches a self-service operation when the resource allows it
   * for employees AND the Employee role holds the resource's `rbac.self`
   * permission. Each must hold exactly where the proxy said ALLOWED above.
   */
  const selfReaches = (config, action, flag) =>
    Boolean(flag && config.rbac.self && can(EMPLOYEE_ACCESS, config.rbac.self, action));

  test("PUT /api/sales-tasks: the assignee may edit (SS-SLS:edit + employeeUpdate)", () => {
    assert.equal(selfReaches(hrRecords.salesTasks, "edit", hrRecords.salesTasks.owner.employeeUpdate), true);
  });
  test("POST /api/sales-tasks: no employee create on either side", () => {
    assert.equal(selfReaches(hrRecords.salesTasks, "create", hrRecords.salesTasks.owner.employeeCreate), false);
  });
  test("DELETE /api/leave-requests/{id}: own pending request (SS-LV:delete + employeeDelete)", () => {
    assert.equal(selfReaches(hrRecords.leaveRequests, "delete", hrRecords.leaveRequests.owner.employeeDelete), true);
  });
  test("DELETE /api/payslip-requests/{id}: own pending request (SS-PSL:delete + employeeDelete)", () => {
    assert.equal(selfReaches(hrRecords.payslipRequests, "delete", hrRecords.payslipRequests.owner.employeeDelete), true);
  });
  test("POST /api/letter-snapshots: the route requires LT-ISS:create, which the Employee role lacks", () => {
    assert.equal(can(EMPLOYEE_ACCESS, "LT-ISS", "create"), false);
  });
});
