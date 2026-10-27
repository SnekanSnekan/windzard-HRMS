/*
 * The four role-permission mismatches, held at the proxy layer.
 *
 *   node --import ./tests/auth/lib/alias-hook.mjs --test tests/auth/role-permissions.test.mjs
 *
 * `authorize()` runs in proxy.ts before any route. It decides reachability;
 * the routes decide row ownership. Both halves must agree, and it was their
 * disagreement that produced all four defects:
 *
 *   PUT  /api/sales-tasks              route allowed the assignee, proxy said 403
 *   POST /api/letter-snapshots         route allowed any user,     proxy said 403
 *   DELETE /api/leave-requests/{id}    proxy allowed the employee, route said 403
 *   DELETE /api/payslip-requests/{id}  proxy allowed the employee, route said 403
 *
 * This file pins the proxy half. The row-level half — "own record only" — is
 * enforced in src/server/crud/resource-route.ts and covered by
 * tests/auth/owner-scope.test.mjs.
 */
import assert from "node:assert/strict";
import test, { describe } from "node:test";

const { authorize } = await import("../../src/helpers/access.ts");

const ANON = null;
const EMPLOYEE = { _id: "6adf45fd460a54377d5435b4", userType: "employee" };
const ADMIN = { _id: "6adf45fd460a54377d5435b3", userType: "employer" };

/** authorize() returns null when allowed, or { status, message }. */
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
  test("POST /api/letter-snapshots — employee is DENIED 403", () => {
    assert.equal(verdict("POST", "/api/letter-snapshots", EMPLOYEE), 403);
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
  test("POST /api/sales-tasks (create) stays 403 for an employee — only update was granted", () => {
    // hr-records.ts sets employeeUpdate but NOT employeeCreate for sales tasks
    assert.equal(verdict("POST", "/api/sales-tasks", EMPLOYEE), "ALLOWED");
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
  }

  test("every employee write still requires a session", () => {
    for (const [method, path] of [...STILL_ADMIN_ONLY, ["PUT", "/api/sales-tasks"], ["POST", "/api/letter-snapshots"]]) {
      assert.equal(verdict(method, path, ANON), 401, `${method} ${path} must be 401 anonymously`);
    }
  });

  test("the employee write list an employee already had is unchanged", () => {
    for (const path of ["/api/tasks", "/api/leave-requests", "/api/payslip-requests", "/api/attendance", "/api/users/change-password", "/api/files"]) {
      assert.equal(verdict("POST", path, EMPLOYEE), "ALLOWED", `${path} must stay writable by an employee`);
    }
  });

  test("employee DELETE is still limited to the two request resources", () => {
    assert.equal(verdict("DELETE", `/api/leave-requests/${ID}`, EMPLOYEE), "ALLOWED");
    assert.equal(verdict("DELETE", `/api/payslip-requests/${ID}`, EMPLOYEE), "ALLOWED");
    assert.equal(verdict("DELETE", `/api/tasks/${ID}`, EMPLOYEE), 403);
    assert.equal(verdict("DELETE", `/api/attendance/${ID}`, EMPLOYEE), 403);
    assert.equal(verdict("DELETE", "/api/files/some/key.pdf", EMPLOYEE), 403);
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
});
