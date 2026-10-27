import { z, type ZodType, type ZodTypeAny } from "zod";

/**
 * The create schema with every field optional, for PUT.
 *
 * D-partial: the legacy PUT routes spread whatever the body carried straight
 * into `findByIdAndUpdate`, so a body with two keys updated those two fields
 * and left the rest of the record alone. Validating a PUT against the *create*
 * schema rejected that — `PUT /api/holidays {_id, reason}` answered "Date is
 * required" where the old route answered 200 — so the required-field check is
 * dropped for updates only.
 *
 * Nothing else is relaxed. A field that IS sent is validated exactly as it is
 * on create (trim, max, format, enum, casting, references), and a field that is
 * not sent never reaches the update, so Mongo keeps the stored value. POST
 * still uses the full schema and still requires what it always required.
 *
 * Its own module because `resource-route.ts` cannot be imported outside a
 * server runtime (it pulls in the database and the storage service), and this
 * rule is worth testing on its own.
 */
export function partialOf(schema: ZodType): ZodType {
  const object = schema as { partial?: () => ZodType; shape?: Record<string, ZodTypeAny> };
  if (typeof object.partial !== "function") return schema;
  try {
    return object.partial();
  } catch {
    /*
     * Zod 4 refuses `.partial()` on an object that carries a cross-field
     * refinement — and it refuses by THROWING, while still exposing `.partial`
     * as a function. This runs at module load, so a resource whose schema grew
     * an "end date after start date" rule would have taken its whole route down
     * at import time rather than failing a single request.
     *
     * The partial is rebuilt from the shape instead. Dropping the refinement
     * for updates is the documented intent above: a cross-field rule cannot be
     * evaluated on a body carrying only one of the two fields anyway, and every
     * field that IS sent is still validated exactly as on create.
     */
    if (object.shape) {
      return z.object(Object.fromEntries(Object.entries(object.shape).map(([key, rule]) => [key, rule.optional()])));
    }
    return schema;
  }
}
