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
 * The admin badges deliberately do NOT use this. Theirs count work waiting in a
 * queue (leave requests still to approve), which stays true until the queue is
 * actually cleared — hiding it after a glance would hide the work.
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

/** nav group ids from src/ui/layout/navigation.ts */
export const BADGE_GROUPS = { people: "people", payroll: "payroll", tasks: "tasks", requests: "requests" } as const;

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
 *   ADMIN     a queue — how many requests are still `inprocessing`. The seen
 *             markers are ignored on purpose: opening the page must NOT hide
 *             work that is still waiting, and the count drops only when a
 *             request is actually processed.
 *
 *   EMPLOYEE  news — rows that changed since that section was last opened.
 *             Each section keeps its own marker, so reading Tasks cannot
 *             silence Requests. Opening a section sets its marker to now,
 *             which takes its count to zero and keeps it there across
 *             refreshes (the marker is persisted) until something changes
 *             again.
 */
export function computeBadges(input: {
  isAdmin: boolean;
  leave: BadgeRow[];
  payslip: BadgeRow[];
  tasks: BadgeRow[];
  seen: Record<string, number>;
}): Record<string, number> {
  const { isAdmin, leave, payslip, tasks, seen } = input;

  if (isAdmin) {
    const awaitingLeave = leave.filter((row) => (row.approvalStatus ?? PENDING) === PENDING).length;
    const awaitingPayslip = payslip.filter((row) => (row.status ?? PENDING) === PENDING).length;
    return {
      ...(awaitingLeave ? { [BADGE_GROUPS.people]: awaitingLeave } : {}),
      ...(awaitingPayslip ? { [BADGE_GROUPS.payroll]: awaitingPayslip } : {}),
    };
  }

  const decided = (row: BadgeRow) => (row.approvalStatus ?? row.status ?? PENDING) !== PENDING;

  const taskUpdates = countUnseen(tasks, seen[BADGE_GROUPS.tasks]);
  const requestUpdates =
    countUnseen(leave.filter(decided), seen[BADGE_GROUPS.requests]) +
    countUnseen(payslip.filter(decided), seen[BADGE_GROUPS.requests]);

  return {
    ...(taskUpdates ? { [BADGE_GROUPS.tasks]: taskUpdates } : {}),
    ...(requestUpdates ? { [BADGE_GROUPS.requests]: requestUpdates } : {}),
  };
}
