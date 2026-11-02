/*
 * The CSV export collects every task the filters match, not the first page.
 *
 *   node --import ./tests/auth/lib/alias-hook.mjs --test tests/tasks/task-export-fetch.test.ts
 *
 * Offline: `fetch` is a stub in this process. Nothing leaves it.
 *
 * Why this is its own file. The table holds one page, so the export has to go
 * and get the rest — and it cannot simply ask for them all, because
 * `taskPaging` (src/server/services/tasks.ts) clamps `limit` to 100 and
 * answers a larger request with the first hundred and no complaint. An export
 * that asked for "everything" would therefore hand over 100 rows and look
 * entirely successful, which is the same class of quiet wrongness ledger #48
 * was: a file that downloads fine and is not what it claims to be.
 *
 * So what is asserted is the paging itself: the cap is respected, the pages
 * are walked, the filters survive the walk, and the loop always ends.
 */

import { test, describe, beforeEach } from "node:test";
import assert from "node:assert/strict";

const SERVER_CAP = 100;

(globalThis as unknown as Record<string, unknown>).window = {
  location: { origin: "http://localhost:3000" },
};

let requested: string[] = [];
/** rows the fake server returns for a given page */
let pageRows: (page: number) => number;
let reportedTotal: number;

(globalThis as unknown as Record<string, unknown>).fetch = async (url: unknown) => {
  const asked = String(url);
  requested.push(asked);
  const page = Number(new URL(asked, "http://localhost:3000").searchParams.get("page"));
  const rows = Array.from({ length: pageRows(page) }, (_, index) => ({ _id: `${page}-${index}` }));
  return {
    ok: true,
    status: 200,
    headers: { get: () => null, has: () => false },
    json: async () => ({ message: "ok", data: rows, total: reportedTotal, page }),
  };
};

const { fetchAllTasks } = await import("@/features/tasks/api");

const LIST_URL = "/api/tasks?page=1&limit=10&searchName=ravi&searchStatus=Shortlisted";
const paramsOf = (url: string) => new URL(url, "http://localhost:3000").searchParams;

describe("walking the pages", () => {
  beforeEach(() => {
    requested = [];
  });

  test("three pages are collected into one list", async () => {
    reportedTotal = 201;
    pageRows = (page) => (page <= 2 ? SERVER_CAP : 1);

    const all = await fetchAllTasks(LIST_URL);

    assert.equal(all.length, 201, "every matching task, not the page on screen");
    assert.equal(requested.length, 3);
    assert.deepEqual(
      requested.map((url) => paramsOf(url).get("page")),
      ["1", "2", "3"]
    );
  });

  test("it asks for the server's maximum, never the table's page size", async () => {
    reportedTotal = 5;
    pageRows = () => 5;

    await fetchAllTasks(LIST_URL);

    for (const url of requested) {
      assert.equal(paramsOf(url).get("limit"), String(SERVER_CAP), "limit=10 would mean 10 requests per 100 rows");
    }
  });

  test("the filters on screen are carried through every request", async () => {
    reportedTotal = 150;
    pageRows = (page) => (page === 1 ? SERVER_CAP : 50);

    await fetchAllTasks(LIST_URL);

    assert.equal(requested.length, 2, "this case has to actually page, or it proves nothing");
    for (const url of requested) {
      assert.equal(paramsOf(url).get("searchName"), "ravi");
      assert.equal(paramsOf(url).get("searchStatus"), "Shortlisted", "an export of the wrong rows is worse than none");
    }
  });

  test("one short page is one request", async () => {
    reportedTotal = 7;
    pageRows = () => 7;

    const all = await fetchAllTasks(LIST_URL);

    assert.equal(all.length, 7);
    assert.equal(requested.length, 1, "nothing to page through");
  });

  test("no rows at all is an empty list, not a hang", async () => {
    reportedTotal = 0;
    pageRows = () => 0;

    assert.deepEqual(await fetchAllTasks(LIST_URL), []);
    assert.equal(requested.length, 1);
  });

  /*
   * The brake. A server that keeps answering with full pages would otherwise
   * be walked for ever, and the only symptom would be a button that never
   * comes back. `total` ends it even when the page size never does.
   */
  test("a server that always returns a full page is still stopped by the total", async () => {
    reportedTotal = 150;
    pageRows = () => SERVER_CAP; // never short, so only `total` can end the loop

    const all = await fetchAllTasks(LIST_URL);

    assert.equal(requested.length, 2, "stopped once the total was reached");
    assert.equal(all.length, 200);
  });
});
