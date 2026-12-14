"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

/*
 * When this browser last looked at each sidebar section.
 *
 * Used only for the EMPLOYEE badges, which announce events — "your leave was
 * approved", "a task was assigned to you". An event badge has to clear once it
 * has been read, and there is no "read" flag on the records, so the marker
 * lives here instead. That keeps the feature to the frontend: no schema change,
 * no migration, no new API.
 *
 * The admin badges use it too, by TL decision: a count that never went away
 * until the queue was cleared read as stuck. What an admin's badge still shows
 * is the REAL size of the queue — not "how many are new" — so the number stays
 * useful; opening the section only silences it until something arrives or
 * changes. A queue with nothing new in it is work the admin has already seen.
 *
 * Per-browser, like any localStorage value: a different device starts with
 * everything unseen. For an in-app hint that is the right trade against adding
 * a per-user column.
 */
type SeenState = {
  /** nav group id → epoch ms of the last visit */
  seen: Record<string, number>;
  markSeen: (groupId: string) => void;
};

export const useSeenStore = create<SeenState>()(
  persist(
    (set) => ({
      seen: {},
      markSeen: (groupId) => set((state) => ({ seen: { ...state.seen, [groupId]: Date.now() } })),
    }),
    { name: "wz-nav-seen" }
  )
);

/**
 * Rows updated since this section was last opened.
 *
 * A section never opened has no marker. Counting everything as unseen then
 * would greet a new user with a badge on every icon, so the first visit sets
 * the marker and nothing is announced retroactively — only what changes from
 * then on.
 */
export function countUnseen(rows: Array<{ updatedAt?: string | null }>, lastSeen: number | undefined) {
  if (!lastSeen) return 0;
  return rows.filter((row) => {
    const at = row.updatedAt ? Date.parse(row.updatedAt) : NaN;
    return !Number.isNaN(at) && at > lastSeen;
  }).length;
}

/** Still undecided — work the admin has to do something about. */
const isPending = (row: BadgeRow) => (row.approvalStatus ?? row.status ?? PENDING) === PENDING;

/**
 * An admin's badge: the size of the queue, shown only while something in it is
 * new since that section was last opened.
 *
 * The count is the whole queue rather than just the new rows, so "6" means six
 * requests really are waiting — the number an admin acts on. The seen marker
 * decides only whether to SHOW it, which is what makes it go away on a visit.
 *
 * A section never opened shows the queue, the opposite of the employee default
 * in `countUnseen`. The reason they differ is the reason the badges differ: an
 * employee's unmarked section would otherwise greet them with news they never
 * asked about, while an admin's unmarked section is unreviewed work, and
 * hiding that on a fresh browser would hide the job.
 */
function queue(rows: BadgeRow[], lastSeen: number | undefined) {
  const waiting = rows.filter(isPending);
  if (waiting.length === 0) return 0;
  if (!lastSeen) return waiting.length;
  return countUnseen(waiting, lastSeen) > 0 ? waiting.length : 0;
}

/**
 * Does pressing this group's icon actually open a page?
 *
 * A group with one link navigates straight there; a group with several only
 * opens the flyout panel beside the rail. Only the first is "opening the
 * section", so only the first may clear the badge — a glance at a menu must
 * not silence work that is still waiting (TL decision). The links inside the
 * panel mark their own group when they are followed.
 *
 * Worth pinning in a test rather than inlining `links.length === 1`: if the
 * admin's Users group were ever reduced to a single link, an icon press would
 * silently start clearing the Leave Requests badge again.
 */
export const iconPressOpensPage = (group: { links: unknown[] }) => group.links.length === 1;

/** nav group ids from src/ui/layout/navigation.ts */
export const BADGE_GROUPS = { people: "people", payroll: "payroll", tasks: "tasks", requests: "requests" } as const;

/** The groups whose badge is an approver's queue ("waiting") rather than news ("new"). */
export const QUEUE_BADGE_GROUPS: ReadonlySet<string> = new Set([BADGE_GROUPS.people, BADGE_GROUPS.payroll]);

/**
 * Which nav section the current path belongs to, or null.
 *
 * This is what decides that a section has been "opened", so it has to match the
 * nested routes too: landing on /tasks/<id>/edit is still being in Tasks, and
 * leaving the badge up there would make it look like the visit did not count.
 */
export function sectionForPath(
  groups: Array<{ id: string; links: Array<{ href: string }> }>,
  pathname: string
): string | null {
  const group = groups.find((candidate) =>
    candidate.links.some((link) => pathname === link.href || pathname.startsWith(`${link.href}/`))
  );
  return group?.id ?? null;
}

/** Nothing has been decided yet — the default both request models carry. */
const PENDING = "inprocessing";

export type BadgeRow = {
  updatedAt?: string | null;
  /** leave requests */
  approvalStatus?: string | null;
  /** payslip requests */
  status?: string | null;
};

/**
 * The badge counts, as a pure function of the rows and the seen markers.
 *
 * Split out of the hook so the behaviour can be tested directly: the rules
 * below are the whole feature, and they are easier to get wrong than to read.
 *
 * Which rule applies is decided per request kind by permission, not by user
 * type (RBAC blueprint §10): `queues.leave` = LV-REQ:approve, `queues.payslip`
 * = PY-REQ:approve, `ownTasks` = the self-service task scope.
 *
 *   APPROVER  a queue — how many requests are still `inprocessing`, shown
 *             while any of them is new since the section was last opened.
 *             Opening it silences the badge; a request arriving or changing
 *             brings the queue count back, and processing them all clears it
 *             for good. On a browser that has never opened the section the
 *             queue always shows (see `queue` above).
 *
 *   OWN ROWS  news — rows that changed since that section was last opened.
 *             Each section keeps its own marker, so reading Tasks cannot
 *             silence Requests. Opening a section sets its marker to now,
 *             which takes its count to zero and keeps it there across
 *             refreshes (the marker is persisted) until something changes
 *             again.
 */
export function computeBadges(input: {
  /** per request kind: the caller approves them (a queue) or not (news about their own) */
  queues: { leave: boolean; payslip: boolean };
  /** the caller's tasks are their own (SS-TSK), so changes to them are news */
  ownTasks: boolean;
  leave: BadgeRow[];
  payslip: BadgeRow[];
  tasks: BadgeRow[];
  seen: Record<string, number>;
}): Record<string, number> {
  const { queues, ownTasks, leave, payslip, tasks, seen } = input;
  const badges: Record<string, number> = {};
  const put = (group: string, count: number) => {
    if (count) badges[group] = count;
  };

  if (queues.leave) put(BADGE_GROUPS.people, queue(leave, seen[BADGE_GROUPS.people]));
  if (queues.payslip) put(BADGE_GROUPS.payroll, queue(payslip, seen[BADGE_GROUPS.payroll]));

  const decided = (row: BadgeRow) => (row.approvalStatus ?? row.status ?? PENDING) !== PENDING;

  if (ownTasks) put(BADGE_GROUPS.tasks, countUnseen(tasks, seen[BADGE_GROUPS.tasks]));
  put(
    BADGE_GROUPS.requests,
    (queues.leave ? 0 : countUnseen(leave.filter(decided), seen[BADGE_GROUPS.requests])) +
      (queues.payslip ? 0 : countUnseen(payslip.filter(decided), seen[BADGE_GROUPS.requests]))
  );

  return badges;
}
