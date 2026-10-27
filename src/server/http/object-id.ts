/*
 * The one definition of "is this an id this API accepts".
 *
 * Every document in both the Mongo and the Postgres plan is keyed by a
 * 24-character hex ObjectId string (blueprint D5: the ids stay `char(24)`), so
 * a path segment that is not 24 hex characters cannot name a record. Reaching
 * the driver with one produces a CastError, which the route catches and reports
 * as 500 — a client error answered as a server fault, and the one thing the
 * rewrite's error contract exists to stop.
 *
 * The rule lived as an inline regex in `resourceItemGetRoute` only, which is
 * why six by-id endpoints answered 400 and eight answered 500. It is shared
 * now so a new by-id route cannot be written without it.
 *
 * Deliberately dependency-free — no Next, no Mongoose, no session — so it is
 * the same function on every layer and a unit test can import it directly.
 *
 * It is stricter than Mongoose, which also accepts a 12-byte string as an
 * ObjectId. That is intentional: the six endpoints that already validated have
 * always rejected those, and one rule for all fourteen is worth more than
 * accepting an id shape no client sends and no stored document uses.
 */

/** A 24-character hex string, upper or lower case. */
export const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;

/** True when `value` is a string naming a document: 24 hex characters, nothing else. */
export const isObjectId = (value: unknown): value is string =>
  typeof value === "string" && OBJECT_ID_PATTERN.test(value);
