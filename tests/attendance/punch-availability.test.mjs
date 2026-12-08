/*
 * Punch buttons: always offered, disabled when not allowed.
 *
 * The reported complaint was that Lunch In and Break In disappear. The
 * dashboard card built its button list out of what was still PENDING, so a
 * punch that had been taken was dropped from the list, both lunch buttons
 * vanished once lunch was over, and after Office Out the list was empty and
 * the card rendered no punch buttons at all.
 *
 * The invariant these tests hold is therefore about the SHAPE of the answer as
 * much as its content:
 *
 *   every action is always answered  —  the five keys exist in every state
 *   allowed === the server would accept it  —  same rule, same words
 *   not allowed  =>  a reason to show, never a missing button
 *
 * and, for the timer:
 *
 *   the punch that resumes the clock is enabled exactly while it is paused
 *
 * Run: node --test tests/attendance/punch-availability.test.mjs
 */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const { PUNCH_ACTIONS, PUNCH_REFUSALS, archiveBreak, pauseState, punchAvailability } = await import(
  "../../src/features/attendance/punch-state.ts"
);
const { workedMs, formatDuration } = await import("../../src/features/attendance/worked-time.ts");

const MINUTE = 60_000;
const DAY_START = new Date("2026-10-26T09:00:00.000Z").getTime();
const at = (m) => new Date(DAY_START + m * MINUTE).toISOString();
const clock = (m) => new Date(DAY_START + m * MINUTE);

const officeIn = at(0);

/** Every state the card and the register can be in, as records. */
const DAYS = {
  "no record": null,
  "no office in": {},
  "just punched in": { officeIn },
  "on lunch": { officeIn, lunchIn: at(180) },
  "lunch over": { officeIn, lunchIn: at(180), lunchOut: at(210) },
  "on break": { officeIn, lunchIn: at(180), lunchOut: at(210), breakIn: at(240) },
  "break over": { officeIn, lunchIn: at(180), lunchOut: at(210), breakIn: at(240), breakOut: at(255) },
  "on break, never lunched": { officeIn, breakIn: at(60) },
  closed: { officeIn, lunchIn: at(180), lunchOut: at(210), officeOut: at(480) },
  "closed by flag alone": { officeIn, buttonDisabledOfficeOut: true },
  "legacy flags, no stamps": {
    officeIn,
    buttonDisabledLunchIn: true,
    buttonDisabledLunchOut: true,
    buttonDisabledBreakIn: true,
    buttonDisabledBreakOut: true,
  },
};

/* ------------------------------------------------------------------ *
 * requirements 1-3: always visible, never hidden, disabled instead
 * ------------------------------------------------------------------ */

test("every action is answered in every state — nothing is ever dropped", () => {
  for (const [label, record] of Object.entries(DAYS)) {
    const availability = punchAvailability(record);
    assert.deepEqual(
      Object.keys(availability).sort(),
      [...PUNCH_ACTIONS].sort(),
      `${label}: the button list must hold all five actions, not only the pending ones`
    );
  }
});

test("Lunch In and Break In are answered even once spent, or the day is closed", () => {
  for (const [label, record] of Object.entries(DAYS)) {
    const availability = punchAvailability(record);
    for (const action of ["lunchIn", "breakIn"]) {
      assert.ok(availability[action], `${label}: ${action} must still be offered as a (disabled) button`);
    }
  }
});

test("a disabled action always carries a reason to display", () => {
  for (const [label, record] of Object.entries(DAYS)) {
    for (const [action, state] of Object.entries(punchAvailability(record))) {
      if (state.allowed) {
        assert.equal(state.reason, null, `${label}: ${action} is allowed, so it needs no reason`);
      } else {
        assert.ok(
          typeof state.reason === "string" && state.reason.length > 0,
          `${label}: ${action} is disabled with nothing to tell the employee`
        );
      }
    }
  }
});

/* ------------------------------------------------------------------ *
 * requirement 8: no duplicates, no overlapping states
 * ------------------------------------------------------------------ */

test("a fresh day offers Lunch In and Break In, and neither out-punch", () => {
  const availability = punchAvailability({ officeIn });
  assert.equal(availability.lunchIn.allowed, true);
  assert.equal(availability.breakIn.allowed, true);
  assert.equal(availability.lunchOut.allowed, false);
  assert.equal(availability.lunchOut.reason, PUNCH_REFUSALS.lunchInFirst);
  assert.equal(availability.breakOut.allowed, false);
  assert.equal(availability.breakOut.reason, PUNCH_REFUSALS.breakInFirst);
});

test("Lunch In cannot be punched twice", () => {
  const onLunch = punchAvailability(DAYS["on lunch"]);
  assert.equal(onLunch.lunchIn.allowed, false);
  assert.equal(onLunch.lunchIn.reason, PUNCH_REFUSALS.lunchStarted);

  const after = punchAvailability(DAYS["lunch over"]);
  assert.equal(after.lunchIn.allowed, false, "and not again after lunch is over");
  assert.equal(after.lunchOut.allowed, false);
  assert.equal(after.lunchOut.reason, PUNCH_REFUSALS.lunchEnded);
});

test("Break In is refused during a break and offered again after it", () => {
  const onBreak = punchAvailability(DAYS["on break"]);
  assert.equal(onBreak.breakIn.allowed, false);
  assert.equal(onBreak.breakIn.reason, PUNCH_REFUSALS.breakOpen);

  const after = punchAvailability(DAYS["break over"]);
  assert.equal(after.breakIn.allowed, true, "breaks are not limited to one a day");
  assert.equal(after.breakOut.allowed, false);
  assert.equal(after.breakOut.reason, PUNCH_REFUSALS.breakInFirst);
});

test("three breaks in a day: each one pauses the timer and all are deducted", () => {
  const take = (record, body) => ({ ...record, ...body, ...archiveBreak(record, body) });
  let day = { officeIn };
  for (const [from, to] of [[60, 70], [120, 140], [200, 230]]) {
    assert.equal(punchAvailability(day).breakIn.allowed, true);
    day = take(day, { breakIn: at(from) });
    assert.equal(pauseState(day).onBreak, true, "the new break is open, not inverted");
    assert.equal(workedMs(day, clock(from)), workedMs(day, clock(from + 5)), "and the timer is frozen");
    day = take(day, { breakOut: at(to) });
    assert.equal(pauseState(day).onBreak, false);
  }
  assert.equal(day.breaks.length, 2, "two earlier breaks kept, the third is the latest");
  // five hours less 10 + 20 + 30 minutes
  assert.equal(formatDuration(workedMs(day, clock(300))), "04:00:00");
});

test("archiveBreak leaves first breaks, open breaks and corrections alone", () => {
  assert.equal(archiveBreak({ officeIn }, { breakIn: at(60) }), null);
  assert.equal(archiveBreak({ officeIn, breakIn: at(60) }, { breakIn: at(70) }), null);
  assert.equal(archiveBreak(DAYS["break over"], { breakIn: at(300), breakOut: at(310) }), null);
  assert.equal(archiveBreak(DAYS["break over"], { lunchIn: at(300) }), null);
});

test("lunch and break cannot overlap", () => {
  const onLunch = punchAvailability(DAYS["on lunch"]);
  assert.equal(onLunch.breakIn.allowed, false, "no break may start inside an open lunch");
  assert.equal(onLunch.breakIn.reason, PUNCH_REFUSALS.endLunchFirst);
  assert.equal(onLunch.lunchOut.allowed, true, "ending lunch is what is offered instead");

  const onBreak = punchAvailability(DAYS["on break, never lunched"]);
  assert.equal(onBreak.lunchIn.allowed, false, "and no lunch may start inside an open break");
  assert.equal(onBreak.lunchIn.reason, PUNCH_REFUSALS.endBreakFirst);
  assert.equal(onBreak.breakOut.allowed, true);
});

test("nothing may be punched before Office In", () => {
  for (const label of ["no record", "no office in"]) {
    const availability = punchAvailability(DAYS[label]);
    for (const action of PUNCH_ACTIONS) {
      assert.equal(availability[action].allowed, false, `${label}: ${action} must be refused`);
      assert.equal(availability[action].reason, PUNCH_REFUSALS.officeInFirst);
    }
  }
});

test("a legacy row carrying only the disable flags cannot close a pause that was never opened", () => {
  const availability = punchAvailability(DAYS["legacy flags, no stamps"]);
  assert.equal(availability.lunchIn.allowed, false, "the flag marks the in-punch spent");
  assert.equal(
    availability.lunchOut.allowed,
    false,
    "and the out-punch stays shut: there is no stamp to close, and the server answers the same"
  );
  assert.equal(availability.lunchOut.reason, PUNCH_REFUSALS.lunchInFirst);
  assert.equal(availability.breakOut.allowed, false);
  assert.equal(availability.breakOut.reason, PUNCH_REFUSALS.breakInFirst);
});

/* ------------------------------------------------------------------ *
 * requirement 7: Office Out stops everything
 * ------------------------------------------------------------------ */

test("Office Out is available during a pause — leaving at lunch is legitimate", () => {
  assert.equal(punchAvailability(DAYS["on lunch"]).officeOut.allowed, true);
  assert.equal(punchAvailability(DAYS["on break"]).officeOut.allowed, true);
});

test("a closed day refuses every punch, including Office Out itself", () => {
  for (const label of ["closed", "closed by flag alone"]) {
    const availability = punchAvailability(DAYS[label]);
    for (const action of PUNCH_ACTIONS) {
      assert.equal(availability[action].allowed, false, `${label}: ${action} must be refused`);
      assert.equal(availability[action].reason, PUNCH_REFUSALS.dayClosed);
    }
  }
});

test("Office Out stops the timer for good", () => {
  const record = DAYS.closed;
  assert.equal(pauseState(record).closed, true);
  const total = formatDuration(workedMs(record, clock(480)));
  assert.equal(total, "07:30:00", "eight hours less the 30-minute lunch");
  assert.equal(formatDuration(workedMs(record, clock(600))), total, "two hours later, unchanged");
  assert.equal(formatDuration(workedMs(record, clock(1440))), total, "a day later, unchanged");
});

/* ------------------------------------------------------------------ *
 * requirements 4-6: the pause bites on the click, and resumes
 * ------------------------------------------------------------------ */

/**
 * What the optimistic cache patch does (use-attendance.ts `patchCachedPunch`):
 * the clicked field is written onto the record with the click's own stamp,
 * before the request is sent. The timer reads the record, so this is what makes
 * it pause on the click rather than on the response.
 */
const punchNow = (record, field, minute) => ({ ...record, [field]: at(minute) });

test("Lunch In pauses the working timer on the click, not on the response", () => {
  const before = { officeIn };
  const CLICK = 180;

  // the clock was running right up to the click
  assert.equal(formatDuration(workedMs(before, clock(CLICK))), "03:00:00");

  const patched = punchNow(before, "lunchIn", CLICK);
  assert.equal(punchAvailability(patched).lunchIn.allowed, false, "and the button disables itself at once");
  assert.equal(punchAvailability(patched).lunchOut.allowed, true, "Lunch Out is what is offered now");

  // a round trip of any length changes nothing: the figure is frozen
  assert.equal(formatDuration(workedMs(patched, clock(CLICK))), "03:00:00");
  assert.equal(formatDuration(workedMs(patched, clock(CLICK + 1))), "03:00:00", "one minute of latency");
  assert.equal(formatDuration(workedMs(patched, clock(CLICK + 45))), "03:00:00", "and 45 minutes of lunch");
});

test("Break In pauses on the click too", () => {
  const before = { officeIn, lunchIn: at(180), lunchOut: at(210) };
  const CLICK = 240;
  assert.equal(formatDuration(workedMs(before, clock(CLICK))), "03:30:00");

  const patched = punchNow(before, "breakIn", CLICK);
  assert.equal(punchAvailability(patched).breakIn.allowed, false);
  assert.equal(punchAvailability(patched).breakOut.allowed, true);
  assert.equal(formatDuration(workedMs(patched, clock(CLICK + 15))), "03:30:00", "break time is not worked time");
});

test("Lunch Out and Break Out resume from the frozen value", () => {
  const onLunch = { officeIn, lunchIn: at(180) };
  const resumed = punchNow(onLunch, "lunchOut", 225);
  assert.equal(formatDuration(workedMs(resumed, clock(225))), "03:00:00", "resumes AT the paused value");
  assert.equal(formatDuration(workedMs(resumed, clock(285))), "04:00:00", "and carries on from there");

  const onBreak = { ...resumed, breakIn: at(300) };
  const back = punchNow(onBreak, "breakOut", 315);
  // 315 minutes in, less the 45-minute lunch and the 15-minute break
  assert.equal(formatDuration(workedMs(back, clock(315))), "04:15:00", "resumes AT the paused value");
  assert.equal(formatDuration(workedMs(back, clock(375))), "05:15:00", "and carries on from there");
});

test("Office Out stops the timer on the click", () => {
  const open = { officeIn, lunchIn: at(180), lunchOut: at(210) };
  const CLICK = 480;
  const closed = punchNow(open, "officeOut", CLICK);
  assert.equal(pauseState(closed).closed, true, "the day reads closed immediately");
  const total = formatDuration(workedMs(closed, clock(CLICK)));
  assert.equal(total, "07:30:00");
  assert.equal(formatDuration(workedMs(closed, clock(CLICK + 120))), total, "and does not drift while the write is in flight");
});

test("neither pause is paid, whichever order they are taken in", () => {
  const lunchFirst = { officeIn, lunchIn: at(120), lunchOut: at(150), breakIn: at(300), breakOut: at(315), officeOut: at(480) };
  const breakFirst = { officeIn, breakIn: at(60), breakOut: at(75), lunchIn: at(300), lunchOut: at(330), officeOut: at(480) };
  // eight hours, less 30 minutes of lunch and 15 of break
  assert.equal(formatDuration(workedMs(lunchFirst, clock(480))), "07:15:00");
  assert.equal(formatDuration(workedMs(breakFirst, clock(480))), "07:15:00");
});

/* ------------------------------------------------------------------ *
 * the UI and the server must refuse in the same words
 * ------------------------------------------------------------------ */

test("the refusal wording is frozen — these strings go out in the 409 body", () => {
  /*
   * Moving them into a constant must not reword them: `punchSequenceError`
   * returns these verbatim as the API's 409 message, so they are contract, not
   * copy. Written out here rather than compared to the constant itself, which
   * would pass whatever the constant happened to say.
   */
  assert.deepEqual(
    { ...PUNCH_REFUSALS },
    {
      officeInFirst: "Punch Office In first",
      lunchStarted: "Lunch has already been started today",
      endBreakFirst: "End the break before starting lunch",
      lunchInFirst: "Punch Lunch In first",
      lunchEnded: "Lunch has already been ended today",
      breakOpen: "End the current break first",
      endLunchFirst: "End lunch before starting a break",
      breakInFirst: "Punch Break In first",
      // UI only: the route answers a closed day with messages.attendance.alreadyOut
      dayClosed: "The day is closed",
    }
  );
});

test("the server's punch-sequence guard uses the shared refusal strings, not its own copies", async () => {
  const source = await readFile(new URL("../../src/server/services/attendance.ts", import.meta.url), "utf8");

  assert.match(source, /import \{ PUNCH_REFUSALS \} from "@\/features\/attendance\/punch-state"/);

  // every refusal the UI can show must come from that one constant; a literal
  // left behind in the route is exactly how the tooltip and the 409 drifted
  for (const [name, text] of Object.entries(PUNCH_REFUSALS)) {
    if (name === "dayClosed") continue; // the route answers a closed day earlier, with messages.attendance.alreadyOut
    assert.ok(
      !source.includes(`"${text}"`),
      `src/server/services/attendance.ts still hardcodes "${text}" instead of PUNCH_REFUSALS.${name}`
    );
    assert.match(source, new RegExp(`PUNCH_REFUSALS\\.${name}\\b`), `the server never returns PUNCH_REFUSALS.${name}`);
  }
});
