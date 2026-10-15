"use client";

import { useMemo, useState } from "react";
import { eachDayOfInterval, endOfDay, format, isSameDay, isValid, parseISO, startOfDay, startOfMonth, startOfWeek } from "date-fns";
import { CalendarCheck, CalendarOff, CalendarX2, Percent } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { attendanceEndpoints, useAttendanceList } from "@/features/attendance/use-attendance";
import { useResourceList, type Doc } from "@/features/resources/use-resource";
import { useSessionUser } from "@/queries/dashboard";

type Range = "week" | "month";
type DayStatus = "Present" | "Absent" | "Leave";

type LeaveDoc = Doc & {
  requestedBy?: { _id?: string } | string | null;
  startDate?: string;
  endDate?: string;
  approvalStatus?: string;
};

const toDate = (value: unknown) => {
  if (typeof value !== "string") return null;
  const date = parseISO(value);
  return isValid(date) ? date : null;
};

const statusStyle: Record<DayStatus, string> = {
  Present: "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300",
  Absent: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300",
  Leave: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
};

function Stat({ icon: Icon, label, value, tone }: { icon: typeof Percent; label: string; value: string; tone: string }) {
  return (
    <div className="flex items-center gap-3 rounded-xl bg-well p-3 ring-1 ring-line">
      <span className={`flex size-9 shrink-0 items-center justify-center rounded-full ${tone}`}>
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <div>
        <p className="text-lg font-semibold leading-none text-ink">{value}</p>
        <p className="mt-1 text-xs text-muted">{label}</p>
      </div>
    </div>
  );
}

/** Attendance for the signed-in user, built from the same mock records as /attendance and /leave-requests. */
export function AttendanceTab() {
  const { user } = useSessionUser();
  const [range, setRange] = useState<Range>("week");
  const attendance = useAttendanceList(attendanceEndpoints.all);
  const leaves = useResourceList<LeaveDoc>("/api/leave-requests");

  const summary = useMemo(() => {
    const today = startOfDay(new Date());
    const from = range === "week" ? startOfWeek(today, { weekStartsOn: 1 }) : startOfMonth(today);
    // Sundays are off, as in the demo data
    const days = eachDayOfInterval({ start: from, end: today }).filter((day) => day.getDay() !== 0);

    const mine = (attendance.data ?? []).filter((row) => (row.user as { _id?: string } | null)?._id === user._id);
    const leaveRanges = (leaves.data ?? [])
      .filter((leave) => leave.approvalStatus === "yes" && (typeof leave.requestedBy === "string" ? leave.requestedBy : leave.requestedBy?._id) === user._id)
      .map((leave) => ({ start: toDate(leave.startDate), end: toDate(leave.endDate) }))
      .filter((leave): leave is { start: Date; end: Date } => Boolean(leave.start && leave.end));

    const rows = days
      .map((day) => {
        const record = mine.find((row) => {
          const date = toDate(row.date);
          return date && isSameDay(date, day);
        });
        const onLeave = leaveRanges.some((leave) => day >= startOfDay(leave.start) && day <= endOfDay(leave.end));
        const isToday = isSameDay(day, today);
        // a worked day has hours; today counts once the person has punched in
        const worked = Boolean(record?.totalWorkingHours) || (isToday && Boolean(record?.officeIn));
        const status: DayStatus = worked ? "Present" : onLeave ? "Leave" : "Absent";
        return { day, status, record, pending: isToday && !record && !onLeave };
      })
      // today with no punch yet is not absent yet
      .filter((row) => !row.pending);

    const count = (status: DayStatus) => rows.filter((row) => row.status === status).length;
    const present = count("Present");
    const leave = count("Leave");
    const absent = count("Absent");
    const expected = present + absent;
    return { rows: [...rows].reverse(), present, absent, leave, percent: expected ? Math.round((present / expected) * 100) : 0 };
  }, [attendance.data, leaves.data, range, user._id]);

  const time = (value: unknown) => {
    const date = toDate(value);
    return date ? format(date, "hh:mm a") : "-";
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-medium text-ink">Attendance</h2>
          <p className="text-xs text-muted">{range === "week" ? "Monday to today" : format(new Date(), "MMMM yyyy")}</p>
        </div>
        <Tabs value={range} onValueChange={(value) => setRange(value as Range)}>
          <TabsList aria-label="Attendance period">
            <TabsTrigger value="week">This Week</TabsTrigger>
            <TabsTrigger value="month">This Month</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat icon={CalendarCheck} label="Present days" value={String(summary.present)} tone="bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300" />
        <Stat icon={CalendarX2} label="Absent days" value={String(summary.absent)} tone="bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300" />
        <Stat icon={CalendarOff} label="Leave days" value={String(summary.leave)} tone="bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300" />
        <Stat icon={Percent} label="Attendance" value={`${summary.percent}%`} tone="bg-brand-50 text-brand" />
      </div>

      <div className="h-2 overflow-hidden rounded-full bg-well" role="img" aria-label={`Attendance ${summary.percent} percent`}>
        <div className="h-full rounded-full bg-brand transition-[width]" style={{ width: `${summary.percent}%` }} />
      </div>

      <div>
        <h3 className="mb-2 text-[13px] font-medium text-ink">Attendance history</h3>
        {attendance.isLoading ? (
          <p className="py-6 text-center text-xs text-muted">Loading attendance…</p>
        ) : summary.rows.length === 0 ? (
          <p className="py-6 text-center text-xs text-muted">No attendance records for this period.</p>
        ) : (
          <ul className="max-h-80 divide-y divide-line overflow-y-auto rounded-xl ring-1 ring-line">
            {summary.rows.map(({ day, status, record }) => (
              <li key={day.toISOString()} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-3 py-2.5 text-[13px]">
                <span className="w-24 font-medium text-ink">{format(day, "EEE, dd MMM")}</span>
                <Badge variant="secondary" className={statusStyle[status]}>
                  {status}
                </Badge>
                <span className="ml-auto text-xs text-muted">
                  {status !== "Present" ? "-" : record?.officeOut ? `${time(record?.officeIn)} – ${time(record?.officeOut)} · ${record?.totalWorkingHours ?? "-"}` : `In at ${time(record?.officeIn)} · in progress`}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
