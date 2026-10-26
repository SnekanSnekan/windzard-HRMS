"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";

import { http } from "@/lib/http";
import { useSessionUser } from "@/queries/dashboard";
import { computeBadges, sectionForPath, useSeenStore } from "./seen-store";

/*
 * Counts for the sidebar badges.
 *
 * Two different meanings, because the two roles need different things:
 *
 *   ADMIN     work waiting on them — leave and payslip requests still
 *             "inprocessing". Stays until the queue is cleared.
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

/** How many of an employee's most recent tasks the badge looks at. */
const TASK_WINDOW = 25;

const list = async (url: string) => (await http.get<Row[]>(url)).data ?? [];

/**
 * Badge count per nav group id. Absent or 0 means no badge.
 *
 * Polled rather than pushed: there is no realtime channel in this app, and a
 * minute-stale count is still a useful hint. `refetchOnWindowFocus` means
 * coming back to the tab refreshes it immediately, which is what people
 * actually notice.
 */
export function useNavBadges(): Record<string, number> {
  const { user, isAdmin } = useSessionUser();
  const userId = user._id;
  const enabled = Boolean(userId);

  const seen = useSeenStore((state) => state.seen);

  const leave = useQuery({
    queryKey: ["resource", "/api/leave-requests"],
    queryFn: () => list("/api/leave-requests"),
    enabled,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });

  const payslip = useQuery({
    queryKey: ["resource", "/api/payslip-requests"],
    queryFn: () => list("/api/payslip-requests"),
    enabled,
    refetchInterval: 60_000,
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
   *
   * `limit` bounds the payload. The badge caps its display at 9+ anyway, so a
   * window of the most recent rows answers "is there something new" without
   * pulling an entire task history for a sidebar hint.
   */
  const myTasks = useQuery({
    queryKey: ["nav-badge", "tasks", userId],
    queryFn: () => list(`/api/tasks/${userId}?page=1&limit=${TASK_WINDOW}`),
    enabled: enabled && !isAdmin,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });

  // the rules themselves live in ./seen-store.ts, as a pure function
  return computeBadges({
    isAdmin,
    leave: leave.data ?? [],
    payslip: payslip.data ?? [],
    tasks: myTasks.data ?? [],
    seen,
  });
}

/**
 * Marks a section seen once the person is actually on one of its pages.
 *
 * Only the employee badges are event-style, so only they are cleared; the
 * admin queue counts are left alone on purpose (see the note at the top).
 */
export function useMarkSectionSeen(groups: Array<{ id: string; links: Array<{ href: string }> }>) {
  const pathname = usePathname();
  const { isAdmin } = useSessionUser();
  const markSeen = useSeenStore((state) => state.markSeen);

  useEffect(() => {
    if (isAdmin) return;
    const section = sectionForPath(groups, pathname);
    if (section) markSeen(section);
    // `groups` is a module-level constant array; pathname is what changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, isAdmin, markSeen]);
}
