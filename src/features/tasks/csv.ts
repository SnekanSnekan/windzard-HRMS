import { rowsToCsv } from "@/lib/csv";
import { formatDateTime } from "@/lib/dates";
import { EMPTY_DISPLAY, withoutPlaceholder } from "@/lib/display";
import { formatDayMonthYear } from "./api";
import type { Task } from "./types";

/*
 * "Export as CSV" on /tasks.
 *
 * Ledger #48 recorded that the legacy button exported a `tasks` state that was
 * never filled, so the file held the header row — `Name,Email` — and nothing
 * else. The port kept that faithfully. It is a bug rather than a behaviour
 * anyone relies on, so the export now carries the rows.
 *
 * The columns are the table's columns in the table's order, minus File, which
 * is an icon and a link rather than a value. Keeping the two lists in step is
 * not left to memory: tests/tasks/task-csv.test.ts reads the headers out of
 * tasks-table.tsx and fails if they drift apart.
 */

/** one exported column: the heading shown in the table, and the row's value as text */
type CsvColumn = { header: string; value: (task: Task) => string };

/** a cell: legacy "Nil"/"null" placeholders and absent values both become blank */
const text = (value: unknown) => {
  const real = withoutPlaceholder(value);
  return real === null || real === undefined ? "" : String(real);
};

/*
 * The table prints "-" where there is no date, which is right on screen and
 * wrong in a spreadsheet: it sorts and filters as a value. A CSV says "no
 * date" with an empty cell.
 */
const date = (shown: string) => (shown === EMPTY_DISPLAY ? "" : shown);

export const TASK_CSV_COLUMNS: CsvColumn[] = [
  { header: "Name", value: (task) => text(task.candidateName) },
  { header: "Email", value: (task) => text(task.candidateEmail) },
  { header: "Phone", value: (task) => text(task.candidatePhone) },
  { header: "Interview Date", value: (task) => date(formatDayMonthYear(task.statusInterviewDate)) },
  { header: "Clients", value: (task) => text(task.client?.clientName) },
  { header: "Location", value: (task) => text(task.candidateLocation) },
  { header: "Current Ctc", value: (task) => text(task.currentCtc) },
  {
    header: "Experienced In",
    value: (task) => text(typeof task.experienceIn === "object" ? task.experienceIn?.name : undefined),
  },
  { header: "Current Organisation", value: (task) => text(task.CurrentOrganisation) },
  { header: "Sourced From", value: (task) => text(task.sourcedFrom) },
  { header: "Status", value: (task) => text(task.taskStatus) },
  { header: "Assigned By", value: (task) => text(task.assignedBy?.email) },
  { header: "Assigned To", value: (task) => text(task.assignedTo?.email) },
  { header: "Created At", value: (task) => date(formatDateTime(task.createdAt)) },
  { header: "Updated At", value: (task) => date(formatDateTime(task.updatedAt)) },
];

/** The whole file: the heading row, then one row per task. */
export function tasksToCsv(tasks: Task[]) {
  return rowsToCsv([
    TASK_CSV_COLUMNS.map((column) => column.header),
    ...tasks.map((task) => TASK_CSV_COLUMNS.map((column) => column.value(task))),
  ]);
}
