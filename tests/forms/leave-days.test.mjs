/**
 * "How Many Days" must not change the shape of a leave request.
 *
 *   node --import ./tests/auth/lib/alias-hook.mjs --test tests/forms/leave-days.test.mjs
 *
 * Offline: two pure functions. No database, no network.
 *
 * The point of these cases is compatibility, not the dropdown. The same
 * collection is read by the old app and by the old database, whose model is
 * exactly `requestedBy, startDate, endDate, reason, approvalStatus,
 * approvalRemarks, approvedBy`. Two things would break that:
 *
 *   - sending `howManyDays`, a key the old app never writes;
 *   - omitting `endDate`, which the old app reads unconditionally and which
 *     `leaveRequestSchema` marks required.
 *
 * So the dropdown hides a field without either happening, and that is what is
 * asserted here.
 */
import assert from "node:assert/strict";
import test, { describe } from "node:test";

import { HOW_MANY_DAYS, MANY_DAYS, ONE_DAY, howManyDaysOf, legacyEntries } from "@/features/leave-requests/days.ts";

/** Exactly the keys the legacy model carries, minus the server-set ones. */
const LEGACY_KEYS = ["startDate", "endDate", "reason", "approvalStatus", "approvalRemarks"];

const body = (values) => Object.fromEntries(legacyEntries(values));

describe("the request body keeps the legacy shape", () => {
  test("howManyDays never reaches the body", () => {
    for (const choice of [ONE_DAY, MANY_DAYS, ""]) {
      const out = body({
        [HOW_MANY_DAYS]: choice,
        startDate: "2026-11-02T09:00",
        endDate: "2026-11-04T18:00",
        reason: "Family",
      });
      assert.ok(!(HOW_MANY_DAYS in out), `howManyDays leaked for choice ${JSON.stringify(choice)}`);
    }
  });

  test("no key outside the legacy model is introduced", () => {
    const out = body({
      [HOW_MANY_DAYS]: ONE_DAY,
      startDate: "2026-11-02T09:00",
      reason: "Family",
      approvalStatus: "",
      approvalRemarks: "",
    });
    for (const key of Object.keys(out)) {
      assert.ok(LEGACY_KEYS.includes(key), `${key} is not a field the old app writes`);
    }
  });
});

describe("a single day still sends an end date", () => {
  test("endDate is filled from startDate when End Date was hidden", () => {
    // End Date is hidden for one day, so resource-form does not submit it at all
    const out = body({ [HOW_MANY_DAYS]: ONE_DAY, startDate: "2026-11-02T09:00", reason: "Medical" });
    assert.equal(out.endDate, "2026-11-02T09:00", "the old app reads endDate unconditionally");
    assert.equal(out.startDate, "2026-11-02T09:00");
  });

  test("a stale endDate is replaced, not kept", () => {
    // switching an existing multi-day request to one day
    const out = body({
      [HOW_MANY_DAYS]: ONE_DAY,
      startDate: "2026-11-02T09:00",
      endDate: "2026-11-09T18:00",
      reason: "Medical",
    });
    assert.equal(out.endDate, "2026-11-02T09:00", "the old range must not survive the switch");
  });

  test("more than one day keeps the end date the person entered", () => {
    const out = body({
      [HOW_MANY_DAYS]: MANY_DAYS,
      startDate: "2026-11-02T09:00",
      endDate: "2026-11-04T18:00",
      reason: "Travel",
    });
    assert.equal(out.endDate, "2026-11-04T18:00");
  });

  test("no choice made behaves as more than one day", () => {
    const out = body({ startDate: "2026-11-02T09:00", endDate: "2026-11-04T18:00", reason: "Travel" });
    assert.equal(out.endDate, "2026-11-04T18:00", "an unset dropdown must not rewrite the dates");
  });
});

describe("opening an existing request picks the right option", () => {
  test("the same calendar day reads as one day, whatever the times", () => {
    assert.equal(howManyDaysOf("2026-11-02T09:00", "2026-11-02T18:30"), ONE_DAY);
    assert.equal(howManyDaysOf("2026-11-02T00:00", "2026-11-02T23:59"), ONE_DAY);
  });

  test("different days read as more than one day", () => {
    assert.equal(howManyDaysOf("2026-11-02T09:00", "2026-11-03T09:00"), MANY_DAYS);
    assert.equal(howManyDaysOf("2026-11-02T09:00", "2026-12-02T09:00"), MANY_DAYS);
  });

  /*
   * The legacy model declares `endDate` with `default: null`, so rows with no
   * end date exist. Reading one as "more than one day" would open the form
   * with End Date empty and required, and the row could not be saved again.
   */
  test("a legacy row with no end date reads as one day, so it stays saveable", () => {
    assert.equal(howManyDaysOf("2026-11-02T09:00", ""), ONE_DAY);

    const out = body({ [HOW_MANY_DAYS]: ONE_DAY, startDate: "2026-11-02T09:00", endDate: "", reason: "nil" });
    assert.equal(out.endDate, "2026-11-02T09:00", "saving such a row fills the gap rather than failing");
  });
});
