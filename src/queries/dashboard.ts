"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSessionStore } from "@/features/session/session-store";
import {
  mockDelay,
  mockEvents,
  mockMyAttendance,
  mockNotices,
  mockRecruiters,
  mockTasks,
  mockTodayAttendance,
  mockUsers,
} from "@/mocks/dashboard";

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

export function useTaskStats(user: SessionUser | null, isAdmin: boolean) {
  return useQuery({
    queryKey: ["tasks", "stats", isAdmin ? "all" : user?._id],
    // Employees see their own tasks; the demo maps them onto the first recruiter.
    queryFn: () =>
      mockDelay(
        isAdmin
          ? mockTasks
          : mockTasks.filter((task) => task.assignedTo?._id === mockRecruiters[0]._id)
      ),
    enabled: Boolean(user?._id),
  });
}

export function useAllUsers(enabled: boolean) {
  return useQuery({
    queryKey: ["users", "all"],
    queryFn: () => mockDelay(mockUsers),
    enabled,
  });
}

export function useTodayAttendanceAll(enabled: boolean) {
  return useQuery({
    queryKey: ["attendance", "today", "all"],
    queryFn: () => mockDelay(mockTodayAttendance),
    enabled,
  });
}

/* ---------- demo punch state: kept in this browser, one record per user per day ---------- */

const PUNCH_KEY = "wz-demo-punch";
const dayKey = () => {
  const now = new Date();
  return `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
};

function readPunches(): Record<string, { day: string; record: AttendanceRecord }> {
  try {
    return JSON.parse(window.localStorage.getItem(PUNCH_KEY) ?? "{}") ?? {};
  } catch {
    return {};
  }
}

function savePunch(userId: string | undefined, record: AttendanceRecord | undefined) {
  if (!userId || !record) return;
  try {
    window.localStorage.setItem(PUNCH_KEY, JSON.stringify({ ...readPunches(), [userId]: { day: dayKey(), record } }));
  } catch {}
}

/** Today's stored record for this user, or null (a record from another day no longer counts). */
function restorePunch(userId: string | undefined) {
  const stored = userId ? readPunches()[userId] : undefined;
  return stored && stored.day === dayKey() ? stored.record : null;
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
    queryFn: () => {
      // start from what this browser stored for today (nothing = not punched in yet)
      const stored = restorePunch(userId);
      mockMyAttendance.splice(0, mockMyAttendance.length, ...(stored ? [stored] : []));
      return mockDelay(mockMyAttendance.map((record) => ({ ...record })));
    },
    enabled: Boolean(userId),
  });
}

export function useNotices() {
  return useQuery({
    queryKey: ["notices"],
    queryFn: () => mockDelay(mockNotices),
  });
}

export function useEvents() {
  return useQuery({
    queryKey: ["events"],
    queryFn: () => mockDelay(mockEvents),
  });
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
        mockMyAttendance.splice(0, mockMyAttendance.length, {
          _id: "att-me",
          createdAt: now,
          user: userId ? { _id: userId } : null,
          officeIn: now,
        });
        savePunch(userId, mockMyAttendance.at(-1));
        return mockDelay(null, 150);
      }

      const record = mockMyAttendance.at(-1);
      if (!record) throw new Error("No attendance record for today");

      const updates: Record<Exclude<PunchAction, "officeIn">, Partial<AttendanceRecord>> = {
        lunchIn: { lunchIn: now, buttonDisabledLunchIn: true },
        lunchOut: { lunchOut: now, buttonDisabledLunchOut: true },
        breakIn: { breakIn: now, buttonDisabledBreakIn: true },
        breakOut: { breakOut: now, buttonDisabledBreakOut: true },
        officeOut: {
          officeOut: now,
          // lunch is not counted as work time
          totalWorkingHours: formatDuration(workedMs({ ...record, officeOut: now }, new Date(now))),
          buttonDisabledOfficeOut: true,
          ...(workSummary ? { workSummary } : {}),
          ...(dayStatus ? { dayStatus } : {}),
        },
      };
      Object.assign(record, updates[action]);
      savePunch(userId, record);
      return mockDelay(null, 150);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["attendance"] }),
  });
}
