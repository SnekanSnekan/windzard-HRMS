"use client";

import { useMutation, useQuery, useQueryClient, type Query, type QueryClient, type QueryKey } from "@tanstack/react-query";

import { http } from "@/lib/http";
import { isDemoActive } from "@/lib/demo";
import { notify } from "@/lib/toast";
import { useResourceList } from "@/features/resources/use-resource";
import { archiveBreak } from "./punch-state";
import type { Attendance } from "./types";

/*
 * Endpoints used by the legacy attendance screens (unchanged):
 *   GET    /api/attendance                               all records (admin list)
 *   GET    /api/attendance/{userId}                      that user's records this month (ledger #10)
 *   GET    /api/attendance/todayattendance               today's records, everyone
 *   GET    /api/attendance/todayattendance/{userId}      today's records, one user (punch register)
 *   POST   /api/attendance                               Office In
 *   PUT    /api/attendance                               other punches and the admin edit form
 *   DELETE /api/attendance/{id}
 */
export const attendanceEndpoints = {
  all: "/api/attendance",
  month: (userId: string) => `/api/attendance/${userId}`,
  today: "/api/attendance/todayattendance",
  todayFor: (userId: string) => `/api/attendance/todayattendance/${userId}`,
};

export const useAttendanceList = (endpoint: string, enabled = true) => useResourceList<Attendance>(endpoint, enabled);

/**
 * Every cached attendance read, whichever hook asked for it.
 *
 * Two families exist: `["resource", "/api/attendance…"]` from
 * `useResourceList` (the register and the admin lists) and
 * `["attendance", …]` from src/queries/dashboard.ts (the punch card). Both
 * hold a plain array of records, so both can be refreshed — and patched — by
 * the same predicate. Before this, only the `resource` family was refreshed,
 * so a punch taken on the dashboard left the register's copy stale.
 */
export const isAttendanceQuery = (query: Pick<Query, "queryKey">) =>
  query.queryKey[0] === "attendance" ||
  (query.queryKey[0] === "resource" && String(query.queryKey[1]).startsWith(attendanceEndpoints.all));

/** Every attendance view reads a different path; refresh them all after a write (instead of a page reload). */
function useRefreshAttendance() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ predicate: isAttendanceQuery });
}

/*
 * The fields a punch may apply to the cached record before the server answers.
 *
 * A whitelist, not the whole request body: the admin edit form posts through
 * the same PUT, and a body field such as `user` arrives as an id where the
 * cached row holds the populated document — patching that in would break the
 * rows rendering `user.firstName` until the refetch landed.
 */
const PATCHABLE = new Set([
  "officeIn",
  "officeOut",
  "lunchIn",
  "lunchOut",
  "breakIn",
  "breakOut",
  "totalWorkingHours",
  "buttonDisabledOfficeIn",
  "buttonDisabledLunchIn",
  "buttonDisabledLunchOut",
  "buttonDisabledBreakIn",
  "buttonDisabledBreakOut",
  "buttonDisabledOfficeOut",
]);

export type AttendanceSnapshot = Array<[QueryKey, unknown]>;

/**
 * Apply a punch to every cached copy of the record, immediately.
 *
 * Requirement: the working timer must pause the moment Lunch In or Break In is
 * pressed — not when the round trip finishes. The timer is a pure function of
 * the record's stamps (`workedMs`), so writing the stamp into the cache is what
 * freezes it; the refetch then replaces the browser's stamp with the server's,
 * which is authoritative and a few milliseconds earlier.
 *
 * Returns a snapshot for `rollback` to restore if the server refuses the punch.
 */
export function patchCachedPunch(
  queryClient: QueryClient,
  recordId: string,
  body: Record<string, unknown>
): AttendanceSnapshot {
  const patch = Object.fromEntries(Object.entries(body).filter(([field]) => PATCHABLE.has(field)));
  if (Object.keys(patch).length === 0) return [];

  const snapshot = queryClient.getQueriesData({ predicate: isAttendanceQuery });

  queryClient.setQueriesData({ predicate: isAttendanceQuery }, (current: unknown) => {
    if (!Array.isArray(current)) return current;
    let hit = false;
    const next = current.map((row) => {
      if (!row || typeof row !== "object" || (row as { _id?: unknown })._id !== recordId) return row;
      hit = true;
      // a repeat Break In keeps the finished break, exactly as the server will
      return { ...row, ...patch, ...archiveBreak(row as Attendance, patch) };
    });
    // returning the same reference where the record is absent avoids
    // re-rendering every other attendance view for someone else's punch
    return hit ? next : current;
  });

  return snapshot;
}

/** Put back what `patchCachedPunch` changed, after a refusal. */
export function rollbackCachedPunch(queryClient: QueryClient, snapshot: AttendanceSnapshot | undefined) {
  for (const [key, data] of snapshot ?? []) queryClient.setQueryData(key, data);
}

/** Client IP for Office In, read in the browser from ipify as today (ledger #20: kept). Failures leave it empty. */
export function useClientIp() {
  return useQuery({
    queryKey: ["ipify"],
    queryFn: async () => {
      // Demo mode makes no external calls; the mock API fills in an address
      if (isDemoActive()) return "";
      try {
        const response = await fetch("https://api.ipify.org/?format=json");
        const body = (await response.json()) as { ip?: string };
        return body.ip ?? "";
      } catch {
        return "";
      }
    },
    staleTime: Infinity,
  });
}

/** POST / PUT /api/attendance with the server's own success message */
export function useAttendanceWrite() {
  const queryClient = useQueryClient();
  const refresh = useRefreshAttendance();
  const handlers = {
    onSuccess: (response: { message?: string }) => {
      notify.success(response.message);
      return refresh();
    },
    /*
     * A refusal ("already punched in today", "already closed") means this
     * browser is behind the server, so the register is refetched as well —
     * otherwise it keeps offering a button the server will not accept.
     */
    onError: (error: unknown, _body: Record<string, unknown>, snapshot?: AttendanceSnapshot) => {
      // the optimistic pause is undone first, so the timer resumes rather
      // than staying frozen on a punch the server never accepted
      rollbackCachedPunch(queryClient, snapshot);
      notify.error(error);
      return refresh();
    },
  };
  return {
    create: useMutation({ mutationFn: (body: Record<string, unknown>) => http.post(attendanceEndpoints.all, body), ...handlers }),
    update: useMutation({
      mutationFn: (body: Record<string, unknown>) => http.put(attendanceEndpoints.all, body),
      /*
       * The punch shows in the cache before the request is sent, so Lunch In /
       * Break In pause the timer on the click and Office Out stops it on the
       * click. In-flight reads are cancelled first: one landing afterwards
       * would overwrite the patch with the pre-punch record and un-pause the
       * clock for a second.
       */
      onMutate: async (body: Record<string, unknown>) => {
        if (typeof body._id !== "string") return [] as AttendanceSnapshot;
        await queryClient.cancelQueries({ predicate: isAttendanceQuery });
        return patchCachedPunch(queryClient, body._id, body);
      },
      ...handlers,
      // the punch is already in the cache, so the buttons do not wait for the refetch
      onSuccess: (response: { message?: string }) => {
        notify.success(response.message);
        void refresh();
      },
    }),
  };
}

/** DELETE /api/attendance/{id}; the legacy page shows its own fixed toast, not the server message */
export function useAttendanceDelete() {
  const refresh = useRefreshAttendance();
  return useMutation({
    mutationFn: (id: string) => http.delete(`${attendanceEndpoints.all}/${id}`),
    onSuccess: () => {
      notify.success("Record deleted Successfully");
      return refresh();
    },
    onError: notify.error,
  });
}
