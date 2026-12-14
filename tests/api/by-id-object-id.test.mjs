/*
 * Malformed ObjectId on every by-id GET endpoint.
 *
 *   node --import ./tests/api/lib/route-hook.mjs --test tests/api/by-id-object-id.test.mjs
 *
 * 8 of the 14 by-id GET endpoints answered **500** for a malformed path
 * segment: the raw segment went into the query, Mongoose raised a CastError,
 * and the route's catch reported a client error as a server fault. The other 6
 * answered 400, because `resourceItemGetRoute` had an inline 24-hex guard that
 * nothing else shared.
 *
 * These are the REAL route handlers, imported and called. Only the data layer
 * is stubbed (`tests/api/lib/route-hook.mjs`): connectDB, the session guards
 * and the Mongoose models. What is under test is the order in which a handler
 * answers, and that order only exists in the real code:
 *
 *   anonymous                      -> 401   authentication first
 *   employee, not their row        -> 403   authorisation before id validation
 *   malformed id                   -> 400   and the driver is never reached
 *   well-formed id, no record      -> 404   unchanged
 *   well-formed unknown owner id   -> 200 [] unchanged — an owner with no rows
 *
 * The model stub records every query, so "the driver is never reached" is
 * asserted rather than inferred from the status code: a 400 with a recorded
 * `find` would mean the guard ran too late.
 */
import assert from "node:assert/strict";
import test, { beforeEach, describe } from "node:test";

const { messages } = await import("../../src/server/http/messages.ts");
const { isObjectId, OBJECT_ID_PATTERN } = await import("../../src/server/http/object-id.ts");

const { adminSession, employeeSession } = await import("./lib/sessions.mjs");
const ADMIN = adminSession("6adf45fd460a54377d5435b3");
const EMPLOYEE = employeeSession("6adf45fd460a54377d5435b4");

/** Well formed, and belonging to nobody in the fixtures. */
const UNKNOWN_ID = "6ae0493ac8ef97de4e253fa4";

/** Every shape the eight endpoints used to answer 500 for. */
const MALFORMED = [
  "not-an-object-id",
  "123",
  "6ae0493ac8ef97de4e253fa", // 23 characters
  "6ae0493ac8ef97de4e253fa44", // 25
  "zzzzzzzzzzzzzzzzzzzzzzzz", // 24 non-hex
  "6ae0493ac8ef97de4e253f 4", // a space in the middle
  "../../etc/passwd",
  /*
   * The 12-byte form. Mongoose accepts this as an ObjectId, so on the eight
   * endpoints it used to cast successfully and answer 200 with an empty list;
   * the six that already validated have always refused it with 400.
   *
   * Listed here deliberately: one rule for all fourteen is the point of the
   * change, so this is a behaviour change on those eight — from 200 [] to 400
   * — for an id shape no client sends and no stored document uses.
   */
  "abcdefghijkl",
];

/*
 * The fourteen by-id GET endpoints.
 *
 *   fixed      true  = answered 500 before this change (the eight)
 *              false = already answered 400 (the six)
 *   ownerScoped      the segment names a USER whose rows these are, so an
 *                    employee asking for someone else is refused 403
 *   adminOnly        refused for any employee, whatever the id
 *   missing          what a well-formed id that matches nothing answers:
 *                    a by-owner LIST answers 200 with [], an item read 404
 *   envelope         "data" when this route's errors carry `data: null`
 */
const ENDPOINTS = [
  {
    label: "GET /api/attendance/{userId}",
    module: "../../src/app/api/attendance/[attendanceId]/route.ts",
    param: "attendanceId",
    path: "/api/attendance",
    fixed: true,
    ownerScoped: true,
    missing: 200,
    envelope: "data",
  },
  {
    label: "GET /api/attendance/todayattendance/{userId}",
    module: "../../src/app/api/attendance/todayattendance/[todayattendanceId]/route.ts",
    param: "todayattendanceId",
    path: "/api/attendance/todayattendance",
    fixed: true,
    ownerScoped: true,
    missing: 200,
    envelope: "data",
  },
  {
    label: "GET /api/leave-requests/{userId}",
    module: "../../src/app/api/leave-requests/[leaveRequestId]/route.ts",
    param: "leaveRequestId",
    path: "/api/leave-requests",
    fixed: true,
    ownerScoped: true,
    missing: 200,
    envelope: "data",
  },
  {
    label: "GET /api/payslip-requests/{userId}",
    module: "../../src/app/api/payslip-requests/[payslipReqId]/route.ts",
    param: "payslipReqId",
    path: "/api/payslip-requests",
    fixed: true,
    ownerScoped: true,
    missing: 200,
    envelope: "data",
  },
  {
    label: "GET /api/sales-tasks/{userId}",
    module: "../../src/app/api/sales-tasks/[salesTaskId]/route.ts",
    param: "salesTaskId",
    path: "/api/sales-tasks",
    fixed: true,
    ownerScoped: true,
    missing: 200,
    envelope: "data",
  },
  {
    label: "GET /api/tasks/{userId}",
    module: "../../src/app/api/tasks/[taskId]/route.ts",
    param: "taskId",
    path: "/api/tasks",
    fixed: true,
    ownerScoped: true,
    missing: 200,
    envelope: "data",
  },
  {
    label: "GET /api/tasks/taskStats/{userId}",
    module: "../../src/app/api/tasks/taskStats/[taskId]/route.ts",
    param: "taskId",
    path: "/api/tasks/taskStats",
    fixed: true,
    ownerScoped: true,
    missing: 200,
    envelope: "message-only",
  },
  {
    label: "GET /api/tasks/tracker/{taskId}",
    module: "../../src/app/api/tasks/tracker/[taskId]/route.ts",
    param: "taskId",
    path: "/api/tasks/tracker",
    fixed: true,
    // the segment is a TASK id, and any signed-in user may read a task's
    // history — unchanged by this work
    ownerScoped: false,
    missing: 200,
    envelope: "message-only",
  },

  /* ---- the six that already validated; they must not change ---- */
  {
    label: "GET /api/payslips/{payslipId}",
    module: "../../src/app/api/payslips/[payslipId]/route.ts",
    param: "payslipId",
    path: "/api/payslips",
    fixed: false,
    ownerScoped: false,
    missing: 404,
    envelope: "data",
  },
  {
    label: "GET /api/employee-letters/{employeeLetterId}",
    module: "../../src/app/api/employee-letters/[employeeLetterId]/route.ts",
    param: "employeeLetterId",
    path: "/api/employee-letters",
    fixed: false,
    ownerScoped: false,
    missing: 404,
    envelope: "data",
  },
  {
    label: "GET /api/internships/{internshipId}",
    module: "../../src/app/api/internships/[internshipId]/route.ts",
    param: "internshipId",
    path: "/api/internships",
    fixed: false,
    ownerScoped: false,
    missing: 404,
    envelope: "data",
  },
  {
    label: "GET /api/jobs/{jobId}",
    module: "../../src/app/api/jobs/[jobId]/route.ts",
    param: "jobId",
    path: "/api/jobs",
    fixed: false,
    ownerScoped: false,
    missing: 404,
    envelope: "data",
  },
  {
    label: "GET /api/users/{userId}",
    module: "../../src/app/api/users/[userId]/route.ts",
    param: "userId",
    path: "/api/users",
    fixed: false,
    ownerScoped: true,
    missing: 404,
    envelope: "data",
  },
  {
    label: "GET /api/job-applications/{applicationId}",
    module: "../../src/app/api/job-applications/[applicationId]/route.ts",
    param: "applicationId",
    path: "/api/job-applications",
    fixed: false,
    ownerScoped: false,
    adminOnly: true,
    missing: 404,
    envelope: "data",
  },
];

const FIXED = ENDPOINTS.filter((endpoint) => endpoint.fixed);

/** Sets who is calling; `null` is anonymous. */
const as = (session) => {
  globalThis.__TEST_SESSION__ = session;
};

/** Rows the stubbed model answers the next query with. */
const withRows = (rows) => {
  globalThis.__TEST_ROWS__ = rows;
};

beforeEach(() => {
  as(null);
  withRows([]);
  globalThis.__MODEL_CALLS__ = [];
});

/** Calls the real handler and reports status, body and every query it made. */
async function call(endpoint, id) {
  const { GET } = await import(endpoint.module);
  globalThis.__MODEL_CALLS__ = [];

  const url = `http://localhost${endpoint.path}/${encodeURIComponent(id)}`;
  const request = { nextUrl: new URL(url), url, method: "GET", headers: new Headers() };

  const response = await GET(request, { params: Promise.resolve({ [endpoint.param]: id }) });
  return { status: response.status, body: await response.json(), queries: globalThis.__MODEL_CALLS__ };
}

/* ------------------------------------------------------------------ *
 * the helper itself
 * ------------------------------------------------------------------ */

describe("isObjectId", () => {
  test("accepts a 24-character hex string in either case", () => {
    assert.equal(isObjectId("6ae0493ac8ef97de4e253fa4"), true);
    assert.equal(isObjectId("6AE0493AC8EF97DE4E253FA4"), true);
    assert.equal(isObjectId("000000000000000000000000"), true, "the all-zero id is well formed, just absent");
  });

  test("rejects every malformed shape the endpoints answered 500 for", () => {
    for (const value of MALFORMED) {
      assert.equal(isObjectId(value), false, `${JSON.stringify(value)} must be refused`);
    }
  });

  test("rejects a non-string, including the values a missing segment produces", () => {
    for (const value of [undefined, null, 0, 123, {}, [], ["6ae0493ac8ef97de4e253fa4"], new Date()]) {
      assert.equal(isObjectId(value), false, `${String(value)} must be refused`);
    }
  });

  test("rejects the 12-byte form Mongoose would accept — one rule for all fourteen routes", () => {
    // deliberate: the six endpoints that always validated rejected these too
    assert.equal(isObjectId("abcdefghijkl"), false);
  });

  test("the pattern is anchored, so a hex id inside a longer string is refused", () => {
    assert.equal(OBJECT_ID_PATTERN.test("x6ae0493ac8ef97de4e253fa4"), false);
    assert.equal(OBJECT_ID_PATTERN.test("6ae0493ac8ef97de4e253fa4\n"), false);
  });
});

/* ------------------------------------------------------------------ *
 * 1 · authentication answers first
 * ------------------------------------------------------------------ */

describe("anonymous is refused before anything else", () => {
  for (const endpoint of ENDPOINTS) {
    test(`${endpoint.label} — anonymous, well-formed id -> 401`, async () => {
      as(null);
      const { status, queries } = await call(endpoint, UNKNOWN_ID);
      assert.equal(status, 401);
      assert.deepEqual(queries, [], "nothing may be read for a caller with no session");
    });

    test(`${endpoint.label} — anonymous, MALFORMED id -> 401, not 400`, async () => {
      as(null);
      const { status, queries } = await call(endpoint, "not-an-object-id");
      assert.equal(status, 401, "authentication comes before id validation");
      assert.deepEqual(queries, []);
    });
  }
});

/* ------------------------------------------------------------------ *
 * 2 · authorisation answers before id validation
 * ------------------------------------------------------------------ */

describe("an employee asking for rows that are not theirs is refused 403", () => {
  for (const endpoint of ENDPOINTS.filter((e) => e.ownerScoped || e.adminOnly)) {
    test(`${endpoint.label} — employee, someone else's well-formed id -> 403`, async () => {
      as(EMPLOYEE);
      const { status, queries } = await call(endpoint, UNKNOWN_ID);
      assert.equal(status, 403);
      assert.deepEqual(queries, []);
    });

    test(`${endpoint.label} — employee, MALFORMED id -> 403, not 400`, async () => {
      as(EMPLOYEE);
      const { status, queries } = await call(endpoint, "not-an-object-id");
      assert.equal(status, 403, "authorisation comes before id validation, so the id shape is not disclosed");
      assert.deepEqual(queries, []);
    });
  }
});

/* ------------------------------------------------------------------ *
 * 3 · the fix: malformed id -> 400, and the driver is never reached
 * ------------------------------------------------------------------ */

describe("a malformed id is a bad request, on all fourteen endpoints", () => {
  for (const endpoint of ENDPOINTS) {
    for (const malformed of MALFORMED) {
      test(`${endpoint.label} — admin, ${JSON.stringify(malformed)} -> 400`, async () => {
        as(ADMIN);
        const { status, body, queries } = await call(endpoint, malformed);

        assert.equal(status, 400, `${endpoint.label} answered ${status} for ${JSON.stringify(malformed)}`);
        assert.equal(body.message, messages.errors.missingId, "the message catalogue entry, not driver text");
        assert.deepEqual(queries, [], "the malformed id must never reach the driver — that is what produced the 500");
      });
    }

    test(`${endpoint.label} — the 400 keeps this route's own error envelope`, async () => {
      as(ADMIN);
      const { body } = await call(endpoint, "not-an-object-id");

      if (endpoint.envelope === "data") {
        assert.ok("data" in body, "this route's errors carry `data: null`; the 400 must too");
        assert.equal(body.data, null);
      } else {
        assert.equal("data" in body, false, "this route's errors are `{ message }` only");
      }
    });
  }

  test("no 400 body carries driver text", async () => {
    as(ADMIN);
    for (const endpoint of ENDPOINTS) {
      const { body } = await call(endpoint, "not-an-object-id");
      const text = JSON.stringify(body);
      for (const leak of ["Cast to ObjectId", "CastError", "ObjectId failed", "Mongo"]) {
        assert.ok(!text.includes(leak), `${endpoint.label} leaked ${leak}`);
      }
    }
  });
});

/* ------------------------------------------------------------------ *
 * 4 · what must NOT change
 * ------------------------------------------------------------------ */

describe("a well-formed id that matches nothing behaves exactly as before", () => {
  for (const endpoint of ENDPOINTS) {
    test(`${endpoint.label} — admin, unknown id -> ${endpoint.missing}`, async () => {
      as(ADMIN);
      withRows([]);
      const { status, body } = await call(endpoint, UNKNOWN_ID);

      assert.equal(status, endpoint.missing);
      if (endpoint.missing === 200) {
        assert.deepEqual(body.data, [], "a by-owner list with no rows is an empty list, not an error");
        assert.equal(typeof body.message, "string");
      }
    });
  }

  test("the eight owner lists answer 200 with [] for an unknown owner — the most likely way to over-fix this", async () => {
    as(ADMIN);
    withRows([]);
    for (const endpoint of FIXED) {
      const { status, body } = await call(endpoint, UNKNOWN_ID);
      assert.equal(status, 200, `${endpoint.label} must still answer 200`);
      assert.deepEqual(body.data, [], `${endpoint.label} must still answer an empty list`);
    }
  });
});

describe("the happy path is untouched — the id still reaches the query", () => {
  for (const endpoint of FIXED) {
    test(`${endpoint.label} — admin, valid id -> 200 and the query carries that id`, async () => {
      as(ADMIN);
      withRows([{ _id: "6ae0493ac8ef97de4e253fb0", note: "a row" }]);

      const { status, body, queries } = await call(endpoint, UNKNOWN_ID);

      assert.equal(status, 200);
      assert.equal(body.data.length, 1, "the rows the model returned are the rows the caller gets");
      assert.ok(queries.length > 0, "a valid id must still be queried for");
      assert.ok(
        JSON.stringify(queries).includes(UNKNOWN_ID),
        `${endpoint.label}: the id must still be part of the filter — the guard must not have changed the query`
      );
    });
  }

  test("row ownership on the item reads is still enforced AFTER the record is fetched", async () => {
    /*
     * `resourceItemGetRoute` can only check ownership once it has the row, so
     * its 403 comes after the query — unlike the by-owner lists, which know
     * from the segment. Moving the id guard must not have disturbed that:
     * a record belonging to someone else is still refused.
     */
    as(EMPLOYEE);
    withRows([{ _id: UNKNOWN_ID, user: ADMIN._id }]);

    for (const label of ["GET /api/payslips/{payslipId}", "GET /api/employee-letters/{employeeLetterId}", "GET /api/internships/{internshipId}"]) {
      const endpoint = ENDPOINTS.find((candidate) => candidate.label === label);
      const { status } = await call(endpoint, UNKNOWN_ID);
      assert.equal(status, 403, `${label} must still refuse somebody else's record`);
    }
  });

  test("an employee reading their own record on an item read is still served", async () => {
    as(EMPLOYEE);
    withRows([{ _id: UNKNOWN_ID, user: EMPLOYEE._id }]);

    const endpoint = ENDPOINTS.find((candidate) => candidate.label === "GET /api/payslips/{payslipId}");
    const { status, body } = await call(endpoint, UNKNOWN_ID);
    assert.equal(status, 200);
    assert.equal(body.data._id, UNKNOWN_ID);
  });

  test("an employee reading their OWN rows is still allowed", async () => {
    as(EMPLOYEE);
    withRows([{ _id: "6ae0493ac8ef97de4e253fb1" }]);

    for (const endpoint of FIXED.filter((e) => e.ownerScoped)) {
      const { status, body } = await call(endpoint, EMPLOYEE._id);
      assert.equal(status, 200, `${endpoint.label} must still serve an employee their own rows`);
      assert.equal(body.data.length, 1);
    }
  });
});

/* ------------------------------------------------------------------ *
 * 5 · the rule is shared, not copied
 * ------------------------------------------------------------------ */

describe("one definition of the id rule", () => {
  test("no by-id route carries its own copy of the 24-hex pattern", async () => {
    const { readFile } = await import("node:fs/promises");

    for (const endpoint of ENDPOINTS) {
      const source = await readFile(new URL(endpoint.module, import.meta.url), "utf8");
      // the factory-backed routes are three lines long and delegate; the rest
      // must call the helper rather than re-type the regex
      assert.ok(
        !source.includes("0-9a-fA-F]{24}"),
        `${endpoint.label} still carries its own copy of the pattern instead of importing isObjectId`
      );
    }
  });

  test("the shared factory and the CRUD PUT use the helper too", async () => {
    const { readFile } = await import("node:fs/promises");
    const source = await readFile(new URL("../../src/server/crud/resource-route.ts", import.meta.url), "utf8");

    assert.match(source, /import \{ isObjectId \} from "@\/server\/http\/object-id"/);
    assert.ok(!source.includes("0-9a-fA-F]{24}"), "resource-route.ts still carries a copy of the pattern");
  });
});
