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

/**
 * Legacy placeholder strings, which mean "nothing on file" rather than a value.
 *
 * Several Mongoose paths are declared with a literal default instead of being
 * left unset — five on User alone (`relievedDate`, `relievedReason`, `jobType`,
 * `workingShift`, `workingFor` are all `default: "nil"`), and most of Task is
 * `default: "Nil"`. So a record that was never given the field still carries a
 * word, and a screen that prints stored values prints **nil** at the reader.
 * `"null"` is included because the legacy "Select One" option posted that
 * string (see the note in src/features/users/fields.ts).
 *
 * Deliberately NOT folded into `displayValue`: that runs on every table cell in
 * the application, and widening what counts as empty there would change screens
 * nobody has looked at. This is opt-in, for the record pages that read a stored
 * document field by field.
 *
 * Display only. Nothing is rewritten in the record, and this never feeds a form
 * value or a request body — the same rule `displayValue` states about dashes.
 */
const LEGACY_PLACEHOLDER = /^(nil|null|n\/a)$/i;

/** The value, or "" when it is only a legacy placeholder. */
export function withoutPlaceholder<T>(value: T): T | "" {
  return typeof value === "string" && LEGACY_PLACEHOLDER.test(value.trim()) ? "" : value;
}
