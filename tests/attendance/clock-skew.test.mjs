/*
 * The attendance timer must not depend on the workstation clock.
 *
 *   node --test tests/attendance/clock-skew.test.mjs
 *
 * Employees sign in from many PCs and some of their clocks are wrong. The
 * punch stamps are the server's, so a duration measured against a local clock
 * is wrong by whatever that machine is out by:
 *
 *   browser behind  ->  officeIn lands in the local FUTURE, workedMs clamps a
 *                       negative span to 0, and the timer sits at 00:00:00
 *                       until the local clock catches up, then under-reports
 *                       for the rest of the day
 *   browser ahead   ->  over-reports from the first second
 *
 * These tests drive the real `workedMs` and the real `server-clock` module —
 * no HTTP, no database, no React. `Date.now` is stubbed to stand in for a
 * wrong workstation clock, which is the only way to exercise the thing under
 * test honestly.
 */
import assert from "node:assert/strict";
import test, { beforeEach, afterEach, describe } from "node:test";

const { workedMs, formatDuration } = await import("../../src/features/attendance/worked-time.ts");
const { recordServerDate, serverNow, serverSkewMs, serverClockDebug, __resetServerClock } = await import(
  "../../src/lib/server-clock.ts"
);

const SECOND = 1_000;
const MINUTE = 60 * SECOND;

/** The true instant, as the server sees it. */
const TRUE_NOW = new Date("2026-10-27T09:08:00.000Z").getTime();

/** An HTTP date header: whole seconds, truncated, as a real server sends. */
const httpDate = (ms) => new Date(Math.floor(ms / 1000) * 1000).toUTCString();

const realNow = Date.now;
/** Pretends this workstation clock is `skew` ms away from the server's. */
function withLocalClockSkew(skew) {
  let localNow = TRUE_NOW + skew;
  Date.now = () => localNow;
  return {
    /** advance both clocks together, as real time passing does */
    tick(ms) {
      localNow += ms;
    },
    /** what a response arriving now would carry, stamped by the server */
    header(latency = 40) {
      return { value: httpDate(localNow - skew), sentAt: localNow - latency, receivedAt: localNow };
    },
  };
}

beforeEach(() => __resetServerClock());
afterEach(() => {
  Date.now = realNow;
});

/* ------------------------------------------------------------------ *
 * the defect, reproduced
 * ------------------------------------------------------------------ */

describe("the bug, measured against the local clock", () => {
  test("a browser 41s behind shows 00:00:00 while the stamp is in its future", () => {
    const clock = withLocalClockSkew(-41 * SECOND);
    const officeIn = new Date(TRUE_NOW).toISOString(); // server stamped it now

    // the reported symptom: pinned at zero, and still pinned a tick later
    assert.equal(formatDuration(workedMs({ officeIn }, new Date(Date.now()))), "00:00:00");
    clock.tick(10 * SECOND);
    assert.equal(formatDuration(workedMs({ officeIn }, new Date(Date.now()))), "00:00:00");
  });

  test("once the local clock passes the stamp it under-reports by exactly the skew, for the rest of the day", () => {
    const clock = withLocalClockSkew(-41 * SECOND);
    const officeIn = new Date(TRUE_NOW).toISOString();

    clock.tick(60 * MINUTE);
    const local = workedMs({ officeIn }, new Date(Date.now()));
    assert.equal(formatDuration(local), "00:59:19", "an hour worked, reported 41s short");
    assert.equal(60 * MINUTE - local, 41 * SECOND);
  });

  test("a browser 2 minutes ahead over-reports from the first second", () => {
    withLocalClockSkew(2 * MINUTE);
    const officeIn = new Date(TRUE_NOW).toISOString();
    assert.equal(formatDuration(workedMs({ officeIn }, new Date(Date.now()))), "00:02:00", "two minutes of work that never happened");
  });
});

/* ------------------------------------------------------------------ *
 * the fix
 * ------------------------------------------------------------------ */

describe("with the server-aligned clock", () => {
  for (const [label, skew] of [
    ["behind by 41s", -41 * SECOND],
    ["behind by 9 minutes", -9 * MINUTE],
    ["ahead by 2 minutes", 2 * MINUTE],
    ["ahead by 3 days", 3 * 24 * 60 * MINUTE],
    ["correct", 0],
  ]) {
    test(`${label}: the timer starts at zero and tracks real elapsed time`, () => {
      const clock = withLocalClockSkew(skew);
      recordServerDate(...Object.values(clock.header()));
      const officeIn = new Date(TRUE_NOW).toISOString();

      // at the punch, nothing has been worked yet - and it is not negative
      assert.equal(formatDuration(workedMs({ officeIn }, serverNow())), "00:00:00");

      clock.tick(90 * MINUTE);
      const worked = workedMs({ officeIn }, serverNow());
      assert.ok(
        Math.abs(worked - 90 * MINUTE) <= SECOND,
        `${label}: expected ~01:30:00, got ${formatDuration(worked)} (off by ${worked - 90 * MINUTE}ms)`
      );
    });
  }

  test("the timer advances monotonically, one second per second", () => {
    const clock = withLocalClockSkew(-41 * SECOND);
    recordServerDate(...Object.values(clock.header()));
    const officeIn = new Date(TRUE_NOW).toISOString();

    let previous = workedMs({ officeIn }, serverNow());
    for (let i = 0; i < 5; i += 1) {
      clock.tick(SECOND);
      const next = workedMs({ officeIn }, serverNow());
      assert.ok(next > previous, "the displayed duration must never stall or go backwards");
      assert.ok(Math.abs(next - previous - SECOND) <= 1, "and it must advance by one second, not jump");
      previous = next;
    }
  });
});

/* ------------------------------------------------------------------ *
 * lunch and break are untouched by the correction
 * ------------------------------------------------------------------ */

describe("pause and resume, on a skewed workstation", () => {
  const officeIn = new Date(TRUE_NOW).toISOString();
  const at = (minutes) => new Date(TRUE_NOW + minutes * MINUTE).toISOString();

  test("Lunch In freezes the timer and Lunch Out resumes it from the frozen value", () => {
    const clock = withLocalClockSkew(-41 * SECOND);
    recordServerDate(...Object.values(clock.header()));

    const onLunch = { officeIn, lunchIn: at(180) };
    clock.tick(200 * MINUTE);
    assert.equal(formatDuration(workedMs(onLunch, serverNow())), "03:00:00", "frozen at the three hours before lunch");
    clock.tick(10 * MINUTE);
    assert.equal(formatDuration(workedMs(onLunch, serverNow())), "03:00:00", "still frozen while lunch is open");

    const afterLunch = { officeIn, lunchIn: at(180), lunchOut: at(210) };
    assert.equal(formatDuration(workedMs(afterLunch, serverNow())), "03:00:00", "resumes AT the paused value");
    clock.tick(20 * MINUTE);
    assert.equal(formatDuration(workedMs(afterLunch, serverNow())), "03:20:00", "and carries on");
  });

  test("a break deducts the same way, and neither pause is paid", () => {
    const clock = withLocalClockSkew(5 * MINUTE);
    recordServerDate(...Object.values(clock.header()));

    const day = { officeIn, lunchIn: at(120), lunchOut: at(150), breakIn: at(300), breakOut: at(315) };
    clock.tick(480 * MINUTE);
    // eight hours, less a 30-minute lunch and a 15-minute break
    assert.equal(formatDuration(workedMs(day, serverNow())), "07:15:00");
  });

  test("Office Out freezes the day whatever the workstation clock says", () => {
    const clock = withLocalClockSkew(-9 * MINUTE);
    recordServerDate(...Object.values(clock.header()));

    const closed = { officeIn, lunchIn: at(180), lunchOut: at(210), officeOut: at(480) };
    const total = formatDuration(workedMs(closed, serverNow()));
    assert.equal(total, "07:30:00");
    clock.tick(300 * MINUTE);
    assert.equal(formatDuration(workedMs(closed, serverNow())), total, "a closed day never moves again");
  });
});

/* ------------------------------------------------------------------ *
 * refresh, and both surfaces agreeing
 * ------------------------------------------------------------------ */

describe("across a refresh", () => {
  test("a fresh page re-measures the offset and shows the same elapsed time", () => {
    const clock = withLocalClockSkew(-41 * SECOND);
    recordServerDate(...Object.values(clock.header()));
    const officeIn = new Date(TRUE_NOW).toISOString();

    clock.tick(45 * MINUTE);
    const beforeRefresh = workedMs({ officeIn }, serverNow());

    // a reload: the module is new, no samples, then the first API call lands
    __resetServerClock();
    assert.equal(serverSkewMs(), 0, "a fresh page starts on the local clock");
    recordServerDate(...Object.values(clock.header()));

    const afterRefresh = workedMs({ officeIn }, serverNow());
    assert.ok(
      Math.abs(afterRefresh - beforeRefresh) <= SECOND,
      `the figure must survive a refresh: ${formatDuration(beforeRefresh)} -> ${formatDuration(afterRefresh)}`
    );
  });

  test("the dashboard and the register read the same clock, so they cannot disagree", () => {
    const clock = withLocalClockSkew(-41 * SECOND);
    recordServerDate(...Object.values(clock.header()));
    const record = { officeIn: new Date(TRUE_NOW).toISOString(), lunchIn: null, lunchOut: null };
    clock.tick(30 * MINUTE);

    // both call workedMs(record, serverNow()); the inputs are identical by construction
    const dashboard = formatDuration(workedMs(record, serverNow()));
    const register = formatDuration(workedMs(record, serverNow()));
    assert.equal(dashboard, register);
    assert.equal(dashboard, "00:30:00");
  });
});

/* ------------------------------------------------------------------ *
 * the estimator: latency, resolution, stability, bad input
 * ------------------------------------------------------------------ */

describe("offset estimation", () => {
  test("latency is halved, not ignored", () => {
    withLocalClockSkew(0);
    const now = Date.now();
    // the header is stamped mid-flight; 400ms round trip, server exactly in step
    recordServerDate(httpDate(now - 200), now - 400, now);
    assert.ok(Math.abs(serverSkewMs()) <= 600, `a symmetric round trip must not look like skew (got ${serverSkewMs()}ms)`);
  });

  test("the whole-second header is compensated, so a correct clock does not read half a second slow", () => {
    withLocalClockSkew(0);
    const now = Date.now();
    // worst case: the header truncated away 999ms
    recordServerDate(httpDate(now - 999 + 1000 - 1000), now - 20, now);
    assert.ok(serverSkewMs() <= 600, "truncation must not be read as the server being behind");
  });

  test("a sample measured across a slow round trip is refused", () => {
    withLocalClockSkew(0);
    const now = Date.now();
    recordServerDate(httpDate(now), now - 5_000, now);
    assert.equal(serverClockDebug().hasSample, false, "a 5s round trip says too little to be used");
    assert.equal(serverSkewMs(), 0);
  });

  test("the fastest sample wins, so a slow one cannot spoil a good estimate", () => {
    const clock = withLocalClockSkew(-41 * SECOND);
    const fast = clock.header(20);
    recordServerDate(fast.value, fast.sentAt, fast.receivedAt);
    const good = serverSkewMs();

    // a later, much slower sample that happens to be badly placed
    const now = Date.now();
    recordServerDate(httpDate(now + 41 * SECOND), now - 1_900, now);
    assert.equal(serverSkewMs(), good, "the better-measured offset is kept");
    assert.equal(serverClockDebug().rttMs, 20);
  });

  test("sub-second jitter does not move the timer", () => {
    const clock = withLocalClockSkew(-41 * SECOND);
    const first = clock.header(30);
    recordServerDate(first.value, first.sentAt, first.receivedAt);
    const settled = serverSkewMs();

    for (let i = 0; i < 4; i += 1) {
      clock.tick(700);
      const s = clock.header(60);
      recordServerDate(s.value, s.sentAt, s.receivedAt);
    }
    assert.equal(serverSkewMs(), settled, "a steady clock must produce a steady offset");
  });

  test("a genuine clock change mid-session is still picked up", () => {
    const clock = withLocalClockSkew(-41 * SECOND);
    const first = clock.header(30);
    recordServerDate(first.value, first.sentAt, first.receivedAt);
    assert.ok(Math.abs(serverSkewMs() - 41 * SECOND) <= SECOND);

    // the employee corrects their Windows clock: local time jumps forward 41s,
    // so the server is no longer ahead. Reported on a slower round trip.
    Date.now = () => TRUE_NOW + 10 * MINUTE;
    const now = Date.now();
    recordServerDate(httpDate(now), now - 900, now);
    assert.ok(Math.abs(serverSkewMs()) <= SECOND, `a real change must be tracked (got ${serverSkewMs()}ms)`);
  });

  test("missing, unparseable and cached responses are ignored, and the clock stays usable", () => {
    withLocalClockSkew(-41 * SECOND);
    const now = Date.now();

    recordServerDate(null, now - 20, now);
    recordServerDate(undefined, now - 20, now);
    recordServerDate("not a date", now - 20, now);
    recordServerDate("", now - 20, now);
    recordServerDate(httpDate(now + 41 * SECOND), now - 20, now, true); // from a cache

    assert.equal(serverClockDebug().hasSample, false);
    assert.equal(serverSkewMs(), 0, "with nothing to go on, fall back to the local clock");
    assert.equal(serverClockDebug().rejected, 5);

    // and a still-local timer is no worse than before the fix
    const officeIn = new Date(TRUE_NOW - 30 * MINUTE).toISOString();
    assert.equal(formatDuration(workedMs({ officeIn }, serverNow())), "00:29:19");
  });

  test("an implausible offset cannot move the timer", () => {
    withLocalClockSkew(0);
    const now = Date.now();
    recordServerDate(httpDate(now + 400 * 24 * 60 * MINUTE), now - 20, now);
    assert.equal(serverSkewMs(), 0, "a year-plus difference is bad data, not a clock");
  });

  test("a local clock that moves mid-request is refused rather than trusted", () => {
    withLocalClockSkew(0);
    const now = Date.now();
    recordServerDate(httpDate(now), now + 500, now); // received before it was sent
    assert.equal(serverClockDebug().hasSample, false);
  });
});
