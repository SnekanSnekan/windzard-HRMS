"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSessionStore } from "@/features/session/session-store";
import { http } from "@/lib/http";
import { attendanceEndpoints } from "@/features/attendance/use-attendance";

/*
 * The dashboard reads the real API through `http`, which in demo mode is
 * answered by the in-memory mock server. Before this, these hooks returned
 * fixtures directly, so the dashboard showed demo numbers even against a live
 * database.
 */
const list = async <T,>(url: string): Promise<T[]> => (await http.get<T[]>(url)).data ?? [];

/* ---------- types (only the fields the dashboard reads) ---------- */

export type PersonRef = {
  _id: string;
  firstName?: string;
  lastName?: string;
  email?: string;
};

export type SessionUser = PersonRef & {
  userType?: string;
  role?: string;
  isActive?: boolean;
  /** shown on /profile (the real current-user document carries these) */
  mobileNumber?: string;
  address?: string;
  userCode?: string;
  joinedDate?: string;
};

export type Task = {
  _id: string;
  createdAt: string;
  taskStatus?: string;
  sourcedFrom?: string;
  sourcedFromOthers?: string;
  candidateName?: string;
  assignedTo?: PersonRef | null;
  client?: { _id: string; clientName?: string } | null;
};

export type AttendanceRecord = {
  _id: string;
  createdAt: string;
  user?: PersonRef | null;
  officeIn?: string | null;
  officeOut?: string | null;
  lunchIn?: string | null;
  lunchOut?: string | null;
  breakIn?: string | null;
  breakOut?: string | null;
  buttonDisabledLunchIn?: boolean;
  buttonDisabledLunchOut?: boolean;
  buttonDisabledBreakIn?: boolean;
  buttonDisabledBreakOut?: boolean;
  buttonDisabledOfficeOut?: boolean;
  totalWorkingHours?: string | null;
  /** set from the Office Out drawer */
  workSummary?: string;
  dayStatus?: string;
};

export type Notice = {
  _id: string;
  name?: string;
  reason?: string;
  description?: string;
  files?: string[];
  createdAt: string;
};

export type HrmsEvent = {
  _id: string;
  name?: string;
  reason?: string;
  description?: string;
  eventDate?: string;
  createdAt: string;
};

/* ---------- data source ----------
 * Demo build: every hook resolves from src/mocks/dashboard.ts. The query keys
 * and shapes match the real routes (/api/tasks/taskStats, /api/users/allusers,
 * /api/attendance/todayattendance, /api/notices, /api/events), so switching
 * to live data means replacing each queryFn with a fetch of that route.
 */

/* ---------- session ---------- */

// LayoutProvider loads the signed-in user into the session store (real login or
// demo session). Until then, a guest with employee rights and no id: nothing is
// fetched for them and no admin screen can render.
const guestUser: SessionUser = { _id: "", firstName: "Guest", userType: "employee" };

export function useSessionUser() {
  const user = useSessionStore((state) => state.user) ?? guestUser;
  return {
    user,
    isAdmin: user.userType === "employer",
  };
}

/* ---------- reads ---------- */

/** Admins count every task; an employee only their own (the route scopes it too). */
export function useTaskStats(user: SessionUser | null, isAdmin: boolean) {
  return useQuery({
    queryKey: ["tasks", "stats", isAdmin ? "all" : user?._id],
    queryFn: () => list<Task>(isAdmin ? "/api/tasks/taskStats" : `/api/tasks/taskStats/${user?._id}`),
    enabled: Boolean(user?._id),
  });
}

export function useAllUsers(enabled: boolean) {
  return useQuery({
    queryKey: ["users", "all"],
    queryFn: () => list<SessionUser>("/api/users/allusers"),
    enabled,
  });
}

export function useTodayAttendanceAll(enabled: boolean) {
  return useQuery({
    queryKey: ["attendance", "today", "all"],
    queryFn: () => list<AttendanceRecord>(attendanceEndpoints.today),
    enabled,
  });
}

/**
 * Time worked in ms: office in up to `until` (office out, or now), minus the
 * lunch break (lunch in to lunch out; an open lunch counts up to `until`).
 */
export function workedMs(record: AttendanceRecord, until: Date) {
  if (!record.officeIn) return 0;
  const end = record.officeOut ? new Date(record.officeOut) : until;
  let ms = end.getTime() - new Date(record.officeIn).getTime();
  if (record.lunchIn) {
    const lunchEnd = record.lunchOut ? new Date(record.lunchOut) : end;
    ms -= Math.max(0, Math.min(lunchEnd.getTime(), end.getTime()) - new Date(record.lunchIn).getTime());
  }
  return Math.max(0, ms);
}

export function formatDuration(ms: number) {
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${pad(Math.floor(ms / 3_600_000))}:${pad(Math.floor((ms % 3_600_000) / 60_000))}:${pad(Math.floor((ms % 60_000) / 1000))}`;
}

export function useMyTodayAttendance(userId?: string) {
  return useQuery({
    queryKey: ["attendance", "today", userId],
    queryFn: () => list<AttendanceRecord>(attendanceEndpoints.todayFor(userId ?? "")),
    enabled: Boolean(userId),
  });
}

export function useNotices() {
  return useQuery({ queryKey: ["notices"], queryFn: () => list<Notice>("/api/notices") });
}

export function useEvents() {
  return useQuery({ queryKey: ["events"], queryFn: () => list<HrmsEvent>("/api/events") });
}

/* ---------- punch clock (same fields as AttendanceRegister.js; demo store) ---------- */

export type PunchAction =
  | "officeIn"
  | "lunchIn"
  | "lunchOut"
  | "breakIn"
  | "breakOut"
  | "officeOut";

export function usePunch(userId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ action, workSummary, dayStatus }: { action: PunchAction; workSummary?: string; dayStatus?: string }) => {
      const now = new Date().toISOString();

      if (action === "officeIn") {
        return http.post(attendanceEndpoints.all, { user: userId, date: now, officeIn: now, status: "Present" });
      }

      const [record] = await list<AttendanceRecord>(attendanceEndpoints.todayFor(userId ?? ""));
      if (!record) throw new Error("No attendance record for today");

      const flag = `buttonDisabled${action[0].toUpperCase()}${action.slice(1)}`;
      const extra =
        action === "officeOut"
          ? {
              // lunch is not counted as work time
              totalWorkingHours: formatDuration(workedMs({ ...record, officeOut: now }, new Date(now))),
              ...(workSummary ? { workSummary } : {}),
              ...(dayStatus ? { dayStatus } : {}),
            }
          : {};

      return http.put(attendanceEndpoints.all, { _id: record._id, [action]: now, [flag]: true, ...extra });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["attendance"] }),
  });
}
