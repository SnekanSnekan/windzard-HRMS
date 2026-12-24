import { useQuery } from '@tanstack/react-query';
import { api } from './client';

// The web dashboard's reads (src/queries/dashboard.ts), same routes and shapes:
//   tasks      GET /api/tasks/taskStats            (TK-TSK:view, every task)
//              GET /api/tasks/taskStats/:userId    (the caller's own)
//   team       GET /api/users/allusers + GET /api/attendance/todayattendance (HR-EMP + AT-ATT view)
//   notices    GET /api/notices, events GET /api/events

export type PersonRef = { _id: string; firstName?: string; lastName?: string; email?: string };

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

export type DashUser = PersonRef & { isActive?: boolean };
export type DashAttendance = { _id: string; user?: PersonRef | null; officeIn?: string | null };
export type DashNotice = { _id: string; name?: string; reason?: string; description?: string; files?: string[]; createdAt: string };
export type DashEvent = { _id: string; name?: string; reason?: string; description?: string; eventDate?: string; createdAt: string };

const list = async <T,>(path: string): Promise<T[]> => (await api.get<T[]>(path)).data ?? [];

export const dashboardKeys = {
  all: ['dashboard'] as const,
};

export function useTaskStats(userId: string | undefined, allTasks: boolean) {
  return useQuery({
    queryKey: ['dashboard', 'tasks', allTasks ? 'all' : userId],
    queryFn: () => list<Task>(allTasks ? '/api/tasks/taskStats' : `/api/tasks/taskStats/${userId}`),
    enabled: Boolean(userId),
  });
}

export function useAllUsers(enabled: boolean) {
  return useQuery({ queryKey: ['dashboard', 'users'], queryFn: () => list<DashUser>('/api/users/allusers'), enabled });
}

export function useTodayAttendanceAll(enabled: boolean) {
  return useQuery({
    queryKey: ['dashboard', 'attendance-today'],
    queryFn: () => list<DashAttendance>('/api/attendance/todayattendance'),
    enabled,
  });
}

export function useNotices() {
  return useQuery({ queryKey: ['dashboard', 'notices'], queryFn: () => list<DashNotice>('/api/notices') });
}

export function useEvents() {
  return useQuery({ queryKey: ['dashboard', 'events'], queryFn: () => list<DashEvent>('/api/events') });
}
