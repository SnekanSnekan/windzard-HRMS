/*
 * Has a leave or payslip request been decided yet, and may its owner delete it?
 *
 * Pure, with no imports, so the one rule behind the delete policy is shared by
 * the API route and the two screens instead of being retyped in three places —
 * and so it can be tested without a database or a browser.
 *
 * ---------------------------------------------------------------------------
 * The stored vocabulary, which is NOT the policy's vocabulary
 * ---------------------------------------------------------------------------
 *
 * The approved policy speaks of "Pending", "Approved", "Rejected", "Processed"
 * and "Completed". The database has none of those words. Both models declare a
 * plain `String` with no enum, defaulting to `"inprocessing"`, and the whole
 * application only ever stores or compares three values:
 *
 *   "inprocessing"  the default — shown as "In Processing"
 *   "yes"           shown as "Approved"
 *   "no"            shown as "Not Approved"
 *
 * Confirmed against `src/features/leave-requests/config.tsx` (approvalLabel),
 * `src/features/payslips/payslip-requests.tsx` (StatusBadge), the badge counter
 * in `src/features/notifications/seen-store.ts` (`const PENDING = "inprocessing"`)
 * and the mock fixtures. There is no "Processed" or "Completed" state to
 * recognise, so none is invented here.
 *
 * ---------------------------------------------------------------------------
 * THREE sets, not two. Read this before changing anything below.
 * ---------------------------------------------------------------------------
 *
 * `isPendingStatus` is deliberately NOT the complement of `isDecidedStatus`.
 * The values partition three ways:
 *
 *   PENDING       exactly "inprocessing"        → the owner may delete
 *   DECIDED       exactly "yes" or "no"         → reviewed; nobody but an admin deletes
 *   UNRECOGNISED  "", "   ", "nil", null,       → deletion DENIED, and it was
 *                 undefined, anything else        never reviewed either
 *
 * Deletion is allowlisted against PENDING, so an unrecognised value fails
 * closed: a legacy row whose status nobody can account for is not a licence to
 * delete. `isDecidedStatus` stays narrow so the "already reviewed" message is
 * only ever used when a review actually happened — an UNRECOGNISED row is
 * refused with the generic forbidden message instead, because telling someone
 * their blank-status request "has already been reviewed" would be untrue.
 *
 * Note the consequence, which is intended: the screens label an unrecognised
 * status "In Processing", and its delete button is nonetheless hidden. The
 * button and the server agree — that is what matters — while the label is a
 * separate, pre-existing display rule that this policy does not change.
 *
 * Matching is exact. A padded or differently-cased variant such as
 * `" inprocessing "` or `"InProcessing"` is UNRECOGNISED and therefore denied,
 * which is what strict allowlisting means.
 */

/** The only value that permits an owner to delete their own request. */
export const PENDING_STATUS = "inprocessing";

/** The two values that mean a decision has been recorded. */
export const DECIDED_STATUSES = ["yes", "no"] as const;

/**
 * Exactly `"inprocessing"` — nothing else.
 *
 * Strict allowlist: blank, whitespace, `"nil"`, null, undefined, a different
 * case and any unknown value all return false.
 */
export function isPendingStatus(value: unknown): boolean {
  return value === PENDING_STATUS;
}

/**
 * Exactly `"yes"` or `"no"` — a review that actually happened.
 *
 * Used only to choose the refusal message. It is NOT the test for deletability;
 * `isPendingStatus` is.
 */
export function isDecidedStatus(value: unknown): boolean {
  return typeof value === "string" && (DECIDED_STATUSES as readonly string[]).includes(value);
}

/**
 * A reference's id, whether it arrived populated or raw.
 *
 * The list reads populate `requestedBy` into a document, while a `?fields=`
 * projection leaves it as the bare id. Normalising here means neither screen
 * has to.
 */
export const ownerIdOf = (value: unknown): string =>
  value && typeof value === "object" && "_id" in value
    ? String((value as { _id: unknown })._id)
    : typeof value === "string"
      ? value
      : "";

/**
 * May this caller delete this request?
 *
 * One rule for the server and for the delete button, so the two cannot drift.
 *
 * @param row     the stored request: its owner reference and its status field
 * @param session who is asking
 */
export function canDeleteRequest(
  row: { ownerId?: unknown; status?: unknown },
  session: { userId?: string | null; isAdmin?: boolean }
): boolean {
  // an admin deletes any request in any state — unchanged behaviour
  if (session.isAdmin) return true;
  if (!session.userId) return false;
  // their own row only...
  if (ownerIdOf(row.ownerId) !== session.userId) return false;
  // ...and only while it is exactly "inprocessing"
  return isPendingStatus(row.status);
}
