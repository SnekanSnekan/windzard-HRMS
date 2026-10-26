/*
 * Dashboard pause/resume regression.
 *
 * The dashboard card showed "On break" while the working time kept counting.
 * The label and the arithmetic came from two different rules: the card called
 * a pause open when `breakIn > breakOut`, while `workedMs` clamps an inverted
 * interval to zero and deducts nothing for it. A record with `breakIn` later
 * than `breakOut` — which an admin could create by punching Break In twice,
 * because the card re-offered it and admins bypass the server guard — hit
 * exactly that gap.
 *
 * The invariant these tests hold is therefore not "break pauses the timer"
 * but the stronger one that let the bug through:
 *
 *   the card says a pause is open  <=>  workedMs is actually deducting it
 *
 * Run: node --test tests/attendance/dashboard-pause.test.mjs
 */
import assert from "node:assert/strict";
import test from "node:test";

const { pauseState } = await import("../../src/features/attendance/punch-state.ts");
const { workedMs, formatDuration } = await import("../../src/features/attendance/worked-time.ts");

const MINUTE = 60_000;
const DAY_START = new Date("2026-10-26T09:00:00.000Z").getTime();
/** an ISO stamp `m` minutes after Office In */
const at = (m) => new Date(DAY_START + m * MINUTE).toISOString();
const clock = (m) => new Date(DAY_START + m * MINUTE);

const officeIn = at(0);

/* ------------------------------------------------------------------ *
 * the invariant
 * ------------------------------------------------------------------ */

/**
 * With the day open, the timer must be frozen exactly when the card claims a
 * pause is open, and must advance exactly when it does not.
 */
function assertLabelMatchesClock(record, { label }) {
  const state = pauseState(record);
  const paused = state.onLunch || state.onBreak;

  const early = workedMs(record, clock(300));
  const later = workedMs(record, clock(310));

  if (paused) {
    assert.equal(early, later, `${label}: card says paused, but the timer moved ${formatDuration(early)} -> ${formatDuration(later)}`);
  } else {
    assert.ok(later > early, `${label}: card says running, but the timer is stuck at ${formatDuration(early)}`);
  }
  return state;
}

/* ------------------------------------------------------------------ *
 * the ordinary day, one punch at a time
 * ------------------------------------------------------------------ */

test("Office In alone: running, no pause claimed", () => {
  const state = assertLabelMatchesClock({ officeIn }, { label: "office in" });
  assert.equal(state.onLunch, false);
  assert.equal(state.onBreak, false);
  assert.equal(state.closed, false);
});

test("Lunch In freezes the timer and the card says so", () => {
  const record = { officeIn, lunchIn: at(180) };
  const state = assertLabelMatchesClock(record, { label: "lunch open" });
  assert.equal(state.onLunch, true);
  assert.equal(state.onBreak, false);
  // frozen at the three hours worked before lunch began
  assert.equal(formatDuration(workedMs(record, clock(300))), "03:00:00");
  assert.equal(formatDuration(workedMs(record, clock(310))), "03:00:00");
});

test("Lunch Out resumes from the frozen value, it does not reset", () => {
  const record = { officeIn, lunchIn: at(180), lunchOut: at(210) };
  const state = assertLabelMatchesClock(record, { label: "lunch closed" });
  assert.equal(state.onLunch, false);
  assert.equal(formatDuration(workedMs(record, clock(210))), "03:00:00", "resumes AT the paused value");
  assert.equal(formatDuration(workedMs(record, clock(240))), "03:30:00", "and carries on from there");
});

test("Break In freezes the timer and the card says so", () => {
  const record = { officeIn, lunchIn: at(180), lunchOut: at(210), breakIn: at(240) };
  const state = assertLabelMatchesClock(record, { label: "break open" });
  assert.equal(state.onBreak, true);
  assert.equal(state.onLunch, false);
  assert.equal(formatDuration(workedMs(record, clock(300))), "03:30:00");
  assert.equal(formatDuration(workedMs(record, clock(310))), "03:30:00");
});

test("Break Out resumes from the frozen value", () => {
  const record = { officeIn, lunchIn: at(180), lunchOut: at(210), breakIn: at(240), breakOut: at(255) };
  const state = assertLabelMatchesClock(record, { label: "break closed" });
  assert.equal(state.onBreak, false);
  assert.equal(formatDuration(workedMs(record, clock(255))), "03:30:00", "resumes AT the paused value");
  assert.equal(formatDuration(workedMs(record, clock(315))), "04:30:00");
});

/* ------------------------------------------------------------------ *
 * lunch and break are independent
 * ------------------------------------------------------------------ */

test("Break In pauses on a day with no lunch at all", () => {
  const record = { officeIn, breakIn: at(120) };
  const state = assertLabelMatchesClock(record, { label: "break, never lunched" });
  assert.equal(state.onBreak, true);
  assert.equal(state.onLunch, false);
  assert.equal(formatDuration(workedMs(record, clock(300))), "02:00:00");
});

test("Lunch In pauses on a day whose break is already finished", () => {
  const record = { officeIn, breakIn: at(60), breakOut: at(75), lunchIn: at(180) };
  const state = assertLabelMatchesClock(record, { label: "lunch after break" });
  assert.equal(state.onLunch, true);
  assert.equal(state.onBreak, false);
  // three hours in, minus the fifteen-minute break
  assert.equal(formatDuration(workedMs(record, clock(300))), "02:45:00");
});

/* ------------------------------------------------------------------ *
 * the reported bug
 * ------------------------------------------------------------------ */

test('an inverted break does NOT read as "On break" — the label follows the arithmetic', () => {
  // what a second Break In produced: breakIn overwritten to a later stamp,
  // breakOut left behind it
  const record = { officeIn, breakIn: at(240), breakOut: at(120) };
  const state = assertLabelMatchesClock(record, { label: "inverted break" });
  assert.equal(state.onBreak, false, 'the card must not claim "On break" for a pause workedMs ignores');
  assert.equal(formatDuration(workedMs(record, clock(300))), "05:00:00", "the inverted interval contributes zero");
});

test("an inverted lunch behaves the same way", () => {
  const record = { officeIn, lunchIn: at(240), lunchOut: at(120) };
  const state = assertLabelMatchesClock(record, { label: "inverted lunch" });
  assert.equal(state.onLunch, false);
  assert.equal(formatDuration(workedMs(record, clock(300))), "05:00:00");
});

test("Break In is offered once, so the card cannot create an inverted pause", () => {
  const fresh = pauseState({ officeIn });
  assert.equal(fresh.breakInDone, false, "a fresh day offers Break In");

  const onBreak = pauseState({ officeIn, breakIn: at(60) });
  assert.equal(onBreak.breakInDone, true);
  assert.equal(onBreak.breakOutDone, false, "Break Out is what comes next");

  const afterBreak = pauseState({ officeIn, breakIn: at(60), breakOut: at(75) });
  assert.equal(afterBreak.breakInDone, true, "Break In must NOT be offered again");
  assert.equal(afterBreak.breakOutDone, true);
});

test("lunch is offered once, as it always was", () => {
  const afterLunch = pauseState({ officeIn, lunchIn: at(180), lunchOut: at(210) });
  assert.equal(afterLunch.lunchInDone, true);
  assert.equal(afterLunch.lunchOutDone, true);
});

/* ------------------------------------------------------------------ *
 * closing the day, and legacy rows
 * ------------------------------------------------------------------ */

test("Office Out freezes the day permanently", () => {
  const record = { officeIn, lunchIn: at(180), lunchOut: at(210), breakIn: at(240), breakOut: at(255), officeOut: at(480) };
  const state = pauseState(record);
  assert.equal(state.closed, true);
  assert.equal(state.onLunch, false);
  assert.equal(state.onBreak, false);

  const total = formatDuration(workedMs(record, clock(480)));
  assert.equal(total, "07:15:00", "eight hours less a 30-minute lunch and a 15-minute break");
  assert.equal(formatDuration(workedMs(record, clock(1440))), total, "still the same a day later");
});

test("Office Out while a break is still open closes the pause at the stamp", () => {
  const record = { officeIn, breakIn: at(240), officeOut: at(300) };
  const state = pauseState(record);
  assert.equal(state.closed, true);
  assert.equal(formatDuration(workedMs(record, clock(900))), "04:00:00", "the open break is deducted to Office Out, not to now");
});

test("the legacy disable flags alone mark a punch as spent", () => {
  // older rows carry the flags without the stamps
  const state = pauseState({
    officeIn,
    buttonDisabledLunchIn: true,
    buttonDisabledLunchOut: true,
    buttonDisabledBreakIn: true,
    buttonDisabledBreakOut: true,
  });
  assert.equal(state.lunchInDone, true);
  assert.equal(state.breakInDone, true);
  assert.equal(state.breakOutDone, true);
  assert.equal(state.onLunch, false, "no stamp means no pause to deduct");
  assert.equal(state.onBreak, false);
});

test("buttonDisabledOfficeOut closes the day even without a stamp", () => {
  assert.equal(pauseState({ officeIn, buttonDisabledOfficeOut: true }).closed, true);
});

test("no record at all: nothing is open and nothing is spent", () => {
  const state = pauseState(null);
  assert.equal(state.closed, false);
  assert.equal(state.onLunch, false);
  assert.equal(state.onBreak, false);
  assert.equal(state.breakInDone, false);
});

test("an empty-string stamp is not a punch", () => {
  // Mongoose defaults these to null, but a blank string has shown up in old rows
  const state = pauseState({ officeIn, breakIn: at(60), breakOut: "   " });
  assert.equal(state.onBreak, true, "a blank breakOut leaves the break open");
  assert.equal(state.breakOutDone, false, "and Break Out is still the punch to offer");
});
