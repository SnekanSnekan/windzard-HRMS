/**
 * The one definition of an auto-generated user code.
 *
 * There used to be no definition at all, only a line in the create route
 * (`crypto.randomUUID().replace(/-/g, "").substring(0, 7)`, carried from the
 * legacy route's uuidv4), and the form's box was never filled — so an admin
 * either typed a code or got a generated one they never saw. It is shared now
 * because the form pre-fills the box with the same shape the server would use,
 * and the two must not drift.
 *
 * UPPERCASE, because the field's kind is `code` and `normaliseValue` upper-cases
 * it at submit (src/fields/kinds.ts). A lower-case suggestion in the box would
 * be saved as something else, which is exactly the surprise the pre-filled box
 * exists to remove. Codes already stored in lower case are untouched: nothing
 * rewrites them, and `userCode` is only ever compared for uniqueness.
 *
 * Dependency-free, so the form, the route and a unit test all use the same
 * function. `crypto.randomUUID` is available in Node and in the browser on a
 * secure origin, localhost included.
 */

/** Characters in a generated code, as the legacy route produced. */
export const USER_CODE_LENGTH = 7;

/** A fresh code: 7 hex characters, upper case. */
export const generateUserCode = (): string =>
  crypto.randomUUID().replace(/-/g, "").slice(0, USER_CODE_LENGTH).toUpperCase();
