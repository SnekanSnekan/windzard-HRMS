"use client";

import { datedFilename } from "@/lib/csv";
import { DataTable } from "@/ui/data-table";
import { Page } from "@/ui/page";
import { useSession } from "@/features/resources/use-session";
import { useCan } from "@/features/rbac/use-permissions";
import { AllAttendance } from "./all-attendance";
import { DateRangeTabs, useDateRangeFilter } from "./date-range-filter";
import { userAttendanceColumns } from "./columns";
import { attendanceEndpoints, useAttendanceList } from "./use-attendance";

/**
 * Employee: their own records. This month by default (GET /api/attendance/{userId});
 * a date tab reads the full list and keeps only their own rows, so past ranges work.
 */
function OwnAttendance({ userId }: { userId: string }) {
  const filter = useDateRangeFilter();
  // the date range is applied by the API; without one, this month's records
  const endpoint = filter.active
    ? `${attendanceEndpoints.all}?user=${userId}&from=${filter.bounds.from}&to=${filter.bounds.to}`
    : attendanceEndpoints.month(userId);
  const { data: rows = [], isLoading } = useAttendanceList(endpoint, Boolean(userId));
  return (
    <>
      <DateRangeTabs filter={filter} fallback="month" />
      <DataTable
        rows={rows}
        columns={userAttendanceColumns}
        rowKey={(row) => row._id}
        isLoading={isLoading}
        exportCsv={{ filename: datedFilename("my-attendance") }}
      />
    </>
  );
}

/**
 * /attendance (blueprint §9.3 module 6).
 * AT-ATT:view: every record, with edit and delete as held. One row of date tabs
 * (All Attendance / Today / This Week / This Month / Custom Date Range) over one
 * table; one person's month is This Month plus the Email filter.
 * Otherwise (SS-ATT): their own records, this month unless another tab is picked.
 * Punching is on the dashboard's punch card; this page only lists records.
 */
export function AttendancePage() {
  const { user } = useSession();
  const allRows = useCan("AT-ATT", "view");
  return <Page title="Attendance">{allRows ? <AllAttendance /> : <OwnAttendance userId={user?._id ?? ""} />}</Page>;
}
