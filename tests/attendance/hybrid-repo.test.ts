/**
 * The Mongo + Postgres attendance store, without either database.
 *
 *   node --import ./tests/api/lib/route-hook.mjs --test tests/attendance/hybrid-repo.test.ts
 *
 * Offline. The two stores are in-memory fakes that obey the AttendanceRepo
 * contract (window, sort, offset/limit), so what is asserted is the hybrid's
 * own job: which store is asked, and that pages cut across the cutover hold
 * every row exactly once, in order. The Postgres WHERE is checked as rendered
 * SQL. MONGO-POSTGRES-HYBRID-DB-PLAN.md §6 and §9.
 */
import assert from "node:assert/strict";
import test, { describe } from "node:test";

import { PgDialect } from "drizzle-orm/pg-core";

import { splitWindow } from "@/server/db/cutover.ts";
import { HybridAttendanceRepo, compareRecords } from "@/server/repositories/attendance/hybrid.ts";
import { criteriaToMongo } from "@/server/repositories/attendance/mongo-filter.ts";
import { criteriaToSql, workDayOf } from "@/server/repositories/attendance/pg.ts";
import type { AttendanceCriteria, AttendanceRecord, AttendanceRepo, ListOptions } from "@/server/repositories/attendance/types.ts";

const CUTOVER = new Date("2027-01-01T00:00:00+05:30");
const at = (iso: string) => new Date(iso);

/* ---------- an in-memory store that honours the repository contract ---------- */

type Call = { op: string; criteria?: AttendanceCriteria; options?: ListOptions };

function fakeStore(name: string, rows: AttendanceRecord[]) {
  const calls: Call[] = [];
  const matches = (row: AttendanceRecord, c: AttendanceCriteria) =>
    (!c.userId || row.user === c.userId) &&
    (!c.created?.from || row.createdAt >= c.created.from) &&
    (!c.created?.to || row.createdAt < c.created.to);

  const repo: AttendanceRepo = {
    async list(c, o = {}) {
      calls.push({ op: "list", criteria: c, options: o });
      const field = o.sort?.field ?? "createdAt";
      const sorted = rows.filter((row) => matches(row, c)).sort(compareRecords(field, o.sort?.direction ?? -1));
      return o.limit === undefined ? sorted : sorted.slice(o.offset ?? 0, (o.offset ?? 0) + o.limit);
    },
    async count(c) {
      calls.push({ op: "count", criteria: c });
      return rows.filter((row) => matches(row, c)).length;
    },
    async findById(id) {
      calls.push({ op: "findById" });
      return rows.find((row) => row._id === id) ?? null;
    },
    async openDay(userId, stamp) {
      calls.push({ op: "openDay" });
      const record = { _id: `${name}-new`, user: userId, createdAt: new Date(stamp) };
      rows.push(record);
      return { record, created: true };
    },
    async update(id, _guard, patch) {
      calls.push({ op: "update" });
      const row = rows.find((r) => r._id === id);
      return row ? Object.assign(row, patch) : null;
    },
    async closeStaleSessions() {
      calls.push({ op: "closeStaleSessions" });
      return 1;
    },
    async delete(id) {
      calls.push({ op: "delete" });
      rows.splice(rows.findIndex((r) => r._id === id), 1);
    },
  };
  return { repo, calls, rows };
}

/** 5 December rows in Mongo, 5 January rows in Postgres, statuses interleaved. */
function setup() {
  const statuses = ["Present", "Absent", "Auto Closed", "Present", null];
  const legacy = fakeStore("mongo", Array.from({ length: 5 }, (_, i) => ({
    _id: `m${i}`, user: "u1", createdAt: at(`2026-12-2${i}T04:00:00Z`), date: at(`2026-12-2${i}T04:00:00Z`), status: statuses[i],
  })));
  const current = fakeStore("pg", Array.from({ length: 5 }, (_, i) => ({
    _id: `p${i}`, user: "u1", createdAt: at(`2027-01-0${i + 2}T04:00:00Z`), date: at(`2027-01-0${i + 2}T04:00:00Z`), status: statuses[4 - i], source: "current",
  })));
  return { legacy, current, hybrid: new HybridAttendanceRepo(current.repo, legacy.repo, CUTOVER) };
}

const ids = (rows: AttendanceRecord[]) => rows.map((row) => row._id);

/* ---------- the window split ---------- */

describe("splitWindow", () => {
  test("entirely before the cutover → Mongo only", () => {
    const { legacy, current } = splitWindow({ from: at("2026-12-01T00:00:00Z"), to: at("2026-12-31T00:00:00Z") }, CUTOVER);
    assert.deepEqual(legacy, { from: at("2026-12-01T00:00:00Z"), to: at("2026-12-31T00:00:00Z") });
    assert.equal(current, null);
  });

  test("entirely after the cutover → Postgres only", () => {
    const { legacy, current } = splitWindow({ from: at("2027-01-05T00:00:00Z") }, CUTOVER);
    assert.equal(legacy, null);
    assert.deepEqual(current, { from: at("2027-01-05T00:00:00Z") });
  });

  test("spanning the cutover → both, meeting exactly at it", () => {
    const { legacy, current } = splitWindow({ from: at("2026-12-20T00:00:00Z"), to: at("2027-01-10T00:00:00Z") }, CUTOVER);
    assert.deepEqual(legacy, { from: at("2026-12-20T00:00:00Z"), to: CUTOVER });
    assert.deepEqual(current, { from: CUTOVER, to: at("2027-01-10T00:00:00Z") });
  });

  test("no window (All) → both, open at the far ends", () => {
    const { legacy, current } = splitWindow(undefined, CUTOVER);
    assert.deepEqual(legacy, { to: CUTOVER });
    assert.deepEqual(current, { from: CUTOVER });
  });

  test("a window ending exactly at the cutover never reaches Postgres", () => {
    assert.equal(splitWindow({ to: CUTOVER }, CUTOVER).current, null);
  });
});

/* ---------- reads ---------- */

describe("list", () => {
  test("old dates are answered by Mongo alone", async () => {
    const { hybrid, current } = setup();
    const rows = await hybrid.list({ created: { from: at("2026-12-01T00:00:00Z"), to: at("2026-12-31T00:00:00Z") } });
    assert.deepEqual(ids(rows), ["m4", "m3", "m2", "m1", "m0"]);
    assert.equal(current.calls.length, 0, "Postgres must not be queried for a window before the cutover");
  });

  test("new dates are answered by Postgres alone", async () => {
    const { hybrid, legacy } = setup();
    const rows = await hybrid.list({ created: { from: CUTOVER } });
    assert.deepEqual(ids(rows), ["p4", "p3", "p2", "p1", "p0"]);
    assert.equal(legacy.calls.length, 0);
  });

  test("All (unpaged) is new then old, newest first", async () => {
    const { hybrid } = setup();
    assert.deepEqual(ids(await hybrid.list({})), ["p4", "p3", "p2", "p1", "p0", "m4", "m3", "m2", "m1", "m0"]);
  });

  test("legacy rows are tagged with their store", async () => {
    const { hybrid } = setup();
    const rows = await hybrid.list({});
    assert.ok(rows.every((row) => row.source === (String(row._id).startsWith("p") ? "current" : "legacy")));
  });

  for (const direction of [-1, 1] as const) {
    for (const limit of [1, 3, 4, 7, 10]) {
      test(`date sort ${direction === -1 ? "desc" : "asc"}, pages of ${limit}: every row once, in order`, async () => {
        const { hybrid } = setup();
        const sort = { field: "createdAt" as const, direction };
        const expected = ids(await hybrid.list({}, { sort }));
        const seen: unknown[] = [];
        for (let offset = 0; offset < 12; offset += limit) seen.push(...ids(await hybrid.list({}, { sort, offset, limit })));
        assert.deepEqual(seen, expected);
      });
    }
  }

  for (const direction of [-1, 1] as const) {
    test(`status sort ${direction === -1 ? "desc" : "asc"} merges both stores into one order`, async () => {
      const { hybrid } = setup();
      const sort = { field: "status" as const, direction };
      const all = await hybrid.list({}, { sort });
      const statuses = all.map((row) => row.status);
      const reference = [...all].sort(compareRecords("status", direction)).map((row) => row.status);
      assert.deepEqual(statuses, reference);

      const seen: unknown[] = [];
      for (let offset = 0; offset < 10; offset += 3) seen.push(...ids(await hybrid.list({}, { sort, offset, limit: 3 })));
      assert.deepEqual(seen, ids(all), "paged merge must equal the unpaged merge");
    });
  }

  test("count adds the two stores", async () => {
    const { hybrid } = setup();
    assert.equal(await hybrid.count({}), 10);
    assert.equal(await hybrid.count({ created: { to: CUTOVER } }), 5);
  });
});

/* ---------- writes ---------- */

describe("writes", () => {
  const today = { from: at("2027-01-09T18:30:00Z"), to: at("2027-01-10T18:30:00Z") };

  test("Office In after the cutover opens the day in Postgres", async () => {
    const { hybrid, current, legacy } = setup();
    const { record } = await hybrid.openDay("u1", "2027-01-10T04:00:00Z", {}, today);
    assert.equal(record._id, "pg-new");
    assert.ok(!legacy.calls.some((call) => call.op === "openDay"));
    assert.ok(current.calls.some((call) => call.op === "openDay"));
  });

  test("Office In before the cutover instant still opens in Mongo", async () => {
    const { hybrid } = setup();
    const { record } = await hybrid.openDay("u1", "2026-12-31T10:00:00Z", {}, today);
    assert.equal(record._id, "mongo-new");
  });

  test("a day opened in Mongo is updated in Mongo (closing it after the cutover)", async () => {
    const { hybrid, current, legacy } = setup();
    const updated = await hybrid.update("m4", {}, { officeOut: "2027-01-01T01:00:00Z" });
    assert.equal(updated?.officeOut, "2027-01-01T01:00:00Z");
    assert.ok(legacy.calls.some((call) => call.op === "update"));
    assert.ok(!current.calls.some((call) => call.op === "update"));
  });

  test("a Postgres row is updated in Postgres", async () => {
    const { hybrid, legacy } = setup();
    await hybrid.update("p1", {}, { status: "Present" });
    assert.ok(!legacy.calls.some((call) => call.op === "update"));
  });

  test("stale days are closed in both stores", async () => {
    const { hybrid } = setup();
    assert.equal(await hybrid.closeStaleSessions("u1", CUTOVER, {}), 2);
  });

  test("findById falls back to Mongo", async () => {
    const { hybrid } = setup();
    assert.equal((await hybrid.findById("m2"))?._id, "m2");
    assert.equal((await hybrid.findById("p2"))?._id, "p2");
    assert.equal(await hybrid.findById("nope"), null);
  });
});

/* ---------- criteria → each store ---------- */

describe("criteria", () => {
  test("an employee pinned to themselves cannot widen it with the email box (Mongo)", () => {
    const filter = criteriaToMongo({ userId: "me", userIn: ["me", "someone-else"] });
    assert.deepEqual(filter.user, { $in: ["me"] });
  });

  test("…and a match on someone else only leaves nothing", () => {
    assert.deepEqual(criteriaToMongo({ userId: "me", userIn: ["someone-else"] }).user, { $in: [] });
  });

  const render = (criteria: AttendanceCriteria) => new PgDialect().sqlToQuery(criteriaToSql(criteria)!);

  test("Postgres: visibility AND the email box, both applied", () => {
    const { sql, params } = render({ userId: "me", userIn: ["me", "x"] });
    assert.match(sql, /"user_id" = \$1 and "attendance"\."user_id" in \(\$2, \$3\)|"user_id" = \$1.*in \(\$2, \$3\)/);
    assert.deepEqual(params, ["me", "me", "x"]);
  });

  test("Postgres: status is a literal, case-insensitive starts-with", () => {
    const { sql, params } = render({ statusPrefix: "a_b%" });
    assert.match(sql, /ilike/);
    assert.deepEqual(params, ["a\\_b\\%%"], "LIKE wildcards typed into the box are escaped");
  });

  test("Postgres: the search box looks at the archived breaks too", () => {
    const { sql } = render({ search: { term: "x", userIds: [] } });
    assert.match(sql, /jsonb_array_elements/);
  });

  test("Postgres: garbage in the Month box matches nothing", () => {
    assert.match(render({ matchNothing: true }).sql, /false/);
  });

  test("work_day is the IST calendar day", () => {
    assert.equal(workDayOf("2026-12-31T19:00:00Z"), "2027-01-01", "00:30 IST on 1 Jan belongs to 1 Jan");
    assert.equal(workDayOf("2026-12-31T18:00:00Z"), "2026-12-31");
  });
});
