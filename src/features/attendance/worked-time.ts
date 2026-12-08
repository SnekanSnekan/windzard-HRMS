/*
 * Net worked time, in one pure module.
 *
 * Deliberately free of React, React Query and anything client-only, so the
 * SAME function can be used by:
 *
 *   the UI        src/queries/dashboard.ts re-exports it
 *   the server    src/server/services/attendance.ts closes a day with it
 *   the tests     tests/attendance/verify-timer.mjs imports it directly
 *
 * The test used to carry its own copy of this arithmetic. That copy deducted
 * lunch only, so it could not have caught break time being paid as work — and
 * it silently drifted from the real implementation. There is now one
 * definition, and the test exercises it rather than a lookalike.
 */

/** A finished break, kept when a later one starts. */
export type BreakSpan = { breakIn?: string | null; breakOut?: string | null };

/** Just the stamps the calculation needs; AttendanceRecord satisfies this. */
export type WorkedTimes = {
  officeIn?: string | null;
  officeOut?: string | null;
  lunchIn?: string | null;
  lunchOut?: string | null;
  /** the LATEST break of the day; earlier ones are in `breaks` */
  breakIn?: string | null;
  breakOut?: string | null;
  breaks?: BreakSpan[] | null;
};

/**
 * Net time worked in ms: office in up to `until` (office out, or now), minus
 * every pause.
 *
 * Lunch and break are both pauses and both deduct. Break used to be ignored
 * entirely, so Break In did not stop the clock.
 *
 * An OPEN pause (punched in, not yet out) is counted up to `until`, which is
 * what makes the displayed timer freeze the instant Lunch In or Break In is
 * punched and resume from the same value on Lunch Out / Break Out — no counter
 * is held in component state, so a refresh mid-pause shows the same figure.
 *
 * Each pause is clamped into the worked span, so a stamp outside it — or an
 * INVERTED one, where an admin correction left `lunchOut` before `lunchIn` —
 * contributes zero rather than subtracting or adding time that was never
 * worked.
 */
export function workedMs(record: WorkedTimes, until: Date): number {
  if (!record.officeIn) return 0;

  const startedAt = new Date(record.officeIn).getTime();
  const endAt = (record.officeOut ? new Date(record.officeOut) : until).getTime();
  if (!Number.isFinite(startedAt) || !Number.isFinite(endAt)) return 0;

  let ms = endAt - startedAt;

  const pauses: Array<[string | null | undefined, string | null | undefined]> = [
    [record.lunchIn, record.lunchOut],
    ...(record.breaks ?? []).map((span): [string | null | undefined, string | null | undefined] => [span.breakIn, span.breakOut]),
    [record.breakIn, record.breakOut],
  ];

  for (const [pausedAt, resumedAt] of pauses) {
    if (!pausedAt) continue;
    const from = new Date(pausedAt).getTime();
    if (!Number.isFinite(from)) continue;
    const to = resumedAt ? new Date(resumedAt).getTime() : endAt;
    if (!Number.isFinite(to)) continue;
    ms -= Math.max(0, Math.min(to, endAt) - Math.max(from, startedAt));
  }

  return Math.max(0, ms);
}

/** HH:MM:SS — the format `totalWorkingHours` has always stored. */
export function formatDuration(ms: number): string {
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${pad(Math.floor(ms / 3_600_000))}:${pad(Math.floor((ms % 3_600_000) / 60_000))}:${pad(
    Math.floor((ms % 60_000) / 1000)
  )}`;
}
