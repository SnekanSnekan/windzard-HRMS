/*
 * Is a stored account allowed to hold a session?
 *
 * Pure, with no imports, so the session layer's one security decision can be
 * tested directly without Mongoose, NextAuth or a database.
 *
 * ---------------------------------------------------------------------------
 * Why this exists
 * ---------------------------------------------------------------------------
 *
 * The app reads the account two different ways, and only one of them applies
 * the schema default:
 *
 *   sign-in            User.findOne(...)            hydrated  -> default applies
 *   every request      User.findById(...).lean()    plain object, NO default
 *
 * `isActive` is declared `{ type: Boolean, default: true }`. A legacy document
 * written before that field existed has no `isActive` key at all. The hydrated
 * read gives such a user `true` and lets them sign in; the lean read gave
 * `undefined`, and `Boolean(undefined)` is `false`, so the very next request
 * was rejected. The user signed in successfully and then got 401 on everything.
 *
 * The legacy application only ever checked `isActive` on the hydrated login
 * read, so it never had this failure mode. This function makes the lean read
 * agree with the hydrated one.
 *
 * ---------------------------------------------------------------------------
 * What it must NOT do
 * ---------------------------------------------------------------------------
 *
 * `account.isActive !== false` would have been the one-line version, and it is
 * wrong: a lean read returns the raw BSON value, so a legacy row holding the
 * STRING "false", or the number 0, would have been treated as active. Mongoose
 * casts both of those to `false` on a hydrated read, so that shortcut would be
 * less safe than the behaviour it is meant to restore.
 *
 * The casting table below is Mongoose's own for a Boolean path. Anything it
 * does not recognise fails closed.
 */

/** Values Mongoose casts to `true` on a Boolean path. */
const TRUTHY = new Set(["true", "1", "yes"]);
/** Values Mongoose casts to `false` on a Boolean path. */
const FALSY = new Set(["false", "0", "no"]);

/** The shape a `.lean()` projection of the account gives us. */
export type AccountState = { isActive?: unknown } | null | undefined;

/**
 * @returns true when this account may hold a session.
 *
 * - no account at all (deleted) -> false
 * - `isActive` absent           -> true, which is what the schema default gives
 *                                  a hydrated read
 * - anything else               -> Mongoose's boolean cast, and fail closed on
 *                                  a value that cast does not recognise
 */
export function isAccountLive(account: AccountState): boolean {
  if (!account) return false;

  const value = (account as { isActive?: unknown }).isActive;

  // absent key: the schema default is what a hydrated read would have produced
  if (value === undefined) return true;

  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  if (typeof value === "string") {
    const normalised = value.trim().toLowerCase();
    if (TRUTHY.has(normalised)) return true;
    if (FALSY.has(normalised)) return false;
  }

  /*
   * null, an object, or an unrecognised string. `null` is deliberately here
   * rather than with the absent case: Mongoose applies a default only to
   * `undefined`, so a stored null stayed null and the legacy login's
   * `if (!user.isActive)` refused it. Refusing it here keeps that behaviour.
   */
  return false;
}
