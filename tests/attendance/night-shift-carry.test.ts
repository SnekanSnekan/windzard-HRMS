/**
 * A night shift crosses midnight: its open session must still be "today's".
 *
 *   node --import ./tests/api/lib/route-hook.mjs --test tests/attendance/night-shift-carry.test.ts
 *
 * Offline: the carry-over rule only, with the earlier rows handed in. No
 * database. The route hook, as in list-filters.test.ts: the service imports
 * `@/server/auth/session`, which plain Node cannot resolve.
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";

import {
  AUTO_CLOSED,
  OPEN_SESSION_HOURS,
  carryOverWindow,
  isOpenSession,
  todayWindow,
  withCarriedSessions,
} from "@/server/services/attendance";

const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();

describe("which session is still open", () => {
  test("Office In and no Office Out is open", () => {
    assert.equal(isOpenSession({ officeIn: hoursAgo(5) }), true);
  });
  test("closed, auto-closed or never opened is not", () => {
    assert.equal(isOpenSession({ officeIn: hoursAgo(9), officeOut: hoursAgo(1) }), false);
    assert.equal(isOpenSession({ officeIn: hoursAgo(9), status: AUTO_CLOSED }), false);
    assert.equal(isOpenSession({}), false);
  });
});

describe("the look-back window", () => {
  test("reaches back OPEN_SESSION_HOURS, and never into today", () => {
    const now = new Date();
    const window = carryOverWindow(now);
    if (window) {
      assert.equal(now.getTime() - window.$gte.getTime(), OPEN_SESSION_HOURS * 3_600_000);
      assert.ok(window.$lt <= now);
      assert.ok(window.$gte < window.$lt);
    }
  });
  test("is empty late in the day, once now - OPEN_SESSION_HOURS is already today", () => {
    const midnight = todayWindow().$gte;
    const late = new Date(midnight.getTime() + (OPEN_SESSION_HOURS + 1) * 3_600_000);
    assert.equal(carryOverWindow(late), null);
    const early = new Date(midnight.getTime() + 2 * 3_600_000);
    assert.deepEqual(carryOverWindow(early), { $gte: new Date(early.getTime() - OPEN_SESSION_HOURS * 3_600_000), $lt: midnight });
  });
});

describe("today's rows plus the night shift still open", () => {
  const me = { _id: "u1" };
  const other = { _id: "u2" };

  test("a user with no row today gets their open session from last night", async () => {
    const night = { _id: "n1", user: me, officeIn: hoursAgo(5) };
    const rows = await withCarriedSessions([], async () => [night]);
    // only when the look-back window exists (it does unless it is late in the day)
    if (carryOverWindow()) assert.deepEqual(rows, [night]);
    else assert.deepEqual(rows, []);
  });

  test("a closed or auto-closed session is not carried", async () => {
    const closed = { _id: "n1", user: me, officeIn: hoursAgo(9), officeOut: hoursAgo(1) };
    const auto = { _id: "n2", user: other, officeIn: hoursAgo(9), status: AUTO_CLOSED };
    assert.deepEqual(await withCarriedSessions([], async () => [closed, auto]), []);
  });

  test("a user who already has a row today keeps only today's", async () => {
    const today = { _id: "t1", user: me, officeIn: hoursAgo(1) };
    const night = { _id: "n1", user: me, officeIn: hoursAgo(10) };
    assert.deepEqual(await withCarriedSessions([today], async () => [night]), [today]);
  });

  test("each user keeps their latest open session; ids or populated users both match", async () => {
    const older = { _id: "a", user: "u1", officeIn: hoursAgo(12) };
    const newer = { _id: "b", user: me, officeIn: hoursAgo(6) };
    const rows = await withCarriedSessions([], async () => [older, newer]);
    if (carryOverWindow()) assert.deepEqual(rows, [newer]);
  });
});
