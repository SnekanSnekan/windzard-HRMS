/**
 * The working shift a letter or a payslip prints.
 *
 * `User.workingShift` defaults to the string "nil" (src/models/User.ts), which
 * is the data's way of saying "not set" — every user in the data still carries
 * it, so the letters printed the word "nil" and the payslip printed nothing.
 * Unless a shift is chosen on the user record, the shift worked is the day
 * shift: the first option the user form offers (src/features/users/fields.ts),
 * spelled exactly as that option stores it.
 */
export const DEFAULT_WORKING_SHIFT = "Day Shift";

export function workingShiftOf(value: string | null | undefined) {
  const text = String(value ?? "").trim();
  return !text || text.toLowerCase() === "nil" ? DEFAULT_WORKING_SHIFT : text;
}
