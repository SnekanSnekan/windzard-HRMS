import { useQuery } from '@tanstack/react-query';
import { attendanceKeys, attendanceStatus, attendanceUserId, getTodayAttendance, type AttendanceRecord } from './attendance';
import { api } from './client';
import type { User } from './types';

// Today for everyone (AT-ATT:view): the people directory joined with today's attendance rows.
//   GET /api/users/allusers                 (HR-DIR / HR-EMP)
//   GET /api/attendance/todayattendance     (everyone, for AT-ATT)

export type TeamMember = { user: User; record: AttendanceRecord | null; state: 'in' | 'out' | 'leave' | 'absent' | 'closed' };

export async function listPeople(): Promise<User[]> {
  return (await api.get<User[]>('/api/users/allusers')).data ?? [];
}

export function useTeamToday() {
  const people = useQuery({ queryKey: ['users', 'all'], queryFn: listPeople });
  const today = useQuery({ queryKey: attendanceKeys.today, queryFn: getTodayAttendance });
  const members: TeamMember[] = (people.data ?? []).map((user) => {
    const record = today.data?.find((r) => attendanceUserId(r) === user._id) ?? null;
    const status = record ? attendanceStatus(record).toLowerCase() : '';
    const state: TeamMember['state'] = !record
      ? 'out'
      : status.includes('leave')
        ? 'leave'
        : record.officeOut
          ? 'closed'
          : record.officeIn
            ? 'in'
            : status === 'absent'
              ? 'absent'
              : 'out';
    return { user, record, state };
  });
  return {
    members,
    isLoading: people.isLoading || today.isLoading,
    error: people.error ?? today.error,
    refetch: () => Promise.all([people.refetch(), today.refetch()]),
    isRefetching: people.isRefetching || today.isRefetching,
  };
}
