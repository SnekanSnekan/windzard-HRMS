/*
 * The search box reaches the columns the list actually shows.
 *
 *   node --import ./tests/api/lib/route-hook.mjs --test tests/api/list-search.test.mjs
 *
 * These are the REAL collection handlers, imported and called. Only the data
 * layer is stubbed (tests/api/lib/route-hook.mjs): connectDB, the session
 * guards and the Mongoose models. The model stub records every query, so what
 * is asserted is the filter the handler built — not what came back, which a
 * stub could make say anything.
 *
 * The bug. Leave Requests shows "Requested User" and Holidays shows "Created
 * By", and both are an email read off a POPULATED reference. The record itself
 * only stores an id, so `find({ "requestedBy.email": /…/ })` matches nothing:
 * typing an email into the box returned an empty table on every screen whose
 * useful column was a reference — leave requests, payslip requests, holidays
 * and sales tasks, where only `remarks` was searchable at all.
 *
 * The fix resolves those to ids first. The risk it introduces is the reason
 * for the last test here: if a lookup that matched nobody contributed nothing
 * to the query, a resource whose searchable columns are ALL references would
 * end up with no filter and answer a hopeless search with the entire list.
 */
import assert from "node:assert/strict";
import test, { beforeEach, describe } from "node:test";

const { adminSession } = await import("./lib/sessions.mjs");
const ADMIN = adminSession("6adf45fd460a54377d5435b3");
/** ids the stubbed User lookup "finds" */
const USER_IDS = [{ _id: "6ae0493ac8ef97de4e253fa4" }, { _id: "6ae0493ac8ef97de4e253fa5" }];

async function listWith(modulePath, { q = "", status = "", refs = {}, rows = USER_IDS } = {}) {
  const { GET } = await import(modulePath);
  globalThis.__MODEL_CALLS__ = [];
  globalThis.__TEST_SESSION__ = ADMIN;
  globalThis.__TEST_REFS__ = refs;
  globalThis.__TEST_ROWS__ = rows;

  const params = new URLSearchParams({ page: "1", limit: "10" });
  if (q) params.set("q", q);
  if (status) params.set("status", status);
  const url = `http://localhost/api/x?${params}`;

  const response = await GET({ nextUrl: new URL(url), url, method: "GET", headers: new Headers() });
  const calls = globalThis.__MODEL_CALLS__;
  return {
    status: response.status,
    /* the LAST find is the list itself; any earlier one resolved a reference */
    listFilter: calls.filter((call) => call.op === "find").at(-1)?.argument,
    lookups: calls.filter((call) => call.op === "find").slice(0, -1),
    calls,
  };
}

const LEAVE = "../../src/app/api/leave-requests/route.ts";
const HOLIDAYS = "../../src/app/api/holidays/route.ts";

/** the clauses of the `$or` the search built */
const clauses = (filter) => filter?.$or ?? [];
const clauseFor = (filter, field) => clauses(filter).find((clause) => field in clause)?.[field];

beforeEach(() => {
  globalThis.__TEST_REFS__ = {};
  globalThis.__TEST_ROWS__ = [];
});

describe("Leave Requests — searching by the requester's email", () => {
  test("the referenced user is looked up, then matched by id", async () => {
    const { listFilter, lookups } = await listWith(LEAVE, {
      q: "ravi@example.com",
      refs: { requestedBy: "User", approvedBy: "User" },
    });

    assert.equal(lookups.length, 2, "one lookup per referenced path, not per field");
    const emailClause = lookups[0].argument.$or.find((clause) => "email" in clause);
    assert.ok(emailClause.email instanceof RegExp, "the reference is searched by pattern");
    assert.match("ravi@example.com", emailClause.email);

    assert.deepEqual(clauseFor(listFilter, "requestedBy"), { $in: USER_IDS.map((row) => row._id) });
  });

  test("the plain fields are still searched, alongside the reference", async () => {
    const { listFilter } = await listWith(LEAVE, { q: "sick", refs: { requestedBy: "User" } });

    const reason = clauseFor(listFilter, "reason");
    assert.ok(reason instanceof RegExp, "reason is a field on the record, so it stays a regex");
    assert.match("sick leave", reason);
    assert.ok(clauseFor(listFilter, "requestedBy"), "and the reference is there too");
  });

  test("a search term is a literal, not a pattern", async () => {
    const { listFilter } = await listWith(LEAVE, { q: "a.b+c" });
    const reason = clauseFor(listFilter, "reason");
    assert.match("a.b+c", reason);
    assert.doesNotMatch("axbc", reason, "an unescaped '.' would match anything here");
  });

  test("no search term means no $or at all", async () => {
    const { listFilter, lookups } = await listWith(LEAVE, { refs: { requestedBy: "User" } });
    assert.equal(clauses(listFilter).length, 0);
    assert.equal(lookups.length, 0, "nothing is looked up when nothing was typed");
  });
});

describe("Holidays — searching by the creator's email", () => {
  test("'Created By' is reachable from the search box", async () => {
    const { listFilter, lookups } = await listWith(HOLIDAYS, {
      q: "priya@example.com",
      refs: { user: "User" },
    });

    assert.equal(lookups.length, 1);
    assert.deepEqual(clauseFor(listFilter, "user"), { $in: USER_IDS.map((row) => row._id) });
  });

  test("reason is searchable as before", async () => {
    const { listFilter } = await listWith(HOLIDAYS, { q: "Diwali", refs: { user: "User" } });
    const reason = clauseFor(listFilter, "reason");
    assert.ok(reason instanceof RegExp);
    assert.match("Diwali", reason);
  });

  /*
   * A path the schema does not report as a reference is left alone rather than
   * guessed at — the stub reports no refs here, so nothing is looked up.
   */
  test("a field that is not a reference is not looked up", async () => {
    const { lookups } = await listWith(HOLIDAYS, { q: "Diwali", refs: {} });
    assert.equal(lookups.length, 0);
  });
});

describe("a search that matches nobody matches nothing", () => {
  test("an empty lookup still narrows the list", async () => {
    const { listFilter } = await listWith(LEAVE, {
      q: "nobody@example.com",
      refs: { requestedBy: "User", approvedBy: "User" },
      rows: [], // the User lookup finds no one
    });

    assert.deepEqual(
      clauseFor(listFilter, "requestedBy"),
      { $in: [] },
      "dropping the clause would leave an $or that matches every row"
    );
    assert.ok(clauses(listFilter).length > 0, "there must still be a filter");
  });
});

describe("Leave Requests — the Approval Status filter", () => {
  test("Approved and Not Approved filter on the stored value", async () => {
    for (const value of ["yes", "no"]) {
      const { listFilter } = await listWith(LEAVE, { status: value });
      assert.equal(listFilter.approvalStatus, value);
    }
  });

  /*
   * The screens label anything that is neither "yes" nor "no" as In
   * Processing — including a row written before the field had a default. The
   * filter has to agree, or it hides rows the list is showing as pending.
   */
  test("In Processing is everything the list labels that way", async () => {
    const { listFilter } = await listWith(LEAVE, { status: "inprocessing" });
    assert.deepEqual(listFilter.approvalStatus, { $nin: ["yes", "no"] });
  });

  test("no filter leaves the status alone", async () => {
    const { listFilter } = await listWith(LEAVE, {});
    assert.ok(!("approvalStatus" in listFilter), "every status is listed by default");
  });

  test("a value that is not a status is ignored, not passed through", async () => {
    const { listFilter } = await listWith(LEAVE, { status: "'; drop" });
    assert.ok(!("approvalStatus" in listFilter));
  });
});
