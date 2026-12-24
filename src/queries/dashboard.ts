"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSessionStore } from "@/features/session/session-store";
import { http } from "@/lib/http";
import { notify } from "@/lib/toast";
import { serverNow } from "@/lib/server-clock";
import {
  attendanceEndpoints,
  isAttendanceQuery,
  patchCachedPunch,
  rollbackCachedPunch,
  type AttendanceSnapshot,
} from "@/features/attendance/use-attendance";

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
  /*
   * The work details /profile shows, which it used to make up instead.
   *
   * /api/users/currentuser returns the document whole (`.select("-password")`)
   * and does NOT populate, so the three refs arrive as 24-character ObjectId
   * strings — `PersonRef` is how they come back on paths that do populate, and
   * both shapes are accepted because `RefValue` reduces either to the id.
   * `jobType` is a plain String on the model, as it is in the legacy app.
   */
  department?: PersonRef | string | null;
  designation?: PersonRef | string | null;
  workLocation?: PersonRef | string | null;
  jobType?: string;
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
  /** earlier finished breaks; breakIn/breakOut hold the latest */
  breaks?: { breakIn?: string | null; breakOut?: string | null }[] | null;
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

/**
 * The signed-in user. What they may do is NOT decided here any more: use
 * useCan / useCanAny (src/features/rbac/use-permissions.ts), RBAC blueprint §10.
 */
export function useSessionUser() {
  const user = useSessionStore((state) => state.user) ?? guestUser;
  return { user };
}

/* ---------- reads ---------- */

/**
 * Every task with TK-TSK:view (`allTasks`); otherwise only the caller's own
 * (SS-TSK — the route scopes it too).
 */
export function useTaskStats(user: SessionUser | null, allTasks: boolean) {
  return useQuery({
    queryKey: ["tasks", "stats", allTasks ? "all" : user?._id],
    queryFn: () => list<Task>(allTasks ? "/api/tasks/taskStats" : `/api/tasks/taskStats/${user?._id}`),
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

/*
 * The worked-time arithmetic lives in src/features/attendance/worked-time.ts:
 * a pure module with no React imports, so the server and the integration test
 * can use the very same function instead of a copy that drifts.
 */
export { workedMs, formatDuration, type WorkedTimes } from "@/features/attendance/worked-time";
import { formatDuration, workedMs } from "@/features/attendance/worked-time";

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
      // the server's clock, as the timer reads it (the server stamps the punch itself anyway)
      const now = serverNow().toISOString();

      if (action === "officeIn") {
        return http.post(attendanceEndpoints.all, { user: userId, date: now, officeIn: now, status: "Present" });
      }

      /*
       * `.at(-1)`, not `[0]`: the same record the card shows and `onMutate`
       * patches.
       *
       * The card renders `records.at(-1)` and the optimistic patch targets
       * that id, while this read took the FIRST row. Today's list is
       * `Attendance.find(...)` with no sort, and nothing stops a user having
       * two rows for one day — a legacy database holds them freely, because
       * the old create had no duplicate check, and the current upsert's own
       * comment concedes it leaves the last of a race open. Where a second
       * row existed, the timer paused on the row the employee was looking at
       * and the punch landed on a different one.
       */
      /*
       * The card's own cached row is used when there is one. Re-reading it
       * first kept every punch button disabled for an extra round trip.
       *
       * Only if that row is from today: a tab left open overnight still caches
       * yesterday's, and the punch must not land on it.
       */
      const cachedRow = queryClient.getQueryData<AttendanceRecord[]>(["attendance", "today", userId])?.at(-1);
      const isToday = cachedRow && new Date(cachedRow.createdAt).toDateString() === serverNow().toDateString();
      const shown = isToday ? cachedRow : undefined;
      const record = shown ?? (await list<AttendanceRecord>(attendanceEndpoints.todayFor(userId ?? ""))).at(-1);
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
    /*
     * The pause has to bite on the click, not on the response: `workedMs`
     * reads the stamps, so the stamp goes into the cache first and the timer
     * freezes (Lunch In / Break In) or stops (Office Out) immediately. The
     * mutation above writes to this same row, and the server checks the
     * punch order itself, so this patch only ever front-runs that write.
     */
    onMutate: async ({ action }: { action: PunchAction }) => {
      if (action === "officeIn") return [] as AttendanceSnapshot;

      const cached = queryClient.getQueryData<AttendanceRecord[]>(["attendance", "today", userId]);
      const record = cached?.at(-1);
      if (!record) return [] as AttendanceSnapshot;

      await queryClient.cancelQueries({ predicate: isAttendanceQuery });
      const flag = `buttonDisabled${action[0].toUpperCase()}${action.slice(1)}`;
      /*
       * serverNow(), not new Date(): the timer measures against serverNow(), so
       * a stamp from the local clock froze it at a different figure on a PC
       * whose clock is off — and it moved again when the server's stamp came
       * back. Both now come from the same clock.
       */
      return patchCachedPunch(queryClient, record._id, { [action]: serverNow().toISOString(), [flag]: true });
    },
    onError: (error: unknown, _variables, snapshot?: AttendanceSnapshot) => {
      // a refused punch must not leave the timer paused
      rollbackCachedPunch(queryClient, snapshot);
      notify.error(error);
      return queryClient.invalidateQueries({ predicate: isAttendanceQuery });
    },
    /*
     * The cache already shows the punch, so the refetch runs in the background:
     * returning its promise kept every button disabled until all attendance
     * reads had finished, and Break In looked stuck until a page refresh.
     * Office In is the exception — its record only exists once refetched.
     */
    onSuccess: (_response, { action }) => {
      const refreshed = queryClient.invalidateQueries({ predicate: isAttendanceQuery });
      return action === "officeIn" ? refreshed : undefined;
    },
  });
}
