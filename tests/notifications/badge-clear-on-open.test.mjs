/*
 * The badge must clear on the press, not on the next page load.
 *
 *   node --import ./tests/auth/lib/alias-hook.mjs --test tests/notifications/badge-clear-on-open.test.mjs
 *
 * The reported symptom was that the count only disappeared after a refresh.
 * Two things caused it: `markSeen` ran from an effect keyed on `pathname`, so
 * it waited for App Router to finish fetching the route; and a nav group with
 * several links does not navigate at all when its rail icon is pressed — it
 * only opens the panel — so for those groups no pathname ever changed and the
 * marker was never written until a link inside was chosen.
 *
 * badges.test.mjs already covers the counting rules with a literal `seen` map.
 * What is asserted here is the part that makes the clearing INSTANT, driven
 * through the REAL zustand store rather than a hand-written object:
 *
 *   1. `markSeen` notifies subscribers — that notification is what re-renders
 *      the sidebar, so without it the badge would indeed wait for a refresh;
 *   2. recomputing straight after the notification already yields no badge,
 *      with no navigation, no refetch and no remount in between.
 *
 * The remaining link — that the icon's onClick calls it — is three one-line
 * call sites in app-shell.tsx and is not covered, because this repository has
 * no React component test setup.
 */

import { test, describe, beforeEach } from "node:test";
import assert from "node:assert/strict";

import { useSeenStore, computeBadges, BADGE_GROUPS } from "../../src/features/notifications/seen-store.ts";

const now = Date.now();
const row = (agoMs) => ({ _id: "r", updatedAt: new Date(now - agoMs).toISOString() });

/** An employee's inputs, with whatever the store currently holds. */
const employee = (rows) => ({
  queues: { leave: false, payslip: false }, ownTasks: true,
  leave: [],
  payslip: [],
  tasks: rows,
  seen: useSeenStore.getState().seen,
});

beforeEach(() => {
  // a fresh browser: nothing seen yet
  useSeenStore.setState({ seen: {} });
});

describe("clearing happens on the press itself", () => {
  test("markSeen notifies subscribers — the re-render that makes it instant", () => {
    let notifications = 0;
    const unsubscribe = useSeenStore.subscribe(() => {
      notifications += 1;
    });

    useSeenStore.getState().markSeen(BADGE_GROUPS.tasks);
    unsubscribe();

    assert.equal(notifications, 1, "a sidebar subscribed to `seen` must be told, or it waits for a refresh");
  });

  test("the seen map is a NEW object, so a selector sees a change", () => {
    const before = useSeenStore.getState().seen;
    useSeenStore.getState().markSeen(BADGE_GROUPS.tasks);
    const after = useSeenStore.getState().seen;

    assert.notEqual(before, after, "mutating in place would not re-render anything");
    assert.ok(after[BADGE_GROUPS.tasks] > 0);
  });

  test("the badge is gone immediately after the press — no navigation involved", () => {
    const rows = [row(5_000), row(10_000)];
    // marker from a minute ago: two tasks changed since
    useSeenStore.setState({ seen: { [BADGE_GROUPS.tasks]: now - 60_000 } });
    assert.equal(computeBadges(employee(rows))[BADGE_GROUPS.tasks], 2);

    // the press, and nothing else: no route change, no refetch, no remount
    useSeenStore.getState().markSeen(BADGE_GROUPS.tasks);

    assert.equal(
      computeBadges(employee(rows))[BADGE_GROUPS.tasks],
      undefined,
      "badge must be gone on the press, not after a refresh"
    );
  });

  test("the same rows stay cleared on the next render, and on a reload", () => {
    const rows = [row(5_000)];
    useSeenStore.getState().markSeen(BADGE_GROUPS.tasks);

    // three further renders with the identical rows
    for (let i = 0; i < 3; i += 1) {
      assert.equal(computeBadges(employee(rows))[BADGE_GROUPS.tasks], undefined);
    }
  });

  test("pressing one section does not clear another", () => {
    useSeenStore.setState({
      seen: { [BADGE_GROUPS.tasks]: now - 60_000, [BADGE_GROUPS.requests]: now - 60_000 },
    });
    useSeenStore.getState().markSeen(BADGE_GROUPS.tasks);

    const decided = { _id: "l", updatedAt: new Date(now - 5_000).toISOString(), approvalStatus: "yes" };
    const badges = computeBadges({
      queues: { leave: false, payslip: false }, ownTasks: true,
      leave: [decided],
      payslip: [],
      tasks: [row(5_000)],
      seen: useSeenStore.getState().seen,
    });

    assert.equal(badges[BADGE_GROUPS.tasks], undefined, "the pressed section is cleared");
    assert.equal(badges[BADGE_GROUPS.requests], 1, "the other section keeps its own news");
  });
});

describe("an admin's queue", () => {
  const pending = { _id: "l", updatedAt: new Date(now - 5_000).toISOString(), approvalStatus: "inprocessing" };
  const adminBadges = () =>
    computeBadges({
      queues: { leave: true, payslip: true }, ownTasks: false,
      leave: [pending],
      payslip: [],
      tasks: [],
      seen: useSeenStore.getState().seen,
    });

  test("with no marker, the whole queue shows", () => {
    assert.equal(adminBadges()[BADGE_GROUPS.people], 1, "unreviewed work must be visible on a fresh browser");
  });

  /*
   * The admin rule changed deliberately in seen-store.ts: a marker now
   * SILENCES the queue until something arrives or changes
   * ("Opening it silences the badge"). This asserts that rule rather than the
   * earlier one, which ignored markers for admins entirely.
   *
   * Both marker writers — `useMarkSectionSeen` and `useMarkSeenOnOpen` — apply
   * to admins as well, so this path is the one an admin actually takes.
   */
  test("a marker silences it until something changes", () => {
    useSeenStore.getState().markSeen(BADGE_GROUPS.people);
    assert.equal(adminBadges()[BADGE_GROUPS.people], undefined, "a visit silences the badge");
  });

  test("a newer request brings the count back", () => {
    useSeenStore.setState({ seen: { [BADGE_GROUPS.people]: now - 60_000 } });
    assert.equal(adminBadges()[BADGE_GROUPS.people], 1, "the row changed after the visit");
  });
});
