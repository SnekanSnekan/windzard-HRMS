"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { http } from "@/lib/http";
import { isDemoActive } from "@/lib/demo";
import { notify } from "@/lib/toast";
import { useResourceList } from "@/features/resources/use-resource";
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

/** Every attendance view reads a different path; refresh them all after a write (instead of a page reload). */
function useRefreshAttendance() {
  const queryClient = useQueryClient();
  return () =>
    queryClient.invalidateQueries({
      predicate: (query) => query.queryKey[0] === "resource" && String(query.queryKey[1]).startsWith(attendanceEndpoints.all),
    });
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
    onError: (error: unknown) => {
      notify.error(error);
      return refresh();
    },
  };
  return {
    create: useMutation({ mutationFn: (body: Record<string, unknown>) => http.post(attendanceEndpoints.all, body), ...handlers }),
    update: useMutation({ mutationFn: (body: Record<string, unknown>) => http.put(attendanceEndpoints.all, body), ...handlers }),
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
