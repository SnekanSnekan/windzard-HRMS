/**
 * Sidebar badge seen-behaviour.
 *
 *   node --import ./tests/auth/lib/alias-hook.mjs --test tests/notifications/badges.test.mjs
 *
 * Drives `computeBadges` and the seen store directly — they are the whole rule
 * set, and they are pure, so the behaviours below are checked without rendering
 * the shell: page open clears, refresh keeps it cleared, a later change brings
 * it back, the two employee sections are independent, and the admin queue is
 * never silenced by a visit.
 */

import { test } from "node:test";
import assert from "node:assert/strict";

import {
  BADGE_GROUPS,
  computeBadges,
  countUnseen,
  sectionForPath,
  useSeenStore,
} from "../../src/features/notifications/seen-store.ts";
import { employeeNavigation, adminNavigation } from "../../src/ui/layout/navigation.ts";

const now = Date.now();
const at = (msAgo) => new Date(now - msAgo).toISOString();

/** A decided leave request, updated `msAgo` milliseconds ago. */
const leaveDecided = (msAgo) => ({ approvalStatus: "approved", updatedAt: at(msAgo) });
const leavePending = (msAgo) => ({ approvalStatus: "inprocessing", updatedAt: at(msAgo) });
const payslipDecided = (msAgo) => ({ status: "approved", updatedAt: at(msAgo) });
const payslipPending = (msAgo) => ({ status: "inprocessing", updatedAt: at(msAgo) });
const task = (msAgo) => ({ updatedAt: at(msAgo) });

const employee = (over = {}) => ({ isAdmin: false, leave: [], payslip: [], tasks: [], seen: {}, ...over });
const admin = (over = {}) => ({ isAdmin: true, leave: [], payslip: [], tasks: [], seen: {}, ...over });

/* ---------------- employee: open clears, refresh keeps clear ---------------- */

test("employee: a task updated after the last look shows a badge", () => {
  const badges = computeBadges(employee({ tasks: [task(5_000), task(10_000)], seen: { tasks: now - 60_000 } }));
  assert.equal(badges[BADGE_GROUPS.tasks], 2);
});

test("employee: opening Tasks clears its badge immediately", () => {
  const rows = [task(5_000), task(10_000)];
  const before = computeBadges(employee({ tasks: rows, seen: { tasks: now - 60_000 } }));
  assert.equal(before[BADGE_GROUPS.tasks], 2);

  // what markSeen does when the page opens
  const after = computeBadges(employee({ tasks: rows, seen: { tasks: now } }));
  assert.equal(after[BADGE_GROUPS.tasks], undefined, "badge must be gone, not merely smaller");
});

test("employee: refresh and navigation do not bring an old badge back", () => {
  const rows = [task(5_000)];
  const seen = { tasks: now }; // persisted marker, survives a reload
  // three separate renders — a refresh, a navigation, a re-mount
  for (const _ of [1, 2, 3]) {
    assert.equal(computeBadges(employee({ tasks: rows, seen }))[BADGE_GROUPS.tasks], undefined);
  }
});

test("employee: only a change AFTER the visit makes the badge reappear", () => {
  const seenAt = now - 30_000;
  const seen = { tasks: seenAt };
  // updated before the visit -> stays silent
  assert.equal(computeBadges(employee({ tasks: [task(40_000)], seen }))[BADGE_GROUPS.tasks], undefined);
  // updated after the visit -> speaks up again
  assert.equal(computeBadges(employee({ tasks: [task(10_000)], seen }))[BADGE_GROUPS.tasks], 1);
});

/* ---------------- employee: the two sections are independent ---------------- */

test("employee: reading Tasks does not silence Requests", () => {
  const input = employee({
    tasks: [task(5_000)],
    leave: [leaveDecided(5_000)],
    seen: { tasks: now }, // Tasks opened, Requests never
  });
  const badges = computeBadges(input);
  assert.equal(badges[BADGE_GROUPS.tasks], undefined, "Tasks cleared");
  // Requests has no marker yet, so nothing is announced retroactively…
  assert.equal(badges[BADGE_GROUPS.requests], undefined);

  // …and once Requests has been opened before, a later decision still shows
  const withMarker = computeBadges({ ...input, seen: { tasks: now, requests: now - 60_000 } });
  assert.equal(withMarker[BADGE_GROUPS.tasks], undefined, "Tasks still cleared");
  assert.equal(withMarker[BADGE_GROUPS.requests], 1, "Requests unaffected by the Tasks visit");
});

test("employee: reading Requests does not silence Tasks", () => {
  const badges = computeBadges(
    employee({
      tasks: [task(5_000)],
      leave: [leaveDecided(5_000)],
      seen: { tasks: now - 60_000, requests: now },
    })
  );
  assert.equal(badges[BADGE_GROUPS.tasks], 1, "Tasks unaffected by the Requests visit");
  assert.equal(badges[BADGE_GROUPS.requests], undefined, "Requests cleared");
});

/* ---------------- employee: requests count decisions, not submissions ---------------- */

test("employee: a request still in process is not news", () => {
  const badges = computeBadges(
    employee({ leave: [leavePending(5_000)], payslip: [payslipPending(5_000)], seen: { requests: now - 60_000 } })
  );
  assert.equal(badges[BADGE_GROUPS.requests], undefined);
});

test("employee: leave and payslip decisions both count toward Requests", () => {
  const badges = computeBadges(
    employee({
      leave: [leaveDecided(5_000), leavePending(5_000)],
      payslip: [payslipDecided(5_000)],
      seen: { requests: now - 60_000 },
    })
  );
  assert.equal(badges[BADGE_GROUPS.requests], 2);
});

/* ---------------- admin: a queue, never silenced by a visit ---------------- */

test("admin: pending requests are counted as a queue", () => {
  const badges = computeBadges(
    admin({ leave: [leavePending(1), leavePending(2), leaveDecided(3)], payslip: [payslipPending(1)] })
  );
  assert.equal(badges[BADGE_GROUPS.people], 2);
  assert.equal(badges[BADGE_GROUPS.payroll], 1);
});

test("admin: opening the page does NOT hide the queue", () => {
  const rows = { leave: [leavePending(1), leavePending(2)], payslip: [payslipPending(1)] };
  const unvisited = computeBadges(admin(rows));
  // every marker set to now — as if the admin had just opened both sections
  const visited = computeBadges(admin({ ...rows, seen: { people: now, payroll: now, tasks: now, requests: now } }));
  assert.deepEqual(visited, unvisited, "admin counts must ignore the seen markers entirely");
  assert.equal(visited[BADGE_GROUPS.people], 2);
});

test("admin: the count drops only once a request is processed", () => {
  const twoPending = computeBadges(admin({ leave: [leavePending(1), leavePending(2)] }));
  assert.equal(twoPending[BADGE_GROUPS.people], 2);

  const oneProcessed = computeBadges(admin({ leave: [leavePending(1), leaveDecided(2)] }));
  assert.equal(oneProcessed[BADGE_GROUPS.people], 1);

  const allProcessed = computeBadges(admin({ leave: [leaveDecided(1), leaveDecided(2)] }));
  assert.equal(allProcessed[BADGE_GROUPS.people], undefined, "empty queue shows no badge");
});

test("admin: a request with no status yet counts as pending", () => {
  // both models default to "inprocessing"; a row that somehow lacks it is still work
  const badges = computeBadges(admin({ leave: [{ updatedAt: at(1) }], payslip: [{ updatedAt: at(1) }] }));
  assert.equal(badges[BADGE_GROUPS.people], 1);
  assert.equal(badges[BADGE_GROUPS.payroll], 1);
});

/* ---------------- role switching ---------------- */

test("role switching: the same rows give queue counts to an admin and news to an employee", () => {
  const rows = {
    leave: [leavePending(5_000), leaveDecided(5_000)],
    payslip: [payslipPending(5_000)],
    tasks: [task(5_000)],
  };
  const seen = { tasks: now - 60_000, requests: now - 60_000 };

  const asAdmin = computeBadges({ ...rows, seen, isAdmin: true });
  const asEmployee = computeBadges({ ...rows, seen, isAdmin: false });

  // admin: only queue groups, no employee groups
  assert.deepEqual(Object.keys(asAdmin).sort(), ["payroll", "people"]);
  // employee: only news groups, no admin groups
  assert.deepEqual(Object.keys(asEmployee).sort(), ["requests", "tasks"]);
});

test("role switching: an employee's markers cannot suppress an admin badge", () => {
  const badges = computeBadges(admin({ leave: [leavePending(5_000)], seen: { people: now, requests: now, tasks: now } }));
  assert.equal(badges[BADGE_GROUPS.people], 1);
});

/* ---------------- countUnseen edges ---------------- */

test("countUnseen: no marker means nothing is announced retroactively", () => {
  assert.equal(countUnseen([task(1_000), task(2_000)], undefined), 0);
});

test("countUnseen: an unparseable timestamp is ignored, not counted", () => {
  assert.equal(countUnseen([{ updatedAt: "not-a-date" }, { updatedAt: null }], now - 60_000), 0);
});

test("countUnseen: a row updated exactly at the marker is already seen", () => {
  assert.equal(countUnseen([{ updatedAt: new Date(now).toISOString() }], now), 0);
});

/* ---------------- the store itself ---------------- */

/* ---------------- navigation: which visit clears which section ---------------- */

test("navigation: the real employee nav maps each page to its own section", () => {
  const cases = [
    ["/tasks", "tasks"],
    ["/tasks/6adb000000000000000000aa/edit", "tasks"],
    ["/leave-requests", "requests"],
    ["/payslip-requests", "requests"],
    ["/dashboard", "home"],
    ["/settings", null],
    ["/profile", null],
    // a path that merely starts with the same letters must NOT count as a visit
    ["/tasks-archive", null],
  ];
  for (const [pathname, expected] of cases) {
    assert.equal(sectionForPath(employeeNavigation, pathname), expected, pathname);
  }
});

test("navigation: opening a leave page clears Requests but not Tasks", () => {
  const seen = {};
  const section = sectionForPath(employeeNavigation, "/leave-requests");
  seen[section] = now;

  const badges = computeBadges(
    employee({ tasks: [task(5_000)], leave: [leaveDecided(5_000)], seen: { ...seen, tasks: now - 60_000 } })
  );
  assert.equal(badges[BADGE_GROUPS.requests], undefined, "Requests cleared by the visit");
  assert.equal(badges[BADGE_GROUPS.tasks], 1, "Tasks still announced");
});

test("navigation: the admin nav puts leave under People and payslips under Payslips", () => {
  assert.equal(sectionForPath(adminNavigation, "/leave-requests"), BADGE_GROUPS.people);
  assert.equal(sectionForPath(adminNavigation, "/payslip-requests"), BADGE_GROUPS.payroll);
});

test("seen store: markSeen records per group, independently", () => {
  const { markSeen } = useSeenStore.getState();
  useSeenStore.setState({ seen: {} });

  markSeen("tasks");
  const afterTasks = useSeenStore.getState().seen;
  assert.ok(afterTasks.tasks > 0, "tasks marker set");
  assert.equal(afterTasks.requests, undefined, "requests untouched");

  markSeen("requests");
  const afterBoth = useSeenStore.getState().seen;
  assert.ok(afterBoth.requests > 0, "requests marker set");
  assert.equal(afterBoth.tasks, afterTasks.tasks, "tasks marker not disturbed");
});
