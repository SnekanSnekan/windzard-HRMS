/**
 * The All Attendance filters have to reach MongoDB, not just the URL.
 *
 *   node --import ./tests/api/lib/route-hook.mjs --test tests/attendance/list-filters.test.ts
 *
 * Offline: the filter builder and the sort parser, inspected as plain objects.
 * No database — what is asserted is the QUERY, which is where these broke.
 *
 * The ROUTE hook, not the alias hook: the service imports
 * `@/server/auth/session`, which reaches next-auth and so `next/server`,
 * which plain Node cannot resolve. The route hook is the one that stubs it.
 *
 * WHAT WENT WRONG
 * Four controls on that screen did nothing, and each failed silently:
 *
 *   Month    `{ date: { $regex: … } }` against a field declared `type: Date`.
 *            A regex matches no BSON date and raises no error, so picking a
 *            month emptied the table.
 *   Status   `^absent`, case-sensitive, against the stored "Absent". The box
 *            offers the lower-case spelling the legacy filter used, so the
 *            Absent option always came back with nothing.
 *   Search   `q` was parsed and sent and never read. The table is in
 *            `manualFiltering` mode there, so it did not filter either.
 *   Sort     `query.sort` was parsed and never used; the order was always
 *            `createdAt: -1`.
 */
import assert from "node:assert/strict";
import test, { describe } from "node:test";

import { parseSort } from "@/features/resources/list-query.ts";
import { ATTENDANCE_SORT_FIELDS, attendanceSearchFilter } from "@/server/services/attendance.ts";

const build = (pairs: Record<string, string>) => attendanceSearchFilter(new URLSearchParams(pairs));

describe("the Month box", () => {
  test("becomes a window on the date, not a regex", async () => {
    const filter = (await build({ month: "November-2026" })) as { date?: { $gte: Date; $lt: Date } };
    assert.ok(filter.date, "no date filter was built");
    assert.ok(filter.date.$gte instanceof Date, "a regex cannot match a BSON date");
    assert.ok(filter.date.$lt instanceof Date);
    assert.ok(filter.date.$gte < filter.date.$lt);
  });

  /*
   * Built in the app's zone, so a server moved to a UTC box does not shift the
   * month by 5h30. IST midnight on 1 November is 18:30 UTC on 31 October.
   */
  test("the window is a whole month, in the app's zone", async () => {
    const filter = (await build({ month: "November-2026" })) as { date: { $gte: Date; $lt: Date } };
    const days = (filter.date.$lt.getTime() - filter.date.$gte.getTime()) / 86_400_000;
    assert.equal(days, 30, "November has 30 days; the last one must not be dropped");
  });

  test("the spellings the box can produce all parse", async () => {
    for (const month of ["November-2026", "Nov-2026", "2026-11"]) {
      const filter = (await build({ month })) as { date?: { $gte: Date } };
      assert.ok(filter.date?.$gte instanceof Date, `${month} did not parse`);
    }
  });

  /* The box takes free text. A filter that is on must never behave as if it were off. */
  test("text that is not a month matches nothing, rather than everything", async () => {
    const filter = (await build({ month: "garbage" })) as { _id?: { $in: unknown[] }; date?: unknown };
    assert.deepEqual(filter._id, { $in: [] });
    assert.equal(filter.date, undefined);
  });
});

describe("the Status box", () => {
  /* The exact pair that failed: the option's value against the stored spelling. */
  test("Absent matches the stored spelling, which is capitalised", async () => {
    const filter = (await build({ status: "absent" })) as { status: RegExp };
    assert.ok(filter.status.test("Absent"), "the option value is lower case, the record is not");
    assert.ok(filter.status.flags.includes("i"));
  });

  test("Present still matches", async () => {
    const filter = (await build({ status: "Present" })) as { status: RegExp };
    assert.ok(filter.status.test("Present"));
  });

  test("it stays anchored, so it is a starts-with and not a contains", async () => {
    const filter = (await build({ status: "Present" })) as { status: RegExp };
    assert.ok(!filter.status.test("Not Present"));
  });

  /* ledger #16: a value is matched literally, never as a pattern. */
  test("a regular expression typed into a box is escaped", async () => {
    const filter = (await build({ status: "A.sent" })) as { status: RegExp };
    assert.ok(!filter.status.test("Absent"), "the dot must not match any character");
  });
});

describe("the search box", () => {
  test("q reaches the query at all", async () => {
    const filter = (await build({ q: "14.194" })) as { $or?: unknown[] };
    assert.ok(Array.isArray(filter.$or) && filter.$or.length > 0, "q was parsed and then ignored");
  });

  test("it looks at the columns the table shows", async () => {
    const filter = (await build({ q: "x" })) as { $or: Record<string, unknown>[] };
    const fields = filter.$or.flatMap((clause) => Object.keys(clause));
    for (const field of ["ipAddress", "status", "totalWorkingHours", "officeIn"]) {
      assert.ok(fields.includes(field), `${field} is on screen but not searched`);
    }
  });

  /* `date` is a BSON date; a regex cannot match one, so searching it would be theatre. */
  test("it does not pretend to search the date", async () => {
    const filter = (await build({ q: "x" })) as { $or: Record<string, unknown>[] };
    assert.ok(!filter.$or.some((clause) => "date" in clause));
  });

  test("no q means no $or, so an empty box is not a filter", async () => {
    const filter = (await build({})) as { $or?: unknown };
    assert.equal(filter.$or, undefined);
  });
});

describe("column sorting", () => {
  test("the Date header produces a real order", () => {
    assert.deepEqual(parseSort("date.desc", ATTENDANCE_SORT_FIELDS), { field: "date", direction: -1 });
    assert.deepEqual(parseSort("date.asc", ATTENDANCE_SORT_FIELDS), { field: "date", direction: 1 });
  });

  /*
   * The allow-list is what keeps a caller's string out of `.sort()`. Anything
   * not in it returns null, and the route falls back to newest first.
   */
  test("a column that is not in the allow-list cannot reach the query", () => {
    for (const sort of ["password.asc", "user.email.desc", "$where.asc", "month.asc"]) {
      assert.equal(parseSort(sort, ATTENDANCE_SORT_FIELDS), null, `${sort} must not be sortable`);
    }
  });

  /*
   * Only fields of the attendance document. `userCode` and `email` live on the
   * populated user, which MongoDB cannot order by without an aggregation —
   * their headers no longer offer a control that cannot work.
   */
  test("every allowed column is a field of the record", () => {
    assert.deepEqual(Object.keys(ATTENDANCE_SORT_FIELDS).sort(), [
      "date",
      "ipAddress",
      "officeIn",
      "officeOut",
      "status",
      "totalWorkingHours",
    ]);
    assert.ok(!("email" in ATTENDANCE_SORT_FIELDS));
    assert.ok(!("userCode" in ATTENDANCE_SORT_FIELDS));
  });
});

describe("the filters that already worked are untouched", () => {
  test("the date range still bounds createdAt", async () => {
    const filter = (await build({ from: "2026-11-01", to: "2026-11-02" })) as { createdAt: { $gte: Date; $lt: Date } };
    assert.ok(filter.createdAt.$gte instanceof Date);
    assert.ok(filter.createdAt.$lt instanceof Date);
  });

  test("nothing set is an empty filter, so the list is the whole list", async () => {
    assert.deepEqual(await build({}), {});
  });
});
