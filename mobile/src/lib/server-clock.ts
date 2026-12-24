// Copied from the web app's src/lib/server-clock.ts (same estimator; keep the two in step).
/*
 * A server-aligned clock for anything that measures elapsed time.
 *
 * ---------------------------------------------------------------------------
 * Why this exists
 * ---------------------------------------------------------------------------
 *
 * Attendance punches are stamped by the SERVER (`punchStamp()` in
 * src/server/services/attendance.ts), which is deliberate: the stored instant
 * must not depend on whose machine recorded it. The live working-time display
 * then subtracts that stamp from the browser clock — and those are two
 * different clocks.
 *
 * On a PC whose clock is a minute behind the server, `officeIn` lands in the
 * browser's future: `workedMs` clamps a negative span to zero
 * (worked-time.ts), so the timer sits at 00:00:00 until the local clock
 * catches up and then under-reports for the rest of the day by exactly the
 * skew. A PC that is ahead over-reports from the first second. Employees sign
 * in from many machines, so "fix the workstation clock" is not a solution the
 * application can rely on.
 *
 * The fix is to stop trusting the local clock for durations. Every API
 * response already carries a `Date` header — the server's own time — so the
 * offset between the two clocks can be measured from traffic the app is
 * already making, with no extra request, no new endpoint and no dependency.
 *
 * ---------------------------------------------------------------------------
 * How the offset is estimated
 * ---------------------------------------------------------------------------
 *
 * Two things stand in the way of simply doing `serverDate - Date.now()`:
 *
 *  1. **Network latency.** The header is stamped somewhere between the request
 *     leaving and the response arriving, so it is compared against the
 *     MIDPOINT of the round trip rather than against either end. With
 *     symmetric latency that is the unbiased estimator; with asymmetric
 *     latency the error is at most half the round trip, which is why a sample
 *     measured across a slow round trip is discarded rather than used.
 *
 *  2. **Header resolution.** An HTTP date carries whole seconds, truncated, so
 *     the true server instant lies somewhere in [date, date + 1000ms). Half a
 *     second is added back as the expected value; without it the clock reads
 *     systematically ~500ms slow.
 *
 * Samples are then selected, not averaged: the one measured across the
 * fastest round trip wins, because it has the narrowest uncertainty. A later
 * sample replaces it only if it is at least as fast, or if it disagrees by
 * more than the dead band — which is how a genuine change (someone corrects
 * their clock mid-session, or the machine resumes from sleep) is still
 * tracked without letting ordinary jitter move the displayed timer.
 *
 * The dead band is what keeps the timer steady. Sub-second noise is inherent
 * in a whole-second header, and applying it would make the display stutter by
 * a second either way; corrections smaller than the header's own resolution
 * are therefore ignored.
 *
 * Deliberately dependency-free, side-effect-free at import and safe to
 * evaluate on the server, so the same module is used by the dashboard, the
 * attendance register and the tests.
 */

/** A round trip slower than this leaves the estimate too vague to trust. */
const MAX_RTT_MS = 2_000;

/**
 * Corrections smaller than this are noise, not news.
 *
 * Slightly above the header's 1s resolution, so a timer that is already right
 * is never nudged by the truncation alone.
 */
const DEAD_BAND_MS = 1_500;

/** An HTTP date is truncated to the second; the true instant averages this much later. */
const HEADER_RESOLUTION_MS = 500;

/**
 * Beyond a year apart, the input is not a clock difference — it is a bad
 * header, a replayed response or a machine with no date at all. Ignored, so a
 * nonsense value can never move the timer. An ordinary wrong-by-days
 * workstation clock is well inside this and is still corrected.
 */
const MAX_PLAUSIBLE_OFFSET_MS = 365 * 24 * 60 * 60 * 1_000;

type Sample = {
  /** add to a local timestamp to get the server's view of the same instant */
  offsetMs: number;
  /** the round trip this estimate came from; smaller is more certain */
  rttMs: number;
};

let best: Sample | null = null;
let accepted = 0;
let rejected = 0;

/**
 * Offers one measurement, taken from a response that has already been
 * received. Invalid, slow, cached and implausible samples are dropped; the
 * caller does not need to check anything first.
 *
 * @param headerValue the response's `Date` header, or null when absent
 * @param sentAt      `Date.now()` immediately before the request
 * @param receivedAt  `Date.now()` immediately after the response arrived
 * @param cached      true when the response may have been served from a cache,
 *                    in which case its `Date` is the time the cache stored it
 *                    and says nothing about now
 */
export function recordServerDate(
  headerValue: string | null | undefined,
  sentAt: number,
  receivedAt: number,
  cached = false
): void {
  if (cached || !headerValue) {
    rejected += 1;
    return;
  }

  const serverMs = Date.parse(headerValue);
  const rttMs = receivedAt - sentAt;

  // a negative round trip means the local clock moved mid-request; an
  // over-long one means the midpoint says little about either end
  if (!Number.isFinite(serverMs) || !Number.isFinite(rttMs) || rttMs < 0 || rttMs > MAX_RTT_MS) {
    rejected += 1;
    return;
  }

  const clientMidpoint = sentAt + rttMs / 2;
  const offsetMs = serverMs + HEADER_RESOLUTION_MS - clientMidpoint;

  if (Math.abs(offsetMs) > MAX_PLAUSIBLE_OFFSET_MS) {
    rejected += 1;
    return;
  }

  const material = best !== null && Math.abs(offsetMs - best.offsetMs) > DEAD_BAND_MS;
  if (best === null || rttMs <= best.rttMs || material) {
    best = { offsetMs, rttMs };
    accepted += 1;
    return;
  }

  rejected += 1;
}

/** How far ahead of this browser the server is, in ms. 0 until a sample lands. */
export const serverSkewMs = (): number => best?.offsetMs ?? 0;

/**
 * The current instant as the SERVER would stamp it.
 *
 * Use this wherever a duration is measured against a stored timestamp. With no
 * sample yet — first paint, demo mode, a response without the header — it is
 * the local clock, so the display is never worse than it was before.
 */
export const serverNow = (): Date => new Date(Date.now() + serverSkewMs());

/** For the diagnostics panel and for support: what the clock currently knows. */
export const serverClockDebug = () => ({
  skewMs: serverSkewMs(),
  rttMs: best?.rttMs ?? null,
  hasSample: best !== null,
  accepted,
  rejected,
});

/** Test hook: forget every sample. Not used by application code. */
export function __resetServerClock(): void {
  best = null;
  accepted = 0;
  rejected = 0;
}
