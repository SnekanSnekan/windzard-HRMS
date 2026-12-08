import { formatDate, formatTime } from "@/lib/dates";
import type { TableColumn } from "@/ui/data-table";
import { formatMonthYear } from "./format";
import { attendanceStatus } from "./status";
import type { Attendance } from "./types";

/* Column titles carried byte-for-byte from attendance/page.js and AllAttendanceByUser.js (ICPR). */

/** Every break of the day in order, so the Work Hours figure can be checked against the row */
const breakTimes = (row: Attendance, field: "breakIn" | "breakOut") =>
  [...(row.breaks ?? []).map((span) => span[field]), row[field]].filter(Boolean).map((time) => formatTime(time)).join(", ") ||
  formatTime(row[field]);

const punchColumns: TableColumn<Attendance>[] = [
  { id: "officeIn", header: "OfficeIn", value: (row) => formatTime(row.officeIn), className: "whitespace-nowrap" },
  { id: "lunchIn", header: "Lunch In", value: (row) => formatTime(row.lunchIn), className: "whitespace-nowrap" },
  { id: "lunchOut", header: "Lunch Out", value: (row) => formatTime(row.lunchOut), className: "whitespace-nowrap" },
  { id: "breakIn", header: "Break In", value: (row) => breakTimes(row, "breakIn"), className: "whitespace-nowrap" },
  { id: "breakOut", header: "Break Out", value: (row) => breakTimes(row, "breakOut"), className: "whitespace-nowrap" },
  { id: "officeOut", header: "OfficeOut", value: (row) => formatTime(row.officeOut), className: "whitespace-nowrap" },
];

const dateColumn: TableColumn<Attendance> = {
  id: "date",
  header: "Date",
  value: (row) => row.date ?? "",
  cell: (row) => formatDate(row.date),
  sortable: true,
  className: "whitespace-nowrap",
};

/** attendance/page.js (admin, all records) */
export const allAttendanceColumns: TableColumn<Attendance>[] = [
  dateColumn,
  { id: "month", header: "Month", value: (row) => formatMonthYear(row.date), searchable: false, className: "whitespace-nowrap" },
  /*
   * Not sortable: both live on the populated `user`, and the list is ordered in
   * MongoDB, which cannot sort on a ref without an aggregation. The headers
   * carried `sortable: true` and so offered a control that changed the URL and
   * returned the same page. Date still sorts — it is a field of the record.
   */
  { id: "userCode", header: "User Code", value: (row) => row.user?.userCode },
  { id: "email", header: "User", value: (row) => row.user?.email },
  ...punchColumns,
  { id: "totalWorkingHours", header: "Work Hours", value: (row) => row.totalWorkingHours, className: "tabular-nums" },
  { id: "ipAddress", header: "IP Address", value: (row) => row.ipAddress },
  { id: "status", header: "Status", value: (row) => row.status },
];

/** AllAttendanceByUser.js (today's records for everyone, or one user's month) */
export const userAttendanceColumns: TableColumn<Attendance>[] = [
  dateColumn,
  { id: "firstName", header: "User", value: (row) => row.user?.firstName || "-" },
  ...punchColumns,
  { id: "totalWorkingHours", header: "Work Hours", value: (row) => row.totalWorkingHours || "-", className: "tabular-nums" },
  { id: "ipAddress", header: "IP Address", value: (row) => row.ipAddress || "-" },
  { id: "status", header: "Status", value: attendanceStatus },
];
