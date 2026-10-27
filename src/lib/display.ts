/*
 * What a table cell shows when the record has nothing in that field.
 *
 * The convention already existed — `src/lib/dates.ts` renders "-" for a missing
 * date (ledger #44), `FileLinks` renders it for no attachments, and several
 * column configs carried their own `|| "-"`. What was missing was one place for
 * it, so a column that nobody remembered to guard drew an empty cell and the
 * row looked truncated.
 *
 * This is a DISPLAY helper and nothing else. It is deliberately not used for
 * form values or request payloads: a dash is a thing a person reads, never a
 * thing to put in an input or store in a document. `toDateInput` keeps
 * returning "" for the same reason.
 */

/** The placeholder every table uses for "nothing here". */
export const EMPTY_DISPLAY = "-";

/**
 * A value as it should appear in a table cell.
 *
 * Empty means absent, not falsy — that distinction is the whole point:
 *
 *   null / undefined        → "-"
 *   "" / "   " / "\n"       → "-"   (whitespace carries no information)
 *   0, -0                   →  0    (a real measurement, often the interesting one)
 *   false                   → "false"
 *   NaN                     → "-"
 *   "0", "false"            → unchanged, they are text
 *
 * `false` is stringified rather than passed through because React renders a
 * boolean child as nothing at all — the exact blank cell this exists to
 * prevent. A column that wants "Active"/"Inactive" should map the boolean to a
 * label before it gets here, which is what the status columns already do.
 *
 * Infinity is NOT treated as empty. It would mean a calculation divided by
 * zero, and hiding that behind a dash would bury the bug rather than show it.
 *
 * An object or array returns "-" because React throws on a plain object child.
 * Reaching that branch means a column handed over a populated reference
 * instead of a field from it, so a dash keeps the page up while the column is
 * corrected.
 */
export function displayValue(value: unknown): string | number {
  if (value === null || value === undefined) return EMPTY_DISPLAY;

  if (typeof value === "string") return value.trim() === "" ? EMPTY_DISPLAY : value;
  if (typeof value === "number") return Number.isNaN(value) ? EMPTY_DISPLAY : value;
  if (typeof value === "boolean") return String(value);
  if (typeof value === "bigint") return value.toString();

  return EMPTY_DISPLAY;
}

/** True when `displayValue` would show the placeholder rather than the value. */
export const isEmptyDisplay = (value: unknown) => displayValue(value) === EMPTY_DISPLAY;
