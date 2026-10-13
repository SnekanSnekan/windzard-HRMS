import { format, isValid, parseISO } from "date-fns";

/*
 * Output formats carried over from the moment calls in the legacy app
 * (blueprint §9.1): DD-MM-YYYY, hh:mm:ss A, MMMM - YYYY, DD - MMMM - YYYY, h:mm A.
 * A missing or invalid date renders "-" instead of today's date (ledger #44).
 */
function toDate(value: string | Date | null | undefined) {
  if (!value) return null;
  const date = value instanceof Date ? value : parseISO(value);
  return isValid(date) ? date : null;
}

const formatWith = (pattern: string) => (value: string | Date | null | undefined) => {
  const date = toDate(value);
  return date ? format(date, pattern) : "-";
};

/** moment "DD-MM-YYYY" */
export const formatDate = formatWith("dd-MM-yyyy");
/** moment "hh:mm:ss A" */
export const formatTime = formatWith("hh:mm:ss a");
/** moment "MMMM - YYYY" */
export const formatMonth = formatWith("MMMM - yyyy");
/** moment "DD - MMMM - YYYY, h:mm A" */
export const formatDateTime = formatWith("dd - MMMM - yyyy, h:mm a");

/** Value for a native <input type="date"> */
export const toDateInput = (value: string | Date | null | undefined) => {
  const date = toDate(value);
  return date ? format(date, "yyyy-MM-dd") : "";
};
