/*
 * The one instant that splits the data between the two stores
 * (MONGO-POSTGRES-HYBRID-DB-PLAN.md §1).
 *
 *   createdAt <  DB_CUTOVER_AT  → MongoDB    (legacy)
 *   createdAt >= DB_CUTOVER_AT  → PostgreSQL (current)
 *
 * Set it to midnight in APP_TIME_ZONE (e.g. 2027-01-01T00:00:00+05:30) so no
 * working day is split across the two stores.
 *
 * Hybrid mode is ON only when BOTH `DATABASE_URL` and a valid `DB_CUTOVER_AT`
 * are set. Without them every repository is Mongo-only, exactly as before —
 * removing the variable is the rollback.
 *
 * Dependency-free on purpose, so the window arithmetic can be unit tested.
 */

/** A half-open window `[from, to)`; a missing bound is open. */
export type Window = { from?: Date; to?: Date };

let warned = false;

/** The cutover instant, or null when unset or unparseable (hybrid off). */
export function cutoverAt(): Date | null {
  const raw = process.env.DB_CUTOVER_AT?.trim();
  if (!raw) return null;
  const at = new Date(raw);
  if (Number.isNaN(at.getTime())) {
    if (!warned) console.error(`DB_CUTOVER_AT is not a valid date: "${raw}" — running Mongo-only`);
    warned = true;
    return null;
  }
  return at;
}

export const hybridEnabled = () => Boolean(process.env.DATABASE_URL) && cutoverAt() !== null;

/**
 * Which part of `window` each store holds. A side is null when the window does
 * not reach it, so that store is not queried at all.
 */
export function splitWindow(window: Window | undefined, cutover: Date) {
  const from = window?.from;
  const to = window?.to;
  const legacyReached = !from || from < cutover;
  const currentReached = !to || to > cutover;
  return {
    legacy: legacyReached ? { ...(from ? { from } : {}), to: to && to < cutover ? to : cutover } : null,
    current: currentReached ? { from: from && from > cutover ? from : cutover, ...(to ? { to } : {}) } : null,
  } as { legacy: Window | null; current: Window | null };
}
