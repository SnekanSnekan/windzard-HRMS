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

import type { WorkedTimes } from "./worked-time";

/** The punch flags the legacy record carries alongside the stamps. */
export type PunchFlags = {
  buttonDisabledLunchIn?: boolean;
  buttonDisabledLunchOut?: boolean;
  buttonDisabledBreakIn?: boolean;
  buttonDisabledBreakOut?: boolean;
  buttonDisabledOfficeOut?: boolean;
};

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
  breakInDone: boolean;
  breakOutDone: boolean;
};

const stamped = (value: string | null | undefined) => typeof value === "string" && value.trim() !== "";

/**
 * Derive the card's state from the record alone.
 *
 * `*Done` is true when either the stamp or the legacy disable flag is set, so
 * a punch is offered at most once. Offering Break In a second time is what
 * produced the inverted pause above: the server refuses the repeat for an
 * employee, but an admin bypasses that guard, so the second stamp landed and
 * overwrote the first.
 */
export function pauseState(record: (WorkedTimes & PunchFlags) | null | undefined): PauseState {
  if (!record) {
    return {
      closed: false,
      onLunch: false,
      onBreak: false,
      lunchInDone: false,
      lunchOutDone: false,
      breakInDone: false,
      breakOutDone: false,
    };
  }

  return {
    closed: Boolean(record.buttonDisabledOfficeOut || stamped(record.officeOut)),
    onLunch: stamped(record.lunchIn) && !stamped(record.lunchOut),
    onBreak: stamped(record.breakIn) && !stamped(record.breakOut),
    lunchInDone: Boolean(record.buttonDisabledLunchIn) || stamped(record.lunchIn),
    lunchOutDone: Boolean(record.buttonDisabledLunchOut) || stamped(record.lunchOut),
    breakInDone: Boolean(record.buttonDisabledBreakIn) || stamped(record.breakIn),
    breakOutDone: Boolean(record.buttonDisabledBreakOut) || stamped(record.breakOut),
  };
}
