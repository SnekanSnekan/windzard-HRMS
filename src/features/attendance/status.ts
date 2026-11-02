import type { Attendance } from "./types";

/**
 * Present or Absent, as the record itself says.
 *
 * The today's-attendance table used to decide this with
 * `row.totalWorkingHours ? "Present" : "Absent"` — the line
 * AllAttendanceByUser.js:252 carries. It is wrong the moment somebody punches
 * in: `totalWorkingHours` is only written at office OUT, so for the whole
 * working day everybody in the office was listed as Absent, on a row that
 * printed their OfficeIn time two columns to the left. The All Attendance
 * screen, reading the stored `status`, said Present for the same record at the
 * same moment.
 *
 * The record already knows. `punch-register.tsx` creates it with
 * `status: "Present"`, the model defaults the field to "Absent", and both the
 * All Attendance column and the API's own `status` filter use that field — so
 * reading it here is what stops the two screens disagreeing about one row.
 *
 * WHAT THIS DELIBERATELY DOES NOT DO
 * It does not rewrite a stored value. A status this app never writes ("Half
 * Day", "On Leave") is passed through rather than flattened into one of the
 * two words, and a record whose stored status contradicts its punches — an
 * `officeIn` left with the model's "Absent" default — is shown as stored. The
 * column reports the record; correcting the data is not its job, and the All
 * Attendance filter runs on the server against the raw field, so anything
 * shown differently here would disagree with what that filter returns.
 *
 * The derivation survives only as a fallback, for a record carrying no status
 * at all, and it keys on `officeIn` rather than on the hours: punching in is
 * what being present means, and the hours arrive at the end of the day.
 */
export function attendanceStatus(row: Attendance): string {
  const stored = String(row.status ?? "").trim();
  if (stored) return stored;
  return row.officeIn ? "Present" : "Absent";
}
