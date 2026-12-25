/*
 * What the All Tasks filters actually ask MongoDB for.
 *
 *   node --import ./tests/api/lib/route-hook.mjs --test tests/tasks/task-filter-query.test.mjs
 *
 * Offline: the real `buildTaskQuery`, with the models stubbed by the route
 * hook. What is asserted is the QUERY — the filters were believed to work, so
 * the only useful evidence is the object that reaches the driver.
 *
 * Two bugs are pinned here, both of which made a filter look ignored.
 *
 *  1. Clients / Assigned By / Assigned To are typed text resolved to ids, and
 *     the clause was added only `if (ids.length)`. Filtering by a client who
 *     does not exist therefore dropped the clause and answered with EVERY
 *     task — the one answer that is certainly wrong.
 *
 *  2. Values were escaped for the regex twice: once in `taskListUrl` and again
 *     in `contains`. "a.b" went in as `a\.b` and came out as `a\\.b`, which
 *     matches a backslash and any character. Every value holding a `.`, `+` or
 *     `(` — a CTC of 3.5, "C++", "Acme (India)" — matched nothing.
 *
 * And the new behaviour: a filter may hold several values, OR-ed.
 */
import assert from "node:assert/strict";
import test, { beforeEach, describe } from "node:test";

const { buildTaskQuery } = await import("../../src/server/services/tasks.ts");
const { encodeFilterValues } = await import("../../src/features/tasks/filter-values.ts");
const { taskListUrl } = await import("../../src/features/tasks/api.ts");

const { adminSession, employeeSession } = await import("../api/lib/sessions.mjs");
const ADMIN = adminSession("6adf45fd460a54377d5435b3");
const EMPLOYEE = employeeSession("6adf45fd460a54377d5435b4");
const FOUND = [{ _id: "6ae0493ac8ef97de4e253fa4" }, { _id: "6ae0493ac8ef97de4e253fa5" }];

/** Build the filter for a set of query parameters. */
async function queryFor(params, { session = ADMIN, rows = FOUND, options = {} } = {}) {
  globalThis.__MODEL_CALLS__ = [];
  globalThis.__TEST_ROWS__ = rows;
  const search = new URLSearchParams(params);
  const filter = await buildTaskQuery(search, session, options);
  return { filter, lookups: globalThis.__MODEL_CALLS__.filter((call) => call.op === "find") };
}

/** Does the clause this filter built actually match the text? */
const matches = (clause, text) =>
  clause?.$regex !== undefined
    ? new RegExp(clause.$regex, clause.$options ?? "").test(text)
    : clause.$in.some((pattern) => pattern.test(text));

beforeEach(() => {
  globalThis.__TEST_ROWS__ = FOUND;
});

describe("one value, matched as a literal substring", () => {
  test("a plain value still filters", async () => {
    const { filter } = await queryFor({ searchName: "Ravi" });
    assert.ok(matches(filter.candidateName, "Ravi Kumar"));
    assert.ok(!matches(filter.candidateName, "Priya"));
  });

  /* bug 2: these are the values that used to match nothing at all */
  test("a value with a regex metacharacter finds itself", async () => {
    for (const [key, field, value, text] of [
      ["selectedCurrentCtc", "currentCtc", "3.5", "3.5 LPA"],
      ["searchStatus", "taskStatus", "C++", "C++ developer"],
      ["searchName", "candidateName", "Acme (India)", "Acme (India) Pvt"],
    ]) {
      const { filter } = await queryFor({ [key]: value });
      assert.ok(matches(filter[field], text), `${value} should match ${text}`);
    }
  });

  test("and is still a literal, not a pattern (ledger #16 holds)", async () => {
    const { filter } = await queryFor({ searchName: "a.b" });
    assert.ok(matches(filter.candidateName, "a.b"));
    assert.ok(!matches(filter.candidateName, "axb"), "an unescaped '.' would match this");
  });
});

describe("several values at once, OR-ed", () => {
  test("two statuses list both", async () => {
    const { filter } = await queryFor({ searchStatus: encodeFilterValues(["Shortlisted", "Joined"]) });
    assert.ok(Array.isArray(filter.taskStatus.$in), "several values become one $in clause");
    assert.ok(matches(filter.taskStatus, "Shortlisted"));
    assert.ok(matches(filter.taskStatus, "Joined"));
    assert.ok(!matches(filter.taskStatus, "Rejected"), "and nothing else");
  });

  test("three values work the same way", async () => {
    const { filter } = await queryFor({ searchLocation: encodeFilterValues(["Chennai", "Madurai", "Salem"]) });
    assert.equal(filter.candidateLocation.$in.length, 3);
    for (const city of ["Chennai", "Madurai", "Salem"]) assert.ok(matches(filter.candidateLocation, city));
  });

  test("a value containing a comma stays one value", async () => {
    const { filter } = await queryFor({ searchStatus: encodeFilterValues(["Interview, round 2"]) });
    assert.ok(matches(filter.taskStatus, "Interview, round 2"));
    assert.ok(!matches(filter.taskStatus, "round 2 only"), "it must not have been split in two");
  });

  test("several clients are resolved in one lookup", async () => {
    const { filter, lookups } = await queryFor({ searchClients: encodeFilterValues(["Acme", "Nova"]) });
    assert.equal(lookups.length, 1, "one query to Client, not one per name");
    assert.equal(lookups[0].argument.$or.length, 2);
    assert.deepEqual(filter.client, { $in: FOUND.map((doc) => doc._id) });
  });

  test("several experiences become an $in of ids", async () => {
    const ids = ["6ae0493ac8ef97de4e253fa4", "6ae0493ac8ef97de4e253fa5"];
    const { filter } = await queryFor({ selectedExperienceIn: encodeFilterValues(ids) });
    assert.deepEqual(filter.experienceIn, { $in: ids });
  });
});

describe("a filter that matches nobody returns nothing, not everything", () => {
  /* bug 1 — the clause used to disappear and the whole list came back */
  for (const [key, field] of [
    ["searchClients", "client"],
    ["searchAssignedBy", "assignedBy"],
    ["searchAssignedTo", "assignedTo"],
  ]) {
    test(`${key} naming nobody still narrows the list`, async () => {
      const { filter } = await queryFor({ [key]: "nobody@example.com" }, { rows: [] });
      assert.deepEqual(filter[field], { $in: [] }, "dropping this clause lists every task");
    });
  }

  test("and an unset filter adds no clause at all", async () => {
    const { filter, lookups } = await queryFor({});
    for (const field of ["client", "assignedBy", "candidateName"]) {
      assert.ok(!(field in filter), `${field} must be absent when nothing was filtered`);
    }
    assert.equal(lookups.length, 0, "nothing is looked up when nothing was asked");
  });
});

describe("the search box", () => {
  test("looks in the task's columns, its client and its people", async () => {
    const { filter } = await queryFor({ q: " Ravi " });
    const by = Object.assign({}, ...filter.$or);
    assert.ok(matches(by.candidateName, "ravi kumar"));
    assert.ok(matches(by.candidateEmail, "ravi@example.com"));
    for (const field of ["client", "assignedTo", "assignedBy"]) assert.deepEqual(by[field], { $in: FOUND.map((doc) => doc._id) });
  });

  test("is a literal, and an empty box adds nothing", async () => {
    const { filter } = await queryFor({ q: "a.b" });
    assert.ok(!matches(Object.assign({}, ...filter.$or).candidateName, "axb"));
    assert.ok(!("$or" in (await queryFor({ q: "  " })).filter));
  });

  test("never widens an employee's own list", async () => {
    const { filter } = await queryFor({ q: "Ravi" }, { session: EMPLOYEE });
    assert.equal(String(filter.assignedTo), EMPLOYEE._id);
  });
});

describe("who may see what is unchanged", () => {
  test("an employee is pinned to their own tasks (ledger #26)", async () => {
    const { filter } = await queryFor(
      { searchAssignedTo: "someone.else@example.com" },
      { session: EMPLOYEE }
    );
    assert.equal(filter.assignedTo, EMPLOYEE._id, "their own id, whatever they asked for");
  });

  test("an employee's searchAssignedTo is never even looked up", async () => {
    const { lookups } = await queryFor({ searchAssignedTo: "someone.else@example.com" }, { session: EMPLOYEE });
    assert.equal(lookups.length, 0);
  });

  test("an admin sees everyone by default", async () => {
    const { filter } = await queryFor({});
    assert.ok(!("assignedTo" in filter));
  });
});

/*
 * The two halves joined up. `taskListUrl` is where bug 2 lived, so a test that
 * builds the parameters by hand cannot see it come back: this one sends the
 * filter the way the page does and asks whether the query still matches.
 */
describe("the whole path, from the filter box to the query", () => {
  const SESSION = { user: { _id: ADMIN._id }, access: null, can: () => true, canAny: () => true };
  const blankQuery = Object.fromEntries(
    [
      "selectedCreatedDate", "selectedUpdatedDate", "searchName", "searchEmail", "searchPhone",
      "searchAssignedBy", "searchAssignedTo", "searchClients", "searchLocation", "searchStatus",
      "searchSourcedFrom", "selectedExperienceIn", "selectedCurrentOrganisation", "selectedCurrentCtc",
    ].map((key) => [key, ""])
  );

  const throughPage = async (filters) => {
    const url = taskListUrl(SESSION, { page: 1, limit: 10, sort: "", ...blankQuery, ...filters });
    return queryFor(new URL(url, "http://localhost").searchParams);
  };

  test("a CTC of 3.5 typed on the page still matches 3.5", async () => {
    const { filter } = await throughPage({ selectedCurrentCtc: "3.5" });
    assert.ok(matches(filter.currentCtc, "3.5 LPA"), "escaping it twice made this fail");
    assert.ok(!matches(filter.currentCtc, "3x5"), "and it is still a literal");
  });

  test("two statuses picked on the page arrive as two", async () => {
    const { filter } = await throughPage({ searchStatus: encodeFilterValues(["Shortlisted", "Joined"]) });
    assert.equal(filter.taskStatus.$in.length, 2);
    assert.ok(matches(filter.taskStatus, "Joined"));
  });

  /*
   * The one shape that still tells the two apart.
   *
   * The multi-value decoder treats a backslash as an escape, so it happens to
   * absorb a second round of regex-escaping for every ordinary value — put
   * `literal` back in taskListUrl and a CTC of 3.5 keeps working. A value
   * carrying a REAL backslash is where that coincidence ends, so this is the
   * case that actually fails if the escaping is ever reintroduced.
   */
  test("a value containing a backslash is escaped once, not twice", async () => {
    const { filter } = await throughPage({ searchName: encodeFilterValues(["a\\\\b"]) });
    assert.ok(matches(filter.candidateName, "a\\\\b"), "escaping it twice would need two backslashes to match");
  });

  test("a client name with a comma survives the round trip", async () => {
    const { lookups } = await throughPage({ searchClients: encodeFilterValues(["Acme, Inc."]) });
    assert.equal(lookups[0].argument.$or.length, 1, "one name, not two");
  });
});

describe("the dates", () => {
  test("a created date becomes a one-day window", async () => {
    const { filter } = await queryFor({ selectedCreatedDate: "2026-11-02" });
    assert.ok(filter.createdAt.$gte instanceof Date);
    assert.ok(filter.createdAt.$lt instanceof Date);
    assert.equal((filter.createdAt.$lt - filter.createdAt.$gte) / 3600000, 24, "exactly one day wide");
  });

  test("an unparseable date is ignored rather than throwing", async () => {
    const { filter } = await queryFor({ selectedCreatedDate: "not-a-date" });
    assert.ok(!("createdAt" in filter));
  });
});
