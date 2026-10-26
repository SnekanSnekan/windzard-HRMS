/**
 * Office In / working-time timer, end to end.
 *
 *   node tests/attendance/verify-timer.mjs --base-url http://127.0.0.1:3100 \
 *     --server-db "mongodb://127.0.0.1:27017/windzard_auth_baseline"
 *
 * Needs the server running against a LOCAL disposable database. Creates its own
 * QA user so the seeded fixtures' attendance is untouched, and removes the user
 * and its attendance rows at the end.
 *
 * The timer itself is a pure function of the PERSISTED officeIn plus the
 * current clock (src/queries/dashboard.ts workedMs), so the checks below drive
 * that same function against real API responses rather than rendering React:
 * what matters is that the stored timestamp produces a monotonically increasing
 * duration, keeps doing so across fresh sessions, and freezes at Office Out.
 */

import { Client } from "../auth/lib/http.mjs";
import { assertSafeForTiers } from "../auth/lib/preflight.mjs";
import { FIXTURE_ACCOUNTS } from "../auth/cases.mjs";

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : fallback;
}

const baseUrl = arg("base-url", "http://127.0.0.1:3100");
const serverDb = arg("server-db", process.env.BASELINE_SERVER_MONGO_URL);
assertSafeForTiers({ tiers: ["write", "lifecycle"], ...(serverDb ? { mongoUrl: serverDb } : {}) });

const results = [];
let ip = 0;
const freshIp = () => `198.51.100.${(ip++ % 200) + 20}`;
const stamp = Date.now();
const pwd = "Verify@12345";

function check(id, title, passed, detail = "") {
  results.push({ id, title, passed, detail });
  console.log(`${passed ? "PASS" : "FAIL"}  ${id.padEnd(5)} ${title}${detail ? `\n           ${detail}` : ""}`);
}

/*
 * The PRODUCTION functions, imported — not reimplemented.
 *
 * This file used to carry its own copy of workedMs that deducted lunch only.
 * It therefore agreed with itself no matter what the app did, and could not
 * have caught break time being counted as working time. The copy is gone.
 *
 * src/features/attendance/worked-time.ts is deliberately pure (no React, no
 * React Query), so plain Node can import it with nothing but type stripping —
 * which is why the documented run command below needs no loader.
 *
 * The EXPECTED values below stay hand-written and independent: importing the
 * implementation removes the duplicate, it must not turn the assertions into
 * "whatever the code returns".
 */
const { workedMs, formatDuration } = await import("../../src/features/attendance/worked-time.ts");

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function signedIn(email, password) {
  const c = new Client(baseUrl, { ip: freshIp() });
  const r = await c.login(email, password);
  if (r.status !== 200) throw new Error(`login ${email} -> ${r.status}`);
  return c;
}

const admin = await signedIn(FIXTURE_ACCOUNTS.admin.email, FIXTURE_ACCOUNTS.admin.password);

/* A throwaway employee, so no seeded user's attendance is disturbed. */
const qaEmail = `timer${stamp}@windzard.test`;
const qaUser = await (async () => {
  const created = await admin.post("/api/users/register", { email: qaEmail, password: pwd, firstName: "Timer", lastName: "QA" });
  if (created.status !== 200) throw new Error(`createUser -> ${created.status} ${JSON.stringify(created.json)}`);
  const list = await admin.get(`/api/users/allusers?q=${encodeURIComponent(qaEmail)}`);
  const found = (list.json?.data ?? []).find((u) => u.email === qaEmail);
  if (!found) throw new Error("QA user created but not listed");
  return found;
})();

const employee = await signedIn(qaEmail, pwd);
const today = () => `/api/attendance/todayattendance/${qaUser._id}`;
const readToday = async (client) => ((await client.get(today())).json?.data ?? []);

/* ---------------- T1: no record before Office In ---------------- */

{
  const rows = await readToday(employee);
  check("T1", "a fresh day has no attendance record (timer shows nothing)",
    rows.length === 0, `${rows.length} row(s)`);
}

/* ---------------- T2: Office In persists an ISO start time ---------------- */

let officeInAt;
{
  const sent = new Date().toISOString();
  const r = await employee.post("/api/attendance", { user: qaUser._id, date: sent, officeIn: sent, status: "Present" });
  const rows = await readToday(employee);
  const row = rows.at(-1);
  officeInAt = row?.officeIn;
  const parses = Boolean(officeInAt) && !Number.isNaN(new Date(officeInAt).getTime());
  check("T2", "Office In creates one record with a parseable ISO officeIn",
    r.status === 200 && rows.length === 1 && parses && row.buttonDisabledOfficeIn === true && !row.buttonDisabledOfficeOut,
    `status ${r.status}, rows ${rows.length}, officeIn ${JSON.stringify(officeInAt)}`);
}

/* ---------------- T3: timer starts immediately and increases ---------------- */

{
  const rows = await readToday(employee);
  const record = rows.at(-1);
  const samples = [];
  for (let i = 0; i < 3; i += 1) {
    samples.push(workedMs(record, new Date()));
    if (i < 2) await sleep(1100);
  }
  const increasing = samples[0] < samples[1] && samples[1] < samples[2];
  // each step is about a second, and the first sample is already past zero
  const startedAtZeroish = samples[0] >= 0 && samples[0] < 15_000;
  const perTick = samples[2] - samples[1];
  check("T3", "timer starts at once and increases second by second",
    increasing && startedAtZeroish && perTick >= 900 && perTick <= 1400,
    `${samples.map(formatDuration).join(" -> ")} (step ${perTick}ms)`);
}

/* ---------------- T4: duplicate Office In is refused ---------------- */

{
  const sent = new Date().toISOString();
  const again = await employee.post("/api/attendance", { user: qaUser._id, date: sent, officeIn: sent, status: "Present" });
  const rows = await readToday(employee);
  const unchanged = rows.length === 1 && rows[0].officeIn === officeInAt;
  check("T4", "a second Office In is refused and does not move the start time",
    again.status === 409 && again.json?.message === "You have already punched Office In for today" && unchanged,
    `status ${again.status}, rows ${rows.length}, officeIn unchanged ${rows[0]?.officeIn === officeInAt}`);
}

{
  // two simultaneous clicks: the atomic upsert must still leave exactly one row
  const sent = new Date().toISOString();
  const body = { user: qaUser._id, date: sent, officeIn: sent, status: "Present" };
  const [a, b] = await Promise.all([employee.post("/api/attendance", body), employee.post("/api/attendance", body)]);
  const rows = await readToday(employee);
  check("T5", "two concurrent Office In requests still leave exactly one record",
    rows.length === 1 && [a.status, b.status].every((s) => s === 409),
    `statuses ${a.status}/${b.status}, rows ${rows.length}`);
}

/* ---------------- T6: continuity across a new session (refresh / re-login) ---------------- */

{
  const before = workedMs((await readToday(employee)).at(-1), new Date());
  await sleep(1200);
  // a brand-new login, i.e. a fresh browser with no component state at all
  const reloaded = await signedIn(qaEmail, pwd);
  const record = (await readToday(reloaded)).at(-1);
  const after = workedMs(record, new Date());
  check("T6", "elapsed time survives a fresh session — it is read from the record, not held in state",
    record?.officeIn === officeInAt && after > before && after - before >= 900,
    `${formatDuration(before)} -> ${formatDuration(after)} after re-login`);
}

/* ---------------- T7: timezone independence ---------------- */

{
  const record = (await readToday(employee)).at(-1);
  // same instant, three host zones: the elapsed figure must not move
  const instant = new Date();
  const base = workedMs(record, instant);
  const zones = ["UTC", "Asia/Kolkata", "America/New_York"];
  const values = zones.map((zone) => {
    process.env.TZ = zone;
    return workedMs({ ...record }, new Date(instant.getTime()));
  });
  process.env.TZ = "Asia/Kolkata";
  check("T7", "elapsed time is identical regardless of host timezone (ISO instants)",
    values.every((value) => value === base),
    `${zones.join("/")} -> ${values.map(formatDuration).join(", ")}`);
}

/* ---------------- T8: lunch is excluded ---------------- */

{
  /*
   * A synthetic span, not the live QA record: the real one is only seconds old,
   * so any realistic lunch would clamp the result to zero through
   * `Math.max(0, ms)` and prove nothing. The rule under test is arithmetic, so
   * it is driven with a known 8-hour day and a 30-minute lunch.
   */
  const now = new Date();
  const span = {
    _id: "synthetic",
    createdAt: "",
    officeIn: new Date(now.getTime() - 8 * 3_600_000).toISOString(),
  };
  const withoutLunch = workedMs(span, now);
  const closedLunch = workedMs(
    { ...span, lunchIn: new Date(now.getTime() - 4 * 3_600_000).toISOString(), lunchOut: new Date(now.getTime() - 3.5 * 3_600_000).toISOString() },
    now
  );
  // an open lunch counts up to now, so it should deduct the full 4 hours
  const openLunch = workedMs({ ...span, lunchIn: new Date(now.getTime() - 4 * 3_600_000).toISOString() }, now);

  check("T8", "lunch is excluded: a closed 30-min lunch deducts 30 min, an open one deducts to now",
    withoutLunch === 8 * 3_600_000 &&
      closedLunch === 7.5 * 3_600_000 &&
      openLunch === 4 * 3_600_000,
    `no lunch ${formatDuration(withoutLunch)}, 30m lunch ${formatDuration(closedLunch)}, open lunch ${formatDuration(openLunch)}`);
}

/* ---------------- T9: Office Out stops the timer and stores the duration ---------------- */

{
  const record = (await readToday(employee)).at(-1);
  const out = new Date();
  const expected = formatDuration(workedMs({ ...record, officeOut: out.toISOString() }, out));

  const r = await employee.put("/api/attendance", {
    _id: record._id,
    officeOut: out.toISOString(),
    totalWorkingHours: expected,
    buttonDisabledOfficeOut: true,
    dayStatus: "Completed",
  });

  const closed = (await readToday(employee)).at(-1);
  const frozenA = workedMs(closed, new Date());
  await sleep(1200);
  const frozenB = workedMs(closed, new Date());

  check("T9", "Office Out stops the timer (value frozen) and saves the worked duration",
    r.status === 200 &&
      Boolean(closed?.officeOut) &&
      closed.buttonDisabledOfficeOut === true &&
      frozenA === frozenB &&
      typeof closed.totalWorkingHours === "string" &&
      /^\d{2}:\d{2}:\d{2}$/.test(closed.totalWorkingHours),
    `put ${r.status}, stored ${JSON.stringify(closed?.totalWorkingHours)}, frozen ${formatDuration(frozenA)} == ${formatDuration(frozenB)}`);
}

{
  // the stored total must match officeOut - officeIn, not drift from it
  const closed = (await readToday(employee)).at(-1);
  const computed = formatDuration(workedMs(closed, new Date(closed.officeOut)));
  check("T10", "the stored total equals officeOut − officeIn (accurate, not drifted)",
    closed.totalWorkingHours === computed,
    `stored ${JSON.stringify(closed.totalWorkingHours)} vs recomputed ${computed}`);
}

/* ---------------- T11: the register renders the timer at all ---------------- */

{
  const { readFileSync } = await import("node:fs");
  const source = readFileSync("src/features/attendance/punch-register.tsx", "utf8");
  const hasComponent = /function WorkedTime/.test(source);
  const usesPersisted = /workedMs\(span, now\)/.test(source);
  const singleInterval = (source.match(/setInterval/g) ?? []).length === 1;
  check("T11", "the punch register renders a worked-time display from the persisted stamp, with one interval",
    hasComponent && usesPersisted && singleInterval,
    `component ${hasComponent}, persisted ${usesPersisted}, intervals ${(source.match(/setInterval/g) ?? []).length}`);
}

/* ---------------- cleanup ---------------- */

{
  const mongoose = (await import("mongoose")).default;
  await mongoose.connect(serverDb);
  const uid = new mongoose.Types.ObjectId(String(qaUser._id));
  const att = await mongoose.connection.db.collection("attendances").deleteMany({ user: uid });
  const usr = await mongoose.connection.db.collection("users").deleteOne({ _id: uid });
  await mongoose.disconnect();
  console.log(`\ncleanup: removed ${att.deletedCount} attendance row(s) and ${usr.deletedCount} QA user`);
}

/* ------------------------------------------------------------------ *
 * T12-T17: pause / resume, against fixed stamps.
 *
 * Pure arithmetic on hand-written timestamps, so every expected value below
 * is independent of the implementation — a regression in workedMs fails these
 * even though the function under test is now imported rather than copied.
 *
 * Day used throughout: Office In 09:00, Lunch 10:00-10:30,
 * Break 11:00-11:15, Office Out 12:00. Net = 3h - 30m - 15m = 02:15:00.
 * ------------------------------------------------------------------ */
{
  const h = (hhmm) => `2026-10-26T${hhmm}:00.000Z`;
  const clock = (hhmm) => new Date(h(hhmm));
  const day = {
    officeIn: h("09:00"),
    lunchIn: h("10:00"),
    lunchOut: h("10:30"),
    breakIn: h("11:00"),
    breakOut: h("11:15"),
  };
  const shown = (record, atTime) => formatDuration(workedMs(record, clock(atTime)));

  check("T12", "Lunch In pauses the timer and it stays put for the whole break",
    shown({ officeIn: day.officeIn, lunchIn: day.lunchIn }, "10:00") === "01:00:00" &&
      shown({ officeIn: day.officeIn, lunchIn: day.lunchIn }, "10:20") === "01:00:00",
    `at 10:00 ${shown({ officeIn: day.officeIn, lunchIn: day.lunchIn }, "10:00")}, ` +
      `at 10:20 ${shown({ officeIn: day.officeIn, lunchIn: day.lunchIn }, "10:20")} (expected 01:00:00 both)`);

  check("T13", "Lunch Out resumes from the paused value — it does not reset or jump",
    shown({ officeIn: day.officeIn, lunchIn: day.lunchIn, lunchOut: day.lunchOut }, "10:30") === "01:00:00" &&
      shown({ officeIn: day.officeIn, lunchIn: day.lunchIn, lunchOut: day.lunchOut }, "10:40") === "01:10:00",
    `at 10:30 ${shown({ officeIn: day.officeIn, lunchIn: day.lunchIn, lunchOut: day.lunchOut }, "10:30")} (01:00:00), ` +
      `at 10:40 ${shown({ officeIn: day.officeIn, lunchIn: day.lunchIn, lunchOut: day.lunchOut }, "10:40")} (01:10:00)`);

  const toBreak = { officeIn: day.officeIn, lunchIn: day.lunchIn, lunchOut: day.lunchOut, breakIn: day.breakIn };
  check("T14", "Break In pauses the timer — break is NOT counted as working time",
    shown(toBreak, "11:00") === "01:30:00" && shown(toBreak, "11:10") === "01:30:00",
    `at 11:00 ${shown(toBreak, "11:00")}, at 11:10 ${shown(toBreak, "11:10")} (expected 01:30:00 both)`);

  const resumed = { ...toBreak, breakOut: day.breakOut };
  check("T15", "Break Out resumes from the paused value",
    shown(resumed, "11:15") === "01:30:00" && shown(resumed, "11:45") === "02:00:00",
    `at 11:15 ${shown(resumed, "11:15")} (01:30:00), at 11:45 ${shown(resumed, "11:45")} (02:00:00)`);

  const closed = { ...resumed, officeOut: h("12:00") };
  check("T16", "full day Office In -> Lunch -> Break -> Office Out nets 02:15:00 and then freezes",
    formatDuration(workedMs(closed, clock("12:00"))) === "02:15:00" &&
      formatDuration(workedMs(closed, clock("18:00"))) === "02:15:00",
    `at close ${formatDuration(workedMs(closed, clock("12:00")))}, ` +
      `six hours later ${formatDuration(workedMs(closed, clock("18:00")))} (expected 02:15:00 both)`);

  /*
   * An admin correction can leave lunchOut BEFORE lunchIn. Such an interval is
   * meaningless and must contribute zero — it must not subtract, and it must
   * not add time back by subtracting a negative.
   */
  const inverted = { officeIn: day.officeIn, officeOut: h("12:00"), lunchIn: h("10:30"), lunchOut: h("10:00") };
  check("T17", "an inverted pause (admin correction) contributes zero, neither adding nor removing time",
    formatDuration(workedMs(inverted, clock("12:00"))) === "03:00:00",
    `${formatDuration(workedMs(inverted, clock("12:00")))} (expected 03:00:00 — the full span, pause ignored)`);
}

const failed = results.filter((r) => !r.passed);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
if (failed.length) {
  console.log("\nFAILED:");
  for (const f of failed) console.log(`  ${f.id} ${f.title}\n    ${f.detail}`);
  process.exit(1);
}
console.log("attendance timer verification passed");
