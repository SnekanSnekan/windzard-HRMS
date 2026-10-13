import { format, isValid, parseISO } from "date-fns";

/** moment "DD - MMMM - YYYY" (legacy getDateMonthYearFormat); missing → "-" (ledger #44) */
export function formatDayMonthYear(value: string | null | undefined) {
  if (!value) return "-";
  const date = parseISO(value);
  return isValid(date) ? format(date, "dd - MMMM - yyyy") : "-";
}

/** "YYYY-MM" for a native month input, from a stored ISO date. */
export const toMonthInput = (value: string | null | undefined) => (value ? value.slice(0, 7) : "");

/** Drop undefined keys so a PUT never clears a field the legacy form left out of its body. */
export function compact<T extends Record<string, unknown>>(body: T) {
  return Object.fromEntries(Object.entries(body).filter(([, value]) => value !== undefined)) as Partial<T>;
}

/** A populated reference's _id (or the raw id). */
export const refId = (value: unknown) =>
  value && typeof value === "object" && "_id" in value ? String((value as { _id: unknown })._id) : typeof value === "string" ? value : "";
