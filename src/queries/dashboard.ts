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

export function useMyTodayAttendance(userId?: string) {
  return useQuery({
    queryKey: ["attendance", "today", userId],
    queryFn: () => mockDelay(mockMyAttendance.map((record) => ({ ...record }))),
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

// HH:MM:SS between office in and now; lunch and break are not deducted (as today).
function workingHours(officeIn: string, officeOut: Date) {
  const ms = officeOut.getTime() - new Date(officeIn).getTime();
  const pad = (n: number) => n.toString().padStart(2, "0");
  const hours = Math.floor(ms / 3_600_000);
  const minutes = Math.floor((ms % 3_600_000) / 60_000);
  const seconds = Math.floor((ms % 60_000) / 1000);
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

export function usePunch(userId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ action }: { action: PunchAction }) => {
      const now = new Date().toISOString();

      if (action === "officeIn") {
        mockMyAttendance.splice(0, mockMyAttendance.length, {
          _id: "att-me",
          createdAt: now,
          user: userId ? { _id: userId } : null,
          officeIn: now,
        });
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
          totalWorkingHours: workingHours(record.officeIn ?? now, new Date(now)),
          buttonDisabledOfficeOut: true,
        },
      };
      Object.assign(record, updates[action]);
      return mockDelay(null, 150);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["attendance"] }),
  });
}
