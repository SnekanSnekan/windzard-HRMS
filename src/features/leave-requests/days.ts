/**
 * "How Many Days" on the leave request form, and the rule that keeps the saved
 * document identical to the legacy one.
 *
 * The control exists only in the form. The legacy model is
 * `requestedBy, startDate, endDate, reason, approvalStatus, approvalRemarks,
 * approvedBy` (src/models/LeaveRequest.ts, and the same in the old app), and a
 * request written by the new app has to keep that shape so the record still
 * reads in the old app and against the old database. So nothing here is
 * stored: the choice is derived from the dates when a record is opened, and
 * dropped again when one is saved.
 *
 * A single day therefore still writes `endDate` — equal to `startDate`. The
 * server requires it (`endDate: requiredDate(...)` in hr-records.ts) and the
 * old app reads it unconditionally; leaving it out would be the one change
 * that breaks both.
 *
 * Kept in its own module, with no React and no imports, so these rules can be
 * tested directly — the same reason request-status.ts and tracker-update.ts
 * are separate.
 */

/** The form-only field name. Never sent, never stored. */
export const HOW_MANY_DAYS = "howManyDays";

/** The option that hides End Date. */
export const ONE_DAY = "1";

/** The option that asks for End Date. */
export const MANY_DAYS = "many";

/**
 * Which option an existing request represents.
 *
 * Both arguments are datetime-input strings (`yyyy-MM-ddTHH:mm`), so comparing
 * the first ten characters compares calendar days and ignores the times.
 *
 * A missing end date counts as one day. That matters for legacy rows: the
 * model defaults `endDate` to null, and such a row would otherwise open with
 * End Date empty AND required, so it could not be saved again without
 * inventing a date it never had.
 */
export function howManyDaysOf(start: string, end: string): string {
  if (end === "") return ONE_DAY;
  return start.slice(0, 10) === end.slice(0, 10) ? ONE_DAY : MANY_DAYS;
}

/**
 * The form's values as the legacy request body: the helper key removed, and
 * `endDate` filled from `startDate` when a single day was chosen.
 *
 * End Date is hidden for a single day, and resource-form submits only visible
 * fields, so `endDate` is genuinely absent from `values` in that case rather
 * than merely empty.
 *
 * Returns entries rather than an object because the callers differ in what
 * they do next: a create drops empty values, as the legacy form did, while an
 * update sends them so a cleared field is cleared.
 */
export function legacyEntries(values: Record<string, string>): [string, string][] {
  const oneDay = values[HOW_MANY_DAYS] === ONE_DAY;
  const entries = Object.entries(values).filter(([key]) => key !== HOW_MANY_DAYS);
  if (!oneDay) return entries;

  const startDate = values.startDate ?? "";
  // replace rather than append: an edit switched to one day may still carry one
  const withoutEnd = entries.filter(([key]) => key !== "endDate");
  return [...withoutEnd, ["endDate", startDate]];
}
