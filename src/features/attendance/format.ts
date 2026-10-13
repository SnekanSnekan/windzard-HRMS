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

/** AttendanceRegister.js: HH:MM:SS between office in and office out (lunch and breaks are not deducted) */
export function workingHours(officeIn: string | null | undefined, officeOut: Date) {
  const ms = officeOut.getTime() - new Date(officeIn ?? "").getTime();
  const pad = (n: number) => n.toString().padStart(2, "0");
  const hours = Math.floor(ms / (1000 * 60 * 60));
  const minutes = Math.floor((ms % (1000 * 60 * 60)) / (1000 * 60));
  const seconds = Math.floor((ms % (1000 * 60)) / 1000);
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}
