/*
 * A server-paged table's export collects every matching row, not the page.
 *
 *   node --import ./tests/auth/lib/alias-hook.mjs --test tests/ui/export-fetch-all.test.ts
 *
 * Offline: `fetch` is a stub in this process. Nothing leaves it.
 *
 * `fetchAllPages` is what the All Attendance export hands to DataTable, and it
 * has one trap worth a test of its own. `listQuerySchema` does not merely cap
 * `limit` — it requires the value to be one of PAGE_SIZES and silently falls
 * back to the DEFAULT (10) for anything else. So an export that asked for
 * "everything" in one request would come back with ten records, no error, and
 * a file that looks perfectly fine. The page size therefore has to be a real
 * PAGE_SIZES value, and the rest has to be walked.
 */

import { test, describe, beforeEach } from "node:test";
import assert from "node:assert/strict";

import { PAGE_SIZES, DEFAULT_PAGE_SIZE } from "@/components/table/page-sizes";

const MAX_PAGE_SIZE = PAGE_SIZES[PAGE_SIZES.length - 1];

(globalThis as unknown as Record<string, unknown>).window = {
  location: { origin: "http://localhost:3000" },
};

let requested: string[] = [];
let pageRows: (page: number) => number;
let reportedTotal: number;

(globalThis as unknown as Record<string, unknown>).fetch = async (url: unknown) => {
  const asked = String(url);
  requested.push(asked);
  const page = Number(new URL(asked, "http://localhost:3000").searchParams.get("page"));
  return {
    ok: true,
    status: 200,
    headers: { get: () => null, has: () => false },
    json: async () => ({
      message: "ok",
      data: Array.from({ length: pageRows(page) }, (_, index) => ({ _id: `${page}-${index}` })),
      total: reportedTotal,
    }),
  };
};

const { fetchAllPages } = await import("@/features/resources/use-resource");

const ENDPOINT = "/api/attendance?page=1&limit=10&month=November%20-%202026&status=Present&from=2026-11-01";
const paramsOf = (url: string) => new URL(url, "http://localhost:3000").searchParams;

describe("collecting every page", () => {
  beforeEach(() => {
    requested = [];
  });

  test("it asks for a page size the server will actually honour", async () => {
    reportedTotal = 5;
    pageRows = () => 5;

    await fetchAllPages(ENDPOINT);

    const limit = paramsOf(requested[0]).get("limit");
    assert.equal(limit, String(MAX_PAGE_SIZE));
    assert.ok(
      (PAGE_SIZES as readonly number[]).includes(Number(limit)),
      "a limit outside PAGE_SIZES is replaced by the default and the export quietly shrinks"
    );
    assert.notEqual(Number(limit), DEFAULT_PAGE_SIZE, "the table's default would mean ten rows a request");
  });

  test("pages are walked until the last, short one", async () => {
    reportedTotal = MAX_PAGE_SIZE * 2 + 3;
    pageRows = (page) => (page <= 2 ? MAX_PAGE_SIZE : 3);

    const all = await fetchAllPages(ENDPOINT);

    assert.equal(all.length, reportedTotal);
    assert.deepEqual(requested.map((url) => paramsOf(url).get("page")), ["1", "2", "3"]);
  });

  test("the filters on screen are carried through every request", async () => {
    reportedTotal = MAX_PAGE_SIZE + 5;
    pageRows = (page) => (page === 1 ? MAX_PAGE_SIZE : 5);

    await fetchAllPages(ENDPOINT);

    assert.equal(requested.length, 2, "this case has to actually page, or it proves nothing");
    for (const url of requested) {
      assert.equal(paramsOf(url).get("month"), "November - 2026");
      assert.equal(paramsOf(url).get("status"), "Present");
      assert.equal(paramsOf(url).get("from"), "2026-11-01", "an export of the wrong rows is worse than none");
    }
  });

  test("a single short page is a single request", async () => {
    reportedTotal = 4;
    pageRows = () => 4;

    assert.equal((await fetchAllPages(ENDPOINT)).length, 4);
    assert.equal(requested.length, 1);
  });

  test("no rows is an empty list, not a hang", async () => {
    reportedTotal = 0;
    pageRows = () => 0;

    assert.deepEqual(await fetchAllPages(ENDPOINT), []);
    assert.equal(requested.length, 1);
  });

  /*
   * The brake. A server that never returns a short page would otherwise be
   * walked for ever, and the only symptom would be a button that never comes
   * back; `total` ends it when the page size does not.
   */
  test("a server that always answers with a full page is stopped by the total", async () => {
    reportedTotal = MAX_PAGE_SIZE + 10;
    pageRows = () => MAX_PAGE_SIZE;

    const all = await fetchAllPages(ENDPOINT);

    assert.equal(requested.length, 2);
    assert.equal(all.length, MAX_PAGE_SIZE * 2);
  });
});
