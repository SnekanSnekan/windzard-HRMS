/**
 * Number rules for form fields (frontend-only, on top of the FFR kinds).
 *
 * The `amount`, `percent` and `integer` kinds filter keystrokes down to digits
 * and a dot, which still lets "." and "1." through — and `Number(".")` is NaN,
 * so a form that adds its boxes up produces NaN totals, `JSON.stringify` sends
 * them as `null`, and the API refuses the whole request with no field named.
 *
 * Applies to new entries, like the date rules: a value that is already stored
 * and left unchanged is never rejected, so editing an old record stays
 * possible (the money fields hold legacy values such as "12,000").
 */

/** A number as these inputs produce it: digits, optionally one decimal part. */
const NUMERIC = /^\d+(\.\d+)?$/;

/**
 * Message for a value that is not a number, or undefined.
 *
 * Empty counts as zero, which is what the forms have always done, and a value
 * identical to the one loaded from the record passes untouched.
 */
export function numberError(value: string, initial = ""): string | undefined {
  if (value === "" || value === initial) return undefined;
  return NUMERIC.test(value) ? undefined : "Enter a number";
}
