/**
 * Date rules for form fields (frontend-only, on top of the FFR kinds).
 * Applies to new entries: a date that is already stored and left unchanged is
 * never rejected, so editing an old record stays possible.
 */
import { format, isValid, parseISO, startOfDay } from "date-fns";

export type DateRule = {
  /** today or later only (follow-ups, interviews, events, leave) */
  notPast?: boolean;
  /** must not be before the date in this other field (end date after start date) */
  after?: string;
  /** label of that other field, used in the message */
  afterLabel?: string;
};

type DateKind = "date" | "datetime";

const parse = (value: string) => {
  const date = parseISO(value);
  return isValid(date) ? date : null;
};

/** `min` for the native picker: past days are greyed out. Empty when nothing restricts the field. */
export function dateMin(rule: DateRule | undefined, kind: DateKind, values: Record<string, unknown>): string | undefined {
  if (!rule) return undefined;
  const pattern = kind === "date" ? "yyyy-MM-dd" : "yyyy-MM-dd'T'00:00";
  const today = format(new Date(), pattern);
  const other = rule.after ? String(values[rule.after] ?? "") : "";
  // a date field after a datetime one: its floor is that day
  const floor = other && parse(other) ? (kind === "date" ? other.slice(0, 10) : other) : undefined;
  if (rule.notPast && floor) return floor > today ? floor : today;
  if (rule.notPast) return today;
  return floor;
}

/** Message for an invalid date, or undefined. Typed values are checked the same way as picked ones. */
export function dateError(
  rule: DateRule | undefined,
  value: string,
  values: Record<string, unknown>,
  initialValue = ""
): string | undefined {
  if (!value) return undefined;
  const date = parse(value);
  if (!date || date.getFullYear() < 1900 || date.getFullYear() > 2100) return "Enter a valid date";
  if (!rule) return undefined;
  if (rule.notPast && value !== initialValue && date < startOfDay(new Date())) return "Date cannot be in the past";
  if (rule.after) {
    const other = String(values[rule.after] ?? "");
    const otherDate = other ? parse(other) : null;
    // a plain date against a datetime: the same day is fine
    const floor = otherDate && !value.includes("T") ? startOfDay(otherDate) : otherDate;
    if (floor && date < floor) return `Cannot be before ${rule.afterLabel ?? "the start date"}`;
  }
  return undefined;
}
