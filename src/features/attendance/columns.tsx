import { formatDate, formatTime } from "@/lib/dates";
import type { TableColumn } from "@/ui/data-table";
import { formatMonthYear } from "./format";
import type { Attendance } from "./types";

/* Column titles carried byte-for-byte from attendance/page.js and AllAttendanceByUser.js (ICPR). */

const punchColumns: TableColumn<Attendance>[] = [
  { id: "officeIn", header: "OfficeIn", value: (row) => formatTime(row.officeIn), className: "whitespace-nowrap" },
  { id: "lunchIn", header: "Lunch In", value: (row) => formatTime(row.lunchIn), className: "whitespace-nowrap" },
  { id: "lunchOut", header: "Lunch Out", value: (row) => formatTime(row.lunchOut), className: "whitespace-nowrap" },
  { id: "breakIn", header: "Break In", value: (row) => formatTime(row.breakIn), className: "whitespace-nowrap" },
  { id: "breakOut", header: "Break Out", value: (row) => formatTime(row.breakOut), className: "whitespace-nowrap" },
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
  { id: "userCode", header: "User Code", value: (row) => row.user?.userCode, sortable: true },
  { id: "email", header: "User", value: (row) => row.user?.email, sortable: true },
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
  // Status is derived, not read: present once office out has stored the working hours
  { id: "status", header: "Status", value: (row) => (row.totalWorkingHours ? "Present" : "Absent") },
];
