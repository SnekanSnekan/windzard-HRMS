/*
 * The dashboard timeframe switch outlives leaving the page.
 *
 *   node --import ./tests/auth/lib/alias-hook.mjs --test tests/dashboard/timeframe-pref.test.ts
 *
 * Offline: the store and a stand-in for the browser's localStorage. No server,
 * no network.
 *
 * The bug this covers: `timeframeOn` was `useState(true)` in DashboardPage.
 * The dashboard unmounts on every navigation, so turning the timeframe off,
 * opening another page and coming back showed it on again with the month pill
 * beside it. The setting had not been ignored — it no longer existed.
 *
 * Two separate things have to hold, and only one of them is "the store has a
 * setter": the choice must be WRITTEN where a later page load can find it, and
 * it must be READ BACK when the page is built again. Both are asserted here,
 * because a store that writes and never rehydrates behaves identically within
 * one page load and still loses the setting.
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
  return raw ? (JSON.parse(raw).state as { timeframeOn: boolean }) : null;
};

/** put a value in storage WITHOUT going through the store, as a past visit did */
const seed = (timeframeOn: boolean) => saved.set(KEY, JSON.stringify({ state: { timeframeOn }, version: 0 }));

describe("the timeframe switch", () => {
  beforeEach(() => {
    useDashboardPrefs.setState({ timeframeOn: true });
  });

  test("persist really is wired up, so the rest of this file means something", () => {
    assert.ok(useDashboardPrefs.persist, "no persist API: the store would be forgetting by design");
  });

  test("starts on, so an untouched dashboard is unchanged", () => {
    assert.equal(useDashboardPrefs.getState().timeframeOn, true);
  });

  test("turning it off writes the choice out of the page", () => {
    useDashboardPrefs.getState().setTimeframeOn(false);
    assert.equal(useDashboardPrefs.getState().timeframeOn, false);
    assert.deepEqual(onDisk(), { timeframeOn: false }, "a later page load has to be able to find it");
  });

  test("turning it back on is written too, not left stale", () => {
    useDashboardPrefs.getState().setTimeframeOn(false);
    useDashboardPrefs.getState().setTimeframeOn(true);
    assert.deepEqual(onDisk(), { timeframeOn: true });
  });

  /*
   * What coming back to the dashboard actually does. The store is at its
   * default — a freshly built page — and the only thing that can move it is a
   * real read of what the last visit left behind.
   */
  test("a page built again reads the stored choice back", async () => {
    seed(false);
    await useDashboardPrefs.persist.rehydrate();
    assert.equal(useDashboardPrefs.getState().timeframeOn, false, "off has to still be off");
  });

  /*
   * The sensitivity check: the same read in the other direction. Without it
   * the test above would also pass if rehydrate did nothing and the default
   * simply happened to be wrong.
   */
  test("and reads `on` back just as faithfully", async () => {
    useDashboardPrefs.setState({ timeframeOn: false });
    seed(true);
    await useDashboardPrefs.persist.rehydrate();
    assert.equal(useDashboardPrefs.getState().timeframeOn, true);
  });
});
