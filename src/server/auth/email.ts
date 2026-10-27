/*
 * Matching an email address the way the database actually stores it.
 *
 * Pure, with no imports, so it can be tested without Mongoose or a database.
 *
 * ---------------------------------------------------------------------------
 * Why this exists
 * ---------------------------------------------------------------------------
 *
 * This app lower-cases every address it writes. The legacy application stored
 * the address exactly as it was typed, so an existing database holds a mix:
 * `Admin@Demo.com` beside `admin@demo.com`.
 *
 * The unique index is on the raw string (`{ unique: true, sparse: true }`), so
 * those two are different keys and the index will not object to both existing.
 * A duplicate check written as an exact match therefore misses the legacy row
 * and creates a second account for the same person — and sign-in, which
 * matches case-insensitively, then picks between them arbitrarily.
 *
 * Every "does this address already exist?" question must therefore be asked
 * case-insensitively, against the stored value rather than against a
 * normalised copy of it.
 */

/**
 * Mongo regex metacharacters are data, never pattern syntax.
 *
 * An address is user input. Without this, a registration for `a.b@x.com`
 * would also match `axb@x.com`, and a crafted value could turn the lookup
 * into a catastrophically backtracking pattern.
 */
export const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * A filter matching this address regardless of the case it was stored in.
 *
 * Anchored at both ends, so it is an equality test and not a substring search:
 * without the anchors, `b@x.com` would match `ab@x.com`.
 *
 * @param email the address to look for, in any case
 * @returns a Mongo filter fragment, to spread into a query
 */
export const emailMatchFilter = (email: string) => ({
  email: new RegExp(`^${escapeRegex(email.trim())}$`, "i"),
});
