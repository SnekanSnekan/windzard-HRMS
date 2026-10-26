"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";

import { http, type Envelope } from "@/lib/http";
import { useSessionUser } from "@/queries/dashboard";
import { countUnseen, useSeenStore } from "./seen-store";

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

/** nav group ids from src/ui/layout/navigation.ts */
export const BADGE_GROUPS = { people: "people", payroll: "payroll", tasks: "tasks", requests: "requests" } as const;

type Row = { _id: string; updatedAt?: string | null; approvalStatus?: string | null; status?: string | null };

const PENDING = "inprocessing";

const list = async (url: string) => (await http.get<Row[]>(url)).data ?? [];

/** The paged task routes answer with a `total` alongside `data`. */
const total = async (url: string) => {
  const payload = (await http.get<Row[]>(url)) as Envelope<Row[]> & { total?: number };
  return typeof payload.total === "number" ? payload.total : (payload.data ?? []).length;
};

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
   * Employees only: their own pending tasks, counted by the server.
   * `limit=1` because only the total is wanted — the rows are never rendered.
   */
  const myPendingTasks = useQuery({
    queryKey: ["nav-badge", "tasks", userId],
    queryFn: () => total(`/api/tasks/${userId}?searchStatus=pending&page=1&limit=1`),
    enabled: enabled && !isAdmin,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });

  const leaveRows = leave.data ?? [];
  const payslipRows = payslip.data ?? [];

  if (isAdmin) {
    const awaitingLeave = leaveRows.filter((row) => (row.approvalStatus ?? PENDING) === PENDING).length;
    const awaitingPayslip = payslipRows.filter((row) => (row.status ?? PENDING) === PENDING).length;
    return {
      ...(awaitingLeave ? { [BADGE_GROUPS.people]: awaitingLeave } : {}),
      ...(awaitingPayslip ? { [BADGE_GROUPS.payroll]: awaitingPayslip } : {}),
    };
  }

  // an employee cares about the ones that have been DECIDED since their last look
  const decided = (row: Row) => {
    const state = row.approvalStatus ?? row.status ?? PENDING;
    return state !== PENDING;
  };
  const requestUpdates =
    countUnseen(leaveRows.filter(decided), seen[BADGE_GROUPS.requests]) +
    countUnseen(payslipRows.filter(decided), seen[BADGE_GROUPS.requests]);

  const tasksWaiting = myPendingTasks.data ?? 0;

  return {
    ...(tasksWaiting ? { [BADGE_GROUPS.tasks]: tasksWaiting } : {}),
    ...(requestUpdates ? { [BADGE_GROUPS.requests]: requestUpdates } : {}),
  };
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
    const current = groups.find((group) =>
      group.links.some((link) => pathname === link.href || pathname.startsWith(`${link.href}/`))
    );
    if (current) markSeen(current.id);
    // `groups` is a module-level constant array; pathname is what changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, isAdmin, markSeen]);
}
