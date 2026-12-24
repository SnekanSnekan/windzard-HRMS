/*
 * The dashboard period filter outlives leaving the page.
 *
 *   node --import ./tests/auth/lib/alias-hook.mjs --test tests/dashboard/timeframe-pref.test.ts
 *
 * Offline: the store and a stand-in for the browser's localStorage. No server,
 * no network.
 *
 * The period filter replaced the on/off Timeframe switch. The choice must be
 * WRITTEN where a later page load can find it and READ BACK when the page is
 * built again, and a value saved by the old switch must still mean the same
 * thing (on → this month, off → all time).
 */

import { test, describe, before, beforeEach } from "node:test";
import assert from "node:assert/strict";

const KEY = "wz-dashboard-prefs";
const saved = new Map<string, string>();

/*
 * zustand's default persist storage reaches for `window.localStorage` and
 * quietly disables itself when there is no `window` — which would leave every
 * assertion below passing against an inert store. Hence both shims, installed
 * before the store module is imported, since persist binds its storage when
 * the store is created.
 */
(globalThis as unknown as Record<string, unknown>).window = globalThis;
(globalThis as unknown as Record<string, unknown>).localStorage = {
  getItem: (key: string) => saved.get(key) ?? null,
  setItem: (key: string, value: string) => void saved.set(key, value),
  removeItem: (key: string) => void saved.delete(key),
};

let useDashboardPrefs: typeof import("@/features/dashboard/prefs-store").useDashboardPrefs;

before(async () => {
  ({ useDashboardPrefs } = await import("@/features/dashboard/prefs-store"));
});

/** what a later page load would find in storage */
const onDisk = () => {
  const raw = saved.get(KEY);
  return raw ? (JSON.parse(raw).state as { period: string }) : null;
};

/** put a value in storage WITHOUT going through the store, as a past visit did */
const seed = (state: object, version: number) => saved.set(KEY, JSON.stringify({ state, version }));

describe("the period filter", () => {
  beforeEach(() => {
    useDashboardPrefs.setState({ period: "this-month" });
  });

  test("persist really is wired up, so the rest of this file means something", () => {
    assert.ok(useDashboardPrefs.persist, "no persist API: the store would be forgetting by design");
  });

  test("starts on this month, as the old switch did", () => {
    assert.equal(useDashboardPrefs.getState().period, "this-month");
  });

  test("choosing a period writes the choice out of the page", () => {
    useDashboardPrefs.getState().setPeriod("last-6-months");
    assert.deepEqual(onDisk(), { period: "last-6-months" }, "a later page load has to be able to find it");
    useDashboardPrefs.getState().setPeriod("month:2026-03");
    assert.deepEqual(onDisk(), { period: "month:2026-03" });
  });

  test("a page built again reads the stored choice back", async () => {
    seed({ period: "all" }, 1);
    await useDashboardPrefs.persist.rehydrate();
    assert.equal(useDashboardPrefs.getState().period, "all");
  });

  test("the old switch's saved value is migrated: off → all time", async () => {
    seed({ timeframeOn: false }, 0);
    await useDashboardPrefs.persist.rehydrate();
    assert.equal(useDashboardPrefs.getState().period, "all");
  });

  test("and on → this month", async () => {
    useDashboardPrefs.setState({ period: "all" });
    seed({ timeframeOn: true }, 0);
    await useDashboardPrefs.persist.rehydrate();
    assert.equal(useDashboardPrefs.getState().period, "this-month");
  });
});

describe("periodRanges", () => {
  let periodRanges: typeof import("@/features/dashboard/lib/metrics").periodRanges;
  before(async () => {
    ({ periodRanges } = await import("@/features/dashboard/lib/metrics"));
  });
  const now = new Date(2026, 11, 23); // 23 Dec 2026
  const ymd = (d?: Date) => (d ? `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}` : null);

  test("all time has no window and no comparison", () => {
    assert.deepEqual(periodRanges("all", now), { range: null, previous: null });
  });

  test("last 3 months is this month and the two before, compared with the 3 before that", () => {
    const { range, previous } = periodRanges("last-3-months", now);
    assert.equal(ymd(range?.start), "2026-10-1");
    assert.equal(ymd(range?.end), "2027-1-1");
    assert.equal(ymd(previous?.start), "2026-7-1");
    assert.equal(ymd(previous?.end), "2026-10-1");
  });

  test("a picked month is that calendar month, compared with the month before", () => {
    const { range, previous } = periodRanges("month:2026-03", now);
    assert.equal(ymd(range?.start), "2026-3-1");
    assert.equal(ymd(range?.end), "2026-4-1");
    assert.equal(ymd(previous?.start), "2026-2-1");
  });

  test("this year runs January to January", () => {
    const { range } = periodRanges("this-year", now);
    assert.equal(ymd(range?.start), "2026-1-1");
    assert.equal(ymd(range?.end), "2027-1-1");
  });
});
