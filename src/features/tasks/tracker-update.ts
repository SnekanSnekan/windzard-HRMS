/*
 * Body validation for `PUT /api/tasks/tracker`.
 *
 * Separated from the route so the decision can be tested without a database,
 * a session or an HTTP request. The route keeps the session check, the write
 * and the response envelope; everything it decides about the body is here.
 *
 * ---------------------------------------------------------------------------
 * Why this exists
 * ---------------------------------------------------------------------------
 *
 * This PUT validated the body against the FULL `statusTrackerSchema`, which
 * requires `task` and `currentStatus`. A partial update — `{_id, currentStatus}`,
 * which the legacy route accepted and applied — was answered 400
 * "Invalid input: expected string, received undefined".
 *
 * That was the only place where the rewrite refused a request the legacy
 * application accepted, and it also disagreed with the rest of this codebase:
 * the shared CRUD factory applies `partialOf(schema)` to every PUT precisely
 * so a partial update keeps working (the "D-partial" note in
 * src/server/crud/resource-route.ts). This route is bespoke and never got that
 * treatment.
 *
 * What is relaxed is ONLY the required-field check, and only for updates. A
 * field that IS sent is validated exactly as it is on create — trimmed, length
 * limited, `currentStatus` still rejected when empty, `task` still required to
 * be a 24-hex id — and a field that is not sent never reaches the update, so
 * Mongo keeps the stored value. POST still uses the full schema.
 */

import { statusTrackerSchema } from "@/features/tasks/schemas";
import { messages } from "@/server/http/messages";

/**
 * The create schema with every field optional.
 *
 * Built once at module scope, as the CRUD factory does, rather than per
 * request.
 */
export const statusTrackerUpdateSchema = statusTrackerSchema.partial();

export type TrackerUpdateResult =
  | { ok: true; id: string; update: Record<string, unknown> }
  | { ok: false; status: number; message: string };

/**
 * Validates a tracker update body.
 *
 * @param body the parsed JSON request body, whatever shape it arrived in
 * @returns the id and the fields to write, or the status and message to send
 */
export function parseTrackerUpdate(body: unknown): TrackerUpdateResult {
  const raw = (body ?? {}) as Record<string, unknown>;

  /*
   * Schema first, then `_id` — the same order the shared factory uses, so a
   * body that is both invalid and missing its id reports the invalid field
   * rather than the id.
   */
  const parsed = statusTrackerUpdateSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, status: 400, message: parsed.error.issues[0]?.message ?? "Invalid request" };
  }

  /*
   * `_id` stays mandatory. It is read from the raw body because the schema
   * does not describe it, so Zod strips it — which is also what keeps it out
   * of the update below.
   *
   * The check is deliberately left as "is it a string", unchanged from before.
   * Tightening it to a 24-hex test would change what a malformed id answers
   * (500 today, via the driver's CastError) and that belongs to the separate
   * identifier-validation decision, not here.
   */
  if (typeof raw._id !== "string") {
    return { ok: false, status: 400, message: messages.errors.missingId };
  }

  /*
   * Only the fields the caller actually sent.
   *
   * Zod omits an absent optional key rather than setting it to undefined, so
   * this filter is belt and braces — but it is what guarantees the promise
   * that an unsent field is left alone, independently of that behaviour.
   */
  const update = Object.fromEntries(Object.entries(parsed.data).filter(([, value]) => value !== undefined));

  return { ok: true, id: raw._id, update };
}
