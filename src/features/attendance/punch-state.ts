/*
 * Which pause is open, and which punches are already spent.
 *
 * This lives beside `worked-time.ts` and is pure for the same reason: the
 * dashboard card, the punch register and the tests must all answer "is this
 * person on a break?" the same way `workedMs` answers it, because the label
 * and the arithmetic have to agree.
 *
 * They did not. The dashboard card asked `breakIn && (!breakOut || breakIn >
 * breakOut)`, which calls an INVERTED pause open. `workedMs` does the
 * opposite: an inverted interval is clamped to zero and deducts nothing. A
 * record with `breakIn` later than `breakOut` therefore showed "On break"
 * while the working time carried on counting.
 *
 * One rule now, stated once: a pause is open when it has an in-stamp and no
 * out-stamp at all — exactly the case where `workedMs` deducts up to `until`.
 */

import type { BreakSpan, WorkedTimes } from "./worked-time";

/** The punch flags the legacy record carries alongside the stamps. */
export type PunchFlags = {
  buttonDisabledLunchIn?: boolean;
  buttonDisabledLunchOut?: boolean;
  buttonDisabledBreakIn?: boolean;
  buttonDisabledBreakOut?: boolean;
  buttonDisabledOfficeOut?: boolean;
};

/**
 * Why a punch is refused, in the words the API answers with.
 *
 * One definition, used by `punchAvailability` below for the button's tooltip
 * and by `punchSequenceError` in src/server/services/attendance.ts for the 409
 * body. They were the same strings typed twice; a disabled button that explains
 * itself differently from the refusal behind it is how the two drift.
 *
 * `dayClosed` is the exception: it has no server counterpart here, because the
 * route answers a closed day with `messages.attendance.alreadyOut` before the
 * sequence check runs.
 */
export const PUNCH_REFUSALS = {
  officeInFirst: "Punch Office In first",
  lunchStarted: "Lunch has already been started today",
  endBreakFirst: "End the break before starting lunch",
  lunchInFirst: "Punch Lunch In first",
  lunchEnded: "Lunch has already been ended today",
  breakOpen: "End the current break first",
  endLunchFirst: "End lunch before starting a break",
  breakInFirst: "Punch Break In first",
  dayClosed: "The day is closed",
} as const;

/** The punches a signed-in employee takes after Office In, in offer order. */
export const PUNCH_ACTIONS = ["lunchIn", "lunchOut", "breakIn", "breakOut", "officeOut"] as const;

export type PunchActionName = (typeof PUNCH_ACTIONS)[number];

/** Whether one punch may be taken now, and what to say when it may not. */
export type PunchAvailability = { allowed: boolean; reason: string | null };

export type PauseState = {
  /** the day is closed; the worked total is final */
  closed: boolean;
  /** a lunch pause is open — `workedMs` is deducting it up to now */
  onLunch: boolean;
  /** a break pause is open */
  onBreak: boolean;
  /** already punched, so the button must not be offered again */
  lunchInDone: boolean;
  lunchOutDone: boolean;
};

const stamped = (value: string | null | undefined) => typeof value === "string" && value.trim() !== "";

/**
 * Derive the card's state from the record alone.
 *
 * Lunch is taken once: `*Done` is true when either the stamp or the legacy
 * disable flag is set. Breaks have no such limit, so only `onBreak` matters
 * for them; `archiveBreak` keeps the finished one when the next starts.
 */
export function pauseState(record: (WorkedTimes & PunchFlags) | null | undefined): PauseState {
  if (!record) {
    return {
      closed: false,
      onLunch: false,
      onBreak: false,
      lunchInDone: false,
      lunchOutDone: false,
    };
  }

  return {
    closed: Boolean(record.buttonDisabledOfficeOut || stamped(record.officeOut)),
    onLunch: stamped(record.lunchIn) && !stamped(record.lunchOut),
    onBreak: stamped(record.breakIn) && !stamped(record.breakOut),
    lunchInDone: Boolean(record.buttonDisabledLunchIn) || stamped(record.lunchIn),
    lunchOutDone: Boolean(record.buttonDisabledLunchOut) || stamped(record.lunchOut),
  };
}

/**
 * What a Break In must also write when the record already holds a finished
 * break, or null when there is nothing to keep.
 *
 * `breakIn`/`breakOut` always describe the latest break. The finished one
 * moves to `breaks` so its time stays deducted, and `breakOut` is cleared so
 * the new break is open rather than inverted. The server, the optimistic cache
 * patch and the demo API all use this one function.
 *
 * A body that sets `breakOut` too is a correction, not a new break.
 */
export function archiveBreak(record: WorkedTimes, body: Record<string, unknown>) {
  if (typeof body.breakIn !== "string" || !stamped(body.breakIn) || "breakOut" in body) return null;
  if (!stamped(record.breakIn) || !stamped(record.breakOut)) return null;
  const breaks: BreakSpan[] = [...(record.breaks ?? []), { breakIn: record.breakIn, breakOut: record.breakOut }];
  return { breaks, breakOut: null, buttonDisabledBreakOut: false };
}

/**
 * Which punches may be taken on this record, and why not when they may not.
 *
 * Mirrors `punchSequenceError` on the server, field for field and string for
 * string, with one addition: a closed day refuses everything, because the
 * route answers any later punch with 409 "already out".
 *
 * Every action is always answered — the map has the same five keys for a
 * record with no punches, a record on lunch and a closed day alike. That is
 * deliberate: the buttons are rendered from these keys and are DISABLED when
 * `allowed` is false, never dropped. A button that disappears tells the
 * employee nothing about why, and the Lunch In / Break In buttons vanishing
 * mid-day is the reported complaint.
 *
 * `lunchOut` and `breakOut` are allowed only while that pause is actually
 * OPEN — i.e. exactly when `workedMs` is deducting it — so the button that
 * resumes the timer is enabled precisely when the timer is paused. The legacy
 * `buttonDisabled*` flag alone marks an in-punch as spent (`*Done`), but it is
 * never enough to permit an out-punch: an old row carrying the flag without a
 * stamp has no pause to close, and the server would refuse it with
 * "Punch Lunch In first".
 */
export function punchAvailability(
  record: (WorkedTimes & PunchFlags) | null | undefined
): Record<PunchActionName, PunchAvailability> {
  const refuse = (reason: string): PunchAvailability => ({ allowed: false, reason });
  const allow: PunchAvailability = { allowed: true, reason: null };

  // no record, or no Office In on it: nothing to punch against yet
  if (!record || !stamped(record.officeIn)) {
    const blocked = refuse(PUNCH_REFUSALS.officeInFirst);
    return { lunchIn: blocked, lunchOut: blocked, breakIn: blocked, breakOut: blocked, officeOut: blocked };
  }

  const state = pauseState(record);
  /*
   * The in-STAMP, not `*Done`: an out-punch has nothing to close without one,
   * and the server checks the missing in-stamp before the spent out-stamp
   * ("Punch Lunch In first" wins over "Lunch has already been ended today").
   * The same precedence is kept here so the two answer a legacy row — flag
   * set, stamp absent — with the same sentence.
   */
  const lunchStarted = stamped(record.lunchIn);

  if (state.closed) {
    const blocked = refuse(PUNCH_REFUSALS.dayClosed);
    return { lunchIn: blocked, lunchOut: blocked, breakIn: blocked, breakOut: blocked, officeOut: blocked };
  }

  return {
    lunchIn: state.lunchInDone
      ? refuse(PUNCH_REFUSALS.lunchStarted)
      : state.onBreak
        ? refuse(PUNCH_REFUSALS.endBreakFirst)
        : allow,
    lunchOut: state.onLunch
      ? allow
      : refuse(lunchStarted ? PUNCH_REFUSALS.lunchEnded : PUNCH_REFUSALS.lunchInFirst),
    // any number of breaks a day, one at a time
    breakIn: state.onBreak
      ? refuse(PUNCH_REFUSALS.breakOpen)
      : state.onLunch
        ? refuse(PUNCH_REFUSALS.endLunchFirst)
        : allow,
    breakOut: state.onBreak ? allow : refuse(PUNCH_REFUSALS.breakInFirst),
    /*
     * Office Out stays available during a pause, matching the server: leaving
     * at lunch is legitimate, and `workedMs` ends an open pause at the close,
     * so the stored total is right either way.
     */
    officeOut: allow,
  };
}
