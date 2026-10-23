import { z } from "zod";

/**
 * Blueprint §7.2 — the one cast the legacy API got for free.
 *
 * Validation used to happen in Mongoose, at the model: a `type: String` path
 * cast a number with `String(n)`, so the old routes accepted
 * `{ pincode: 600001 }` and stored `"600001"`. Validation now runs in Zod,
 * before the model ever sees the body, so that cast has to happen here.
 *
 * Numbers and nothing else. `null`, booleans, objects and arrays are passed
 * through untouched and rejected exactly as they are today, and every rule —
 * trim, min/max, format, enum, required — still runs on the converted value.
 *
 * Deliberately NOT `z.coerce.string()`, which stringifies everything
 * (`null` → "null", `{}` → "[object Object]", `[1,2]` → "1,2") and would accept
 * payloads the schemas correctly refuse.
 */
export const legacyNumber = <T extends z.ZodTypeAny>(schema: T) =>
  z.preprocess((value) => (typeof value === "number" ? String(value) : value), schema);
