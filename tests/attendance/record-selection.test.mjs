/*
 * Dashboard punch: the row written must be the row shown.
 *
 * Three places pick "today's record" out of the list the API returns, and they
 * have to pick the SAME one:
 *
 *   punch-card.tsx    what the employee sees      records.at(-1)
 *   usePunch.onMutate what the optimistic patch freezes
 *   usePunch.mutationFn what is actually written
 *
 * The third took `[0]` — the FIRST row — while the other two took the last.
 * With a single row per day the three agree and nothing is visibly wrong; with
 * two, the timer paused on the row the employee was looking at and the punch
 * landed on a different one, then snapped back on the refetch.
 *
 * Two same-day rows are not hypothetical. `GET /api/attendance/todayattendance/{userId}`
 * is `Attendance.find(...)` with no `.sort()`, the legacy create had no
 * duplicate check at all, and the current upsert's own comment concedes it
 * leaves the last of a race open. Running against an existing database is
 * exactly where this bites.
 *
 * These assertions read the source, in the same way
 * punch-availability.test.mjs checks that the server uses the shared refusal
 * strings: the three selections cannot be driven from here without React and a
 * query client, but they can be held to agreeing.
 *
 * Run: node --import ./tests/auth/lib/alias-hook.mjs --test tests/attendance/record-selection.test.mjs
 */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

/** The shape today's endpoint returns when a legacy day carries more than one row. */
const SAME_DAY_ROWS = [
  { _id: "aaaaaaaaaaaaaaaaaaaaaaa1", officeIn: "2026-10-26T09:00:00.000Z" },
  { _id: "aaaaaaaaaaaaaaaaaaaaaaa2", officeIn: "2026-10-26T09:05:00.000Z" },
  { _id: "aaaaaaaaaaaaaaaaaaaaaaa3", officeIn: "2026-10-26T09:11:00.000Z" },
];

test("the fixture actually distinguishes the two selections", () => {
  // if first and last were the same row this whole file would prove nothing
  assert.notEqual(SAME_DAY_ROWS[0]._id, SAME_DAY_ROWS.at(-1)._id);
});

test("the card displays the LAST of several same-day records", async () => {
  const card = await read("../../src/features/dashboard/components/punch-card.tsx");
  assert.match(
    card,
    /const record = records\.at\(-1\)/,
    "punch-card.tsx no longer selects records.at(-1); the other two selections are pinned to it"
  );
  assert.equal(SAME_DAY_ROWS.at(-1)._id, "aaaaaaaaaaaaaaaaaaaaaaa3");
});

test("the optimistic patch targets that same record", async () => {
  const queries = await read("../../src/queries/dashboard.ts");
  const onMutate = queries.slice(queries.indexOf("onMutate:"), queries.indexOf("onError:"));

  assert.match(onMutate, /cached\?\.at\(-1\)/, "usePunch.onMutate must patch the record the card shows");
  assert.ok(
    !/const \[record\]\s*=/.test(onMutate),
    "usePunch.onMutate must not take the first row"
  );
});

test("the write targets that same record — the regression", async () => {
  const queries = await read("../../src/queries/dashboard.ts");
  const mutationFn = queries.slice(queries.indexOf("mutationFn:"), queries.indexOf("onMutate:"));

  assert.ok(
    !/const \[record\]\s*=\s*await list/.test(mutationFn),
    "usePunch.mutationFn takes the FIRST same-day row again — it must take the one the card shows"
  );
  assert.ok(
    mutationFn.includes('const cachedRow = queryClient.getQueryData<AttendanceRecord[]>(["attendance", "today", userId])?.at(-1);'),
    "the cached row must be the card's own, and the last one"
  );
  assert.ok(
    mutationFn.includes("const shown = isToday ? cachedRow : undefined;"),
    "yesterday's cached row must never be written to"
  );

  /* the one line that reads today's list, checked whole rather than by a
     regex that has to span its nested parentheses */
  const selection = mutationFn
    .split("\n")
    .map((line) => line.trim())
    .find((line) => line.includes("await list<AttendanceRecord>"));

  assert.ok(selection, "usePunch.mutationFn no longer reads today's list at all");
  assert.ok(
    selection.startsWith("const record = shown ?? (await list<AttendanceRecord>"),
    `expected a single-record selection, got: ${selection}`
  );
  assert.ok(
    selection.endsWith(".at(-1);"),
    `usePunch.mutationFn must select today's record with .at(-1), got: ${selection}`
  );
});

test("a missing record is still an error, not a silent no-op", async () => {
  const queries = await read("../../src/queries/dashboard.ts");
  assert.match(
    queries,
    /if \(!record\) throw new Error\("No attendance record for today"\)/,
    "the missing-record guard must survive the selection change"
  );
});

test("all three selections agree, so the row written is the row shown", async () => {
  const [card, queries] = await Promise.all([
    read("../../src/features/dashboard/components/punch-card.tsx"),
    read("../../src/queries/dashboard.ts"),
  ]);

  const selections = [
    ["punch-card.tsx display", /records\.at\(-1\)/.test(card)],
    ["usePunch.onMutate", /cached\?\.at\(-1\)/.test(queries)],
    ["usePunch.mutationFn", /\)\)\.at\(-1\)/.test(queries)],
  ];

  for (const [where, agrees] of selections) {
    assert.ok(agrees, `${where} does not select the last same-day record`);
  }

  // and the consequence, spelled out on the fixture the three now share
  const chosen = SAME_DAY_ROWS.at(-1)._id;
  assert.equal(chosen, "aaaaaaaaaaaaaaaaaaaaaaa3");
  assert.notEqual(chosen, SAME_DAY_ROWS[0]._id, "the old behaviour would have written to this other row");
});

test("the punch register was already immune — it passes the row's own id", async () => {
  const register = await read("../../src/features/attendance/punch-register.tsx");
  assert.match(
    register,
    /update\.mutate\(\{ _id: record\._id,/,
    "the register must keep writing to the record it rendered, not to a re-read list"
  );
});
