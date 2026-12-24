/**
 * The Status control on a payslip request, and what a save does with it.
 *
 * Until this existed the form had no Status box at all. The field only ever
 * changed as a side effect of picking an approver —
 * `status: approverChanged ? "yes" : undefined`, carried from
 * PayslipRequestForm.js:89-152 — so "Approved" was reachable and "Not
 * Approved" was not, and a decided request could never be put back to In
 * Processing. The table showed a status that nothing on the screen could set.
 *
 * It lives in its own module, apart from payslip-requests.tsx, because that
 * file renders JSX and so cannot be loaded by a plain Node test; the rule
 * below is the part worth pinning, and `tests/forms/payslip-request-status.test.ts`
 * pins it.
 */

/** `status` on the model (src/models/PayslipRequest.ts) defaults to this. */
export const DEFAULT_STATUS = "inprocessing";

/**
 * The three the badge can draw, in the table's own words.
 *
 * Not the "Yes" / "No" the leave request form uses — that is its own legacy
 * wording. This screen has always said Approved / Not Approved, and a form
 * that disagrees with the column beside it is its own small bug.
 */
export const STATUS_CHOICES = [
  { value: DEFAULT_STATUS, label: "In Processing" },
  { value: "yes", label: "Approved" },
  { value: "no", label: "Not Approved" },
];

/**
 * Whether the Status box is shown.
 *
 * Deciders only (PY-REQ:approve) — `adminFields: ["status", …]` on the server strips it from an
 * employee's body anyway (src/server/crud/hr-records.ts), so this hides a
 * control whose value would be dropped.
 *
 * And on UPDATE only, which the blank value detects: the form fills every box
 * with "" when there is no record, while `toFormValues` always supplies a
 * status for one that exists. A new request is In Processing by the model's
 * own default, and letting an admin file an already-approved request would be
 * inventing behaviour nobody asked for.
 */
export const statusHidden = (value: unknown, canDecide: boolean): boolean =>
  !canDecide || !String(value ?? "").trim();

/**
 * The status to send, or undefined to leave it alone.
 *
 * An explicit choice wins; otherwise the legacy approver rule still applies
 * exactly as before.
 *
 * `chosen` is compared against the STORED status rather than merely checked
 * for being set, because the box is seeded with the record's current value —
 * an untouched form therefore carries one, and "is it set" would make every
 * save send the seeded value and silently cancel the approver rule. The
 * comparison uses the same default the box was seeded with, so opening and
 * saving a legacy row that has no status does not quietly write one into it.
 */
/**
 * The approver to send on an update, or undefined to leave it alone.
 *
 * A picked approver wins (as before). With none picked, a decider who approves
 * or rejects is the approver: Approved By fills itself with them, as the leave
 * screen and the mobile app already do.
 */
export function nextApprover(opts: {
  picked: string;
  stored: string;
  status: string | undefined;
  isDecider: boolean;
  me: string | undefined;
}): string | undefined {
  const { picked, stored, status, isDecider, me } = opts;
  if (picked && picked !== stored) return picked;
  if (!picked && isDecider && me && (status === "yes" || status === "no")) return me;
  return undefined;
}

export function nextStatus(chosen: string, stored: string | undefined, approverChanged: boolean): string | undefined {
  const changed = Boolean(chosen) && chosen !== (stored || DEFAULT_STATUS);
  if (changed) return chosen;
  return approverChanged ? "yes" : undefined;
}
