import { format, isValid, parseISO } from "date-fns";

/*
 * Attendance-only formats (moment strings from the legacy screens). Shared
 * formats (DD-MM-YYYY, hh:mm:ss A) come from src/lib/dates. Missing or invalid
 * values render "-" (ledger #44), as the legacy ISO_8601 guards already did.
 */
function toDate(value: unknown) {
  if (typeof value !== "string" || !value) return null;
  const date = parseISO(value);
  return isValid(date) ? date : null;
}

/** moment "MMMM-YYYY" (attendance Month column, no spaces) */
export const formatMonthYear = (value: unknown) => {
  const date = toDate(value);
  return date ? format(date, "MMMM-yyyy") : "-";
};

/** moment "YYYY-MM-DDTHH:mm:ss" (helpers formatFullDate) for a datetime-local input */
export const toDateTimeInput = (value: unknown) => {
  const date = toDate(value);
  return date ? format(date, "yyyy-MM-dd'T'HH:mm:ss") : "";
};

/** helpers formatDateAlphabetic: browser locale, e.g. "October 13, 2026" (ledger #51 keeps the locale) */
export const formatDateAlphabetic = (value: unknown) => {
  const date = toDate(value);
  return date ? date.toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" }) : "-";
};

/*
 * `workingHours(officeIn, officeOut)` lived here: a straight officeOut −
 * officeIn that deducted neither lunch nor breaks. It had no callers, and
 * keeping it invited one — it is exactly the raw elapsed figure the working
 * time must never be. Net worked time has a single home now:
 * src/features/attendance/worked-time.ts (`workedMs` / `formatDuration`),
 * used by the punch register, the dashboard card, the Office Out close and
 * the tests alike.
 */
