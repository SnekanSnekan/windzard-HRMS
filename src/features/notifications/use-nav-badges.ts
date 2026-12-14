"use client";

import { useCallback, useEffect } from "react";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";

import { http } from "@/lib/http";
import { useSessionUser } from "@/queries/dashboard";
import { usePermissions } from "@/features/rbac/use-permissions";
import { can } from "@/lib/rbac/can";
import { computeBadges, sectionForPath, useSeenStore } from "./seen-store";
import { NAV_BADGE_KEY, leaveBadgeUrl, payslipBadgeUrl, tasksBadgeUrl } from "./badge-queries";

/*
 * Counts for the sidebar badges.
 *
 * Two different meanings, because the two roles need different things:
 *
 *   ADMIN     work waiting on them — leave and payslip requests still
 *             "inprocessing". The count is the size of that queue, and opening
 *             the section silences it until something arrives or changes
 *             (TL decision; it used to stay until the queue was cleared).
 *   EMPLOYEE  what changed since they last opened the section — a task newly
 *             assigned, a leave request that has been decided. Clears on the
 *             visit (see ./seen-store.ts).
 *
 * Everything is read through the existing owner-scoped endpoints, so an
 * employee's query returns only their own rows and an admin's returns
 * everyone's — the badge needs no new route and no new permission. The query
 * keys match the ones the pages themselves use, so opening the page reuses the
 * cache instead of fetching twice.
 */

export { BADGE_GROUPS } from "./seen-store";

type Row = { _id: string; updatedAt?: string | null; approvalStatus?: string | null; status?: string | null };

/*
 * How many rows each badge request reads, and the URLs themselves, live in
 * ./badge-queries.ts — `/api/tasks/{userId}` now takes `?fields=` too, so this
 * is no longer the heaviest of the three by a wide margin.
 */

/**
 * Polled this often, and deliberately left as it was.
 *
 * Shortening it, or setting `refetchIntervalInBackground`, is what would add
 * steady-state load: three requests per interval per open tab, forever,
 * including tabs nobody is looking at. Freshness comes instead from the two
 * things that cost nothing — a refetch when the tab regains focus, and
 * `invalidateQueries(NAV_BADGE_KEY)` on the writes that feed these counts.
 */
const BADGE_POLL_MS = 120_000;

/*
 * Only the fields the counts need.
 *
 * The CRUD routes honour `?fields=` (projection() in
 * src/server/crud/resource-route.ts), so a badge fetches three small columns
 * instead of whole request documents — an admin's queue was pulling every
 * leave and payslip request in full, unpaged, on every page of the app.
 *
 * Counting still happens on the client, because "changed since you last
 * looked" is a per-row comparison against a marker this browser holds. What
 * the SERVER now does is narrow the rows first: the two collections take a
 * `status=` filter (hr-records.ts), so an admin is sent what is waiting and an
 * employee what has been decided, twenty rows of two columns at a time. Before
 * that these URLs carried no page or limit, and the list route returns every
 * row when given neither — the whole collection, every two minutes, in every
 * open tab.
 *
 * The earlier idea of `?q=inprocessing` was rejected and still is: `q` is a
 * regular expression over `reason` and `remarks` as well as the status column,
 * so it would sometimes match more than it should, and an admin's pending
 * count has to be exact.
 */

const list = async (url: string) => (await http.get<Row[]>(url)).data ?? [];

/**
 * Badge count per nav group id. Absent or 0 means no badge.
 *
 * Polled rather than pushed: there is no realtime channel in this app, and a
 * slightly stale count is still a useful hint.
 *
 * The query keys are deliberately the badge's own, not the pages' — these
 * requests are projected down to a few columns, so they must never be served
 * to a screen that needs whole records (or be overwritten by one).
 */
export function useNavBadges(): Record<string, number> {
  const { user } = useSessionUser();
  const { access } = usePermissions();
  const userId = user._id;
  // nothing is fetched before the permissions say which rule applies
  const enabled = Boolean(userId) && access !== null;

  /*
   * Per request kind, by permission (RBAC blueprint §10): an approver counts
   * the queue; someone who sees only their own requests counts decisions.
   * Someone who sees everyone's without approving gets no badge for it.
   */
  const leaveQueue = can(access, "LV-REQ", "approve");
  const payslipQueue = can(access, "PY-REQ", "approve");
  const ownLeave = !can(access, "LV-REQ", "view") && can(access, "SS-LV", "view");
  const ownPayslip = !can(access, "PY-REQ", "view") && can(access, "SS-PSL", "view");
  const ownTasks = !can(access, "TK-TSK", "view") && can(access, "SS-TSK", "view");

  const seen = useSeenStore((state) => state.seen);

  const leave = useQuery({
    queryKey: [...NAV_BADGE_KEY, "leave-requests", userId, leaveQueue],
    queryFn: () => list(leaveBadgeUrl(leaveQueue)),
    enabled: enabled && (leaveQueue || ownLeave),
    refetchInterval: BADGE_POLL_MS,
    refetchOnWindowFocus: true,
  });

  const payslip = useQuery({
    queryKey: [...NAV_BADGE_KEY, "payslip-requests", userId, payslipQueue],
    queryFn: () => list(payslipBadgeUrl(payslipQueue)),
    enabled: enabled && (payslipQueue || ownPayslip),
    refetchInterval: BADGE_POLL_MS,
    refetchOnWindowFocus: true,
  });

  /*
   * Employees only: their own recent tasks, with timestamps.
   *
   * The rows are needed, not just a count: the badge has to mean "changed since
   * you last looked", and that comparison is per row. An earlier version read
   * the server's `total` for pending tasks instead, which was cheaper but could
   * never clear — opening the Tasks page left the same number on the icon,
   * because a pending task is still pending after you have read it.
   */
  const myTasks = useQuery({
    queryKey: [...NAV_BADGE_KEY, "tasks", userId],
    queryFn: () => list(tasksBadgeUrl(userId)),
    enabled: enabled && ownTasks,
    refetchInterval: BADGE_POLL_MS,
    refetchOnWindowFocus: true,
  });

  // the rules themselves live in ./seen-store.ts, as a pure function
  return computeBadges({
    queues: { leave: leaveQueue, payslip: payslipQueue },
    ownTasks,
    leave: (leaveQueue || ownLeave ? leave.data : undefined) ?? [],
    payslip: (payslipQueue || ownPayslip ? payslip.data : undefined) ?? [],
    tasks: (ownTasks ? myTasks.data : undefined) ?? [],
    seen,
  });
}

/**
 * Clears a section's badge the moment it is opened, before navigation lands.
 *
 * `useMarkSectionSeen` below reacts to `pathname`, which is correct but late:
 * App Router has to fetch the route before the path changes, so the number sat
 * on the icon for as long as that took and the tap looked ignored. This is
 * called on the click instead, so the count goes the instant it is pressed.
 *
 * Only where a page is actually being opened, though. A group with several
 * links does not navigate on an icon press — it just opens the flyout panel —
 * and the badge has to survive that, because a glance at a menu must not
 * silence work still waiting (TL decision; `iconPressOpensPage` in
 * ./seen-store.ts is the rule, applied by the icon rail). The links inside the
 * panel call this themselves, and the pathname effect stays as the backstop
 * for arriving any other way: a typed URL, a bookmark, back/forward.
 *
 * Both roles, now. An admin's badge used to be exempt, so it stayed on the icon
 * until the queue itself was cleared; it is marked like any other section, and
 * what the admin badge shows is the queue SIZE rather than a count of new rows,
 * so silencing it loses no information (see `queue` in ./seen-store.ts).
 */
export function useMarkSeenOnOpen() {
  const markSeen = useSeenStore((state) => state.markSeen);

  return useCallback((groupId: string) => markSeen(groupId), [markSeen]);
}

/**
 * Marks a section seen once the person is actually on one of its pages.
 *
 * The backstop for arriving any other way than pressing the icon: a typed URL,
 * a bookmark, back/forward. Applies to both roles for the same reason as
 * `useMarkSeenOnOpen` above.
 */
export function useMarkSectionSeen(groups: Array<{ id: string; links: Array<{ href: string }> }>) {
  const pathname = usePathname();
  const markSeen = useSeenStore((state) => state.markSeen);

  // the menu follows the permissions, so it can arrive after the path does
  const section = sectionForPath(groups, pathname);
  useEffect(() => {
    if (section) markSeen(section);
  }, [section, pathname, markSeen]);
}
