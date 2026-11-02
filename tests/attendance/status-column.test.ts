/**
 * Somebody who has punched in is Present, not Absent.
 *
 *   node --import ./tests/auth/lib/alias-hook.mjs --test tests/attendance/status-column.test.ts
 *
 * Offline: one pure function. No database, no network, no rendering.
 *
 * WHAT WENT WRONG
 * The Status column on the today's-attendance table read
 * `row.totalWorkingHours ? "Present" : "Absent"` — the line carried from
 * AllAttendanceByUser.js:252. `totalWorkingHours` is only written at office
 * OUT, so for the whole working day the table listed everybody who was in the
 * office as Absent, on a row that printed their OfficeIn time two columns to
 * the left. The All Attendance screen, reading the stored `status`, said
 * Present for the same record at the same moment.
 */
import assert from "node:assert/strict";
import test, { describe } from "node:test";

import { attendanceStatus } from "@/features/attendance/status.ts";
import type { Attendance } from "@/features/attendance/types.ts";

const row = (fields: Partial<Attendance>): Attendance => ({ _id: "a1", ...fields }) as Attendance;

describe("the day somebody punches in", () => {
  /* The exact record from the report: OfficeIn set, nothing else, stored Present. */
  test("punched in, not yet out — Present", () => {
    assert.equal(attendanceStatus(row({ officeIn: "2026-11-02T12:34:43.000Z", status: "Present" })), "Present");
  });

  test("it no longer waits for the working hours to be written", () => {
    const punchedIn = row({ officeIn: "2026-11-02T12:34:43.000Z", status: "Present", totalWorkingHours: undefined });
    assert.equal(attendanceStatus(punchedIn), "Present", "the old rule said Absent until office out");
  });

  test("punched out, hours written — still Present", () => {
    const done = row({ officeIn: "2026-11-02T04:00:00.000Z", officeOut: "2026-11-02T13:00:00.000Z", totalWorkingHours: "09:00", status: "Present" });
    assert.equal(attendanceStatus(done), "Present");
  });
});

describe("a record nobody punched", () => {
  test("the model's own default is shown", () => {
    assert.equal(attendanceStatus(row({ status: "Absent" })), "Absent");
  });

  test("no stored status and no punch — Absent", () => {
    assert.equal(attendanceStatus(row({})), "Absent");
  });
});

describe("the fallback, for a record that stores no status", () => {
  /*
   * It keys on `officeIn`, not on the hours: punching in is what being present
   * means, and the hours arrive only at the end of the day.
   */
  test("an officeIn with no stored status reads Present", () => {
    assert.equal(attendanceStatus(row({ officeIn: "2026-11-02T04:00:00.000Z" })), "Present");
    assert.equal(attendanceStatus(row({ officeIn: "2026-11-02T04:00:00.000Z", status: "" })), "Present");
    assert.equal(attendanceStatus(row({ officeIn: "2026-11-02T04:00:00.000Z", status: "   " })), "Present");
  });

  test("hours without a punch-in are not what decides it", () => {
    // a hand-entered record with hours but no officeIn still has its stored status honoured
    assert.equal(attendanceStatus(row({ totalWorkingHours: "08:00", status: "Present" })), "Present");
    assert.equal(attendanceStatus(row({ totalWorkingHours: "08:00" })), "Absent");
  });
});

describe("what it refuses to do", () => {
  /*
   * The column reports the record, it does not correct it. A stored value this
   * app never writes is passed through rather than flattened into one of the
   * two words — flattening would turn a half-day into an absence.
   */
  test("an unexpected stored value is shown as stored", () => {
    assert.equal(attendanceStatus(row({ status: "Half Day", officeIn: "2026-11-02T04:00:00.000Z" })), "Half Day");
    assert.equal(attendanceStatus(row({ status: "On Leave" })), "On Leave");
  });

  /*
   * Both screens read the same field now. All Attendance shows `row.status`
   * raw and the API filters on it, so anything stored must survive this
   * unchanged or the table and its own filter would disagree.
   */
  test("a stored status is never rewritten", () => {
    for (const stored of ["Present", "Absent", "absent", "Half Day"]) {
      assert.equal(attendanceStatus(row({ status: stored })), stored);
    }
  });
});
