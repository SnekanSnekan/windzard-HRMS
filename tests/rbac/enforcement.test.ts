/*
 * RBAC T13 — the enforcement sweep, generated from the route declarations.
 *
 *   node --import ./tests/api/lib/route-hook.mjs --test tests/rbac/enforcement.test.ts
 *
 * Part 1 (proxy layer): for EVERY declared route × method, authorize() is run
 * as anonymous, the Admin system role, the Employee system role and a sample
 * custom role ("Recruiter"), and checked against the rules:
 *   - anonymous gets 401 on everything that is not public;
 *   - Admin (super admin) passes everything;
 *   - for a permission-gated route, a role passes iff it holds one of the
 *     declared permissions (the generic rule, per role);
 *   - plus a hand-written table of the expectations that matter most.
 *
 * Part 2 (route layer): the REAL shared CRUD handlers (resource-route.ts),
 * with the data layer stubbed by the route hook, prove the row and field rules
 * the proxy cannot see: own rows only, approve-without-edit, and that a
 * self-service write ignores an owner id in the body.
 */
import { test, describe, beforeEach } from "node:test";
import assert from "node:assert/strict";

import { authorize } from "../../src/helpers/access.ts";
import { canAny } from "../../src/lib/rbac/can.ts";
import { ROUTE_PERMISSIONS, type Method, type RouteAccess } from "../../src/server/rbac/route-permissions.ts";
import { adminSession, customSession, employeeSession } from "../api/lib/sessions.mjs";

type TestSession = { _id: string; userType?: string; access: { version: number; superAdmin: boolean; grants: Record<string, string[]>; roleIds: string[] } };

const ID = "6ae0493ac8ef97de4e253fa4";
const ME = "6adf45fd460a54377d5435b4";
const OTHER = "6adf45fd460a54377d5435b5";

const ADMIN: TestSession = adminSession("6adf45fd460a54377d5435b3");
const EMPLOYEE: TestSession = employeeSession(ME);
const RECRUITER_GRANTS = {
  "RC-JOB": ["view", "create", "edit", "delete"],
  "RC-CAN": ["view", "edit", "delete", "export"],
  "TK-TSK": ["view", "edit"],
  "HR-DIR": ["view"],
};
const RECRUITER: TestSession = customSession(ME, RECRUITER_GRANTS);

/** A concrete request path for a declaration key: `[x]` → an id, `[...x]` → two segments. */
const concrete = (key: string) =>
  key.replace(/\[\.\.\.[^\]]+\]/g, "tasks/a.pdf").replace(/\[[^\]]+\]/g, ID);

const verdict = (method: string, path: string, session: TestSession | null) => {
  const denied = authorize(method, path, session as never);
  return denied ? denied.status : "ALLOWED";
};

const ROUTES = Object.entries(ROUTE_PERMISSIONS).flatMap(([key, declaration]) =>
  (Object.entries(declaration) as Array<[Method, RouteAccess]>).map(([method, access]) => ({
    key,
    method,
    access,
    path: concrete(key),
  }))
);

/* ------------------------------------------------------------------ *
 * Part 1 — the proxy layer, swept
 * ------------------------------------------------------------------ */

describe("sweep: every declared route × method", () => {
  test("the sweep covers a meaningful number of operations", () => {
    assert.ok(ROUTES.length > 100, `only ${ROUTES.length} operations declared`);
  });

  test("each concrete path resolves to its own declaration", () => {
    for (const { method, path, access } of ROUTES) {
      const expected = access === "public" ? "ALLOWED" : 401;
      assert.equal(verdict(method, path, null), expected, `${method} ${path} anonymous`);
    }
  });

  test("anonymous: 401 on everything that is not public", () => {
    for (const { method, path, access } of ROUTES) {
      if (access === "public") continue;
      const denied = authorize(method, path, null);
      assert.equal(denied?.status, 401, `${method} ${path}`);
      assert.equal(denied?.code, "UNAUTHENTICATED");
    }
  });

  test("Admin (super admin) passes everything", () => {
    for (const { method, path } of ROUTES) assert.equal(verdict(method, path, ADMIN), "ALLOWED", `${method} ${path}`);
  });

  for (const [name, session] of [["Employee", EMPLOYEE], ["Recruiter", RECRUITER]] as const) {
    test(`${name}: passes a gated route iff it holds one of its permissions; 403 carries the code`, () => {
      for (const { method, path, access } of ROUTES) {
        if (access === "public" || access === "authenticated") {
          assert.equal(verdict(method, path, session), "ALLOWED", `${method} ${path}`);
          continue;
        }
        const holds = canAny(session.access, access);
        const denied = authorize(method, path, session as never);
        assert.equal(denied === null, holds, `${method} ${path} (${access.join(" | ")})`);
        if (denied) {
          assert.equal(denied.status, 403);
          assert.equal(denied.code, "FORBIDDEN");
          assert.ok(denied.details?.module && denied.details?.action, `${method} ${path} names the permission`);
        }
      }
    });
  }
});

describe("hand-written expectations (Employee and a Recruiter custom role)", () => {
  const A = "ALLOWED";
  const TABLE: Array<[label: string, session: TestSession, method: string, path: string, expected: number | string]> = [
    // Employee: today's self-service behaviour
    ["employee lists their leave", EMPLOYEE, "GET", "/api/leave-requests", A],
    ["employee raises a leave", EMPLOYEE, "POST", "/api/leave-requests", A],
    ["employee edits their leave (route strips approval fields)", EMPLOYEE, "PUT", "/api/leave-requests", A],
    ["employee withdraws their leave", EMPLOYEE, "DELETE", `/api/leave-requests/${ID}`, A],
    ["employee cannot write states", EMPLOYEE, "PUT", "/api/states", 403],
    ["employee still reads states (pickers)", EMPLOYEE, "GET", "/api/states", A],
    ["employee reads notices", EMPLOYEE, "GET", "/api/notices", A],
    ["employee cannot post a notice", EMPLOYEE, "POST", "/api/notices", 403],
    ["employee cannot list jobs", EMPLOYEE, "GET", "/api/jobs", 403],
    ["employee cannot list applicants", EMPLOYEE, "GET", "/api/job-applications", 403],
    ["employee reaches file delete (the route decides per module)", EMPLOYEE, "DELETE", "/api/files/tasks/x/a.pdf", A],
    ["employee punches in", EMPLOYEE, "POST", "/api/attendance", A],
    ["employee punches later (PUT = SS-ATT:create)", EMPLOYEE, "PUT", "/api/attendance", A],
    ["employee cannot delete attendance", EMPLOYEE, "DELETE", `/api/attendance/${ID}`, 403],
    ["employee reads the directory", EMPLOYEE, "GET", "/api/users/allusers", A],
    ["employee reads their profile by id (route: own only)", EMPLOYEE, "GET", `/api/users/${ID}`, A],
    ["employee edits their profile (route: SELF_FIELDS)", EMPLOYEE, "PUT", "/api/users/register", A],
    ["employee cannot delete a user", EMPLOYEE, "DELETE", `/api/users/${ID}`, 403],
    ["employee cannot open the roles editor", EMPLOYEE, "GET", "/api/roles", 403],
    ["employee cannot issue a letter", EMPLOYEE, "POST", "/api/letter-snapshots", 403],
    ["employee lists their payslips", EMPLOYEE, "GET", "/api/payslips", A],
    ["employee cannot create a payslip", EMPLOYEE, "POST", "/api/payslips", 403],
    ["employee edits their sales task", EMPLOYEE, "PUT", "/api/sales-tasks", A],
    ["employee cannot create a sales task", EMPLOYEE, "POST", "/api/sales-tasks", 403],
    ["employee cannot delete a task", EMPLOYEE, "DELETE", `/api/tasks/${ID}`, 403],
    // Recruiter: exactly RC-JOB, RC-CAN, TK-TSK view+edit, HR-DIR view
    ["recruiter lists jobs", RECRUITER, "GET", "/api/jobs", A],
    ["recruiter creates a job", RECRUITER, "POST", "/api/jobs", A],
    ["recruiter edits applicant statuses", RECRUITER, "PUT", `/api/jobs/${ID}/statuses`, A],
    ["recruiter moves an applicant", RECRUITER, "PUT", `/api/job-applications/${ID}`, A],
    ["recruiter deletes an applicant", RECRUITER, "DELETE", `/api/job-applications/${ID}`, A],
    ["recruiter lists tasks", RECRUITER, "GET", "/api/tasks", A],
    ["recruiter edits a task", RECRUITER, "PUT", "/api/tasks", A],
    ["recruiter cannot create a task (no TK-TSK:create, no SS-TSK)", RECRUITER, "POST", "/api/tasks", 403],
    ["recruiter cannot delete a task", RECRUITER, "DELETE", `/api/tasks/${ID}`, 403],
    ["recruiter cannot read payslips", RECRUITER, "GET", "/api/payslips", 403],
    ["recruiter cannot read leave", RECRUITER, "GET", "/api/leave-requests", 403],
    ["recruiter has no attendance at all", RECRUITER, "GET", "/api/attendance", 403],
    ["recruiter reads the directory", RECRUITER, "GET", "/api/users", A],
    ["recruiter cannot read a full user record", RECRUITER, "GET", `/api/users/${ID}`, 403],
    ["recruiter still reads master data", RECRUITER, "GET", "/api/departments", A],
  ];

  for (const [label, session, method, path, expected] of TABLE) {
    test(`${label}: ${method} ${path} → ${expected}`, () => {
      assert.equal(verdict(method, path, session), expected);
    });
  }
});

/* ------------------------------------------------------------------ *
 * Part 2 — the shared CRUD handlers, with the route hook's stubs
 * ------------------------------------------------------------------ */

type Call = { op: string; argument?: unknown; payload?: Record<string, unknown> };
const g = globalThis as unknown as {
  __TEST_SESSION__: unknown;
  __TEST_ROWS__: unknown[];
  __TEST_UPDATED__: unknown;
  __MODEL_CALLS__: Call[];
};

const as = (session: TestSession | null) => {
  g.__TEST_SESSION__ = session;
};

beforeEach(() => {
  as(null);
  g.__TEST_ROWS__ = [];
  g.__TEST_UPDATED__ = null;
  g.__MODEL_CALLS__ = [];
});

function request(path: string, method: string, body?: unknown) {
  const url = `http://localhost${path}`;
  return { nextUrl: new URL(url), url, method, headers: new Headers(), json: async () => body ?? {} };
}

async function run(response: Response) {
  return { status: response.status, body: (await response.json()) as Record<string, any>, calls: g.__MODEL_CALLS__ };
}

const leaveCollection = () => import("../../src/app/api/leave-requests/route.ts");
const leaveByOwner = () => import("../../src/app/api/leave-requests/[leaveRequestId]/route.ts");

describe("resource-route: leave requests (LV-REQ / SS-LV)", () => {
  test("an employee's list is pinned to their own rows", async () => {
    const { GET } = await leaveCollection();
    as(EMPLOYEE);
    const { status, calls } = await run(await GET(request("/api/leave-requests", "GET")));
    assert.equal(status, 200);
    const find = calls.find((c) => c.op === "find");
    assert.deepEqual((find?.argument as Record<string, unknown>).requestedBy, ME);
  });

  test("an employee cannot list someone else's leave by owner id", async () => {
    const { GET } = await leaveByOwner();
    as(EMPLOYEE);
    const { status, body, calls } = await run(
      await GET(request(`/api/leave-requests/${OTHER}`, "GET"), { params: Promise.resolve({ leaveRequestId: OTHER }) })
    );
    assert.equal(status, 403);
    assert.equal(body.error?.code, "FORBIDDEN");
    assert.equal(calls.length, 0, "refused before any query");
  });

  test("the Admin role lists everyone's leave", async () => {
    const { GET } = await leaveCollection();
    as(ADMIN);
    const { status, calls } = await run(await GET(request("/api/leave-requests", "GET")));
    assert.equal(status, 200);
    assert.equal((calls.find((c) => c.op === "find")?.argument as Record<string, unknown>).requestedBy, undefined);
  });

  test("a role with no leave permission is refused with the blueprint error shape", async () => {
    const { GET } = await leaveCollection();
    as(RECRUITER);
    const { status, body } = await run(await GET(request("/api/leave-requests", "GET")));
    assert.equal(status, 403);
    assert.equal(typeof body.message, "string", "the top-level message stays for existing clients");
    assert.deepEqual(body.error, { code: "FORBIDDEN", message: body.message, details: { module: "LV-REQ", action: "view" } });
  });

  test("self-service create ignores the owner id and the decision in the body", async () => {
    const { POST } = await leaveCollection();
    as(EMPLOYEE);
    const { status, calls } = await run(
      await POST(
        request("/api/leave-requests", "POST", {
          requestedBy: OTHER,
          startDate: "2026-12-01",
          endDate: "2026-12-02",
          reason: "family",
          approvalStatus: "yes",
          approvedBy: OTHER,
        })
      )
    );
    assert.equal(status, 200);
    const created = calls.find((c) => c.op === "create")?.payload ?? {};
    assert.equal(created.requestedBy, ME, "pinned to the caller");
    assert.equal(created.approvalStatus, undefined, "an employee never approves their own leave");
    assert.equal(created.approvedBy, undefined);
    assert.equal(created.reason, "family");
  });

  test("LV-REQ:create may raise a request for someone else", async () => {
    const { POST } = await leaveCollection();
    as(customSession(ME, { "LV-REQ": ["view", "create"] }));
    const { status, calls } = await run(
      await POST(request("/api/leave-requests", "POST", { requestedBy: OTHER, startDate: "a", endDate: "b", reason: "r", approvalStatus: "yes" }))
    );
    assert.equal(status, 200);
    const created = calls.find((c) => c.op === "create")?.payload ?? {};
    assert.equal(created.requestedBy, OTHER);
    assert.equal(created.approvalStatus, undefined, "deciding is approve, not create");
  });

  test("LV-REQ:approve without edit changes the decision but not the reason", async () => {
    const { PUT } = await leaveCollection();
    as(customSession(ME, { "LV-REQ": ["view", "approve"] }));
    g.__TEST_UPDATED__ = { _id: ID };
    const { status, calls } = await run(
      await PUT(request("/api/leave-requests", "PUT", { _id: ID, approvalStatus: "yes", approvalRemarks: "ok", reason: "changed" }))
    );
    assert.equal(status, 200);
    const update = calls.find((c) => c.op === "findByIdAndUpdate")?.payload ?? {};
    assert.equal(update.approvalStatus, "yes");
    assert.equal(update.approvalRemarks, "ok");
    assert.equal(update.reason, undefined, "reason needs LV-REQ:edit");
  });

  test("LV-REQ:approve without edit: a body with only non-approval fields is 403", async () => {
    const { PUT } = await leaveCollection();
    as(customSession(ME, { "LV-REQ": ["view", "approve"] }));
    g.__TEST_UPDATED__ = { _id: ID };
    const { status, body, calls } = await run(await PUT(request("/api/leave-requests", "PUT", { _id: ID, reason: "changed" })));
    assert.equal(status, 403);
    assert.deepEqual(body.error?.details, { module: "LV-REQ", action: "edit" });
    assert.equal(calls.filter((c) => c.op === "findByIdAndUpdate").length, 0);
  });

  test("LV-REQ:edit without approve cannot decide", async () => {
    const { PUT } = await leaveCollection();
    as(customSession(ME, { "LV-REQ": ["view", "edit"] }));
    g.__TEST_UPDATED__ = { _id: ID };
    const mixed = await run(await PUT(request("/api/leave-requests", "PUT", { _id: ID, approvalStatus: "yes", reason: "x" })));
    assert.equal(mixed.status, 200);
    const update = mixed.calls.find((c) => c.op === "findByIdAndUpdate")?.payload ?? {};
    assert.equal(update.reason, "x");
    assert.equal(update.approvalStatus, undefined);

    g.__MODEL_CALLS__ = [];
    const only = await run(await PUT(request("/api/leave-requests", "PUT", { _id: ID, approvalStatus: "yes" })));
    assert.equal(only.status, 403);
    assert.deepEqual(only.body.error?.details, { module: "LV-REQ", action: "approve" });
  });

  test("an employee edits their own leave, approval fields stripped (as today)", async () => {
    const { PUT } = await leaveCollection();
    as(EMPLOYEE);
    g.__TEST_ROWS__ = [{ _id: ID, requestedBy: ME }];
    g.__TEST_UPDATED__ = { _id: ID };
    const { status, calls } = await run(
      await PUT(request("/api/leave-requests", "PUT", { _id: ID, reason: "new", approvalStatus: "yes", requestedBy: OTHER }))
    );
    assert.equal(status, 200);
    const update = calls.find((c) => c.op === "findByIdAndUpdate")?.payload ?? {};
    assert.deepEqual(Object.keys(update), ["reason"]);
  });

  test("an employee cannot edit someone else's leave", async () => {
    const { PUT } = await leaveCollection();
    as(EMPLOYEE);
    g.__TEST_ROWS__ = [{ _id: ID, requestedBy: OTHER }];
    const { status, calls } = await run(await PUT(request("/api/leave-requests", "PUT", { _id: ID, reason: "mine now" })));
    assert.equal(status, 403);
    assert.equal(calls.filter((c) => c.op === "findByIdAndUpdate").length, 0);
  });
});

describe("resource-route: master data and recruitment", () => {
  test("every signed-in user reads master data (readAll), but writing needs the module", async () => {
    const { GET, PUT } = await import("../../src/app/api/departments/route.ts");
    as(EMPLOYEE);
    assert.equal((await GET(request("/api/departments", "GET") as never)).status, 200);
    const refused = await run(await PUT(request("/api/departments", "PUT", { _id: ID, name: "x" }) as never));
    assert.equal(refused.status, 403);
    assert.deepEqual(refused.body.error?.details, { module: "HR-ORG", action: "edit" });
  });

  test("a custom role with HR-ORG:edit writes org data", async () => {
    const { PUT } = await import("../../src/app/api/departments/route.ts");
    as(customSession(ME, { "HR-ORG": ["view", "edit"] }));
    g.__TEST_UPDATED__ = { _id: ID };
    assert.equal((await PUT(request("/api/departments", "PUT", { _id: ID, name: "Ops" }) as never)).status, 200);
  });

  test("an employee cannot read the job list; a recruiter can", async () => {
    const { GET } = await import("../../src/app/api/jobs/route.ts");
    as(EMPLOYEE);
    assert.equal((await GET(request("/api/jobs", "GET") as never)).status, 403);
    as(RECRUITER);
    assert.equal((await GET(request("/api/jobs", "GET") as never)).status, 200);
  });

  test("deleting a master-data row needs the module's delete", async () => {
    const { DELETE } = await import("../../src/app/api/states/[stateId]/route.ts");
    as(customSession(ME, { "HR-ORG": ["view", "edit"] }));
    const res = await run(await DELETE(request(`/api/states/${ID}`, "DELETE") as never, { params: Promise.resolve({ stateId: ID }) }));
    assert.equal(res.status, 403);
    assert.deepEqual(res.body.error?.details, { module: "HR-ORG", action: "delete" });
  });
});
