/**
 * An admin must be able to reject a payslip request, not only approve one.
 *
 *   node --import ./tests/auth/lib/alias-hook.mjs --test tests/forms/payslip-request-status.test.ts
 *
 * Offline: the rule the form applies, as a pure function. No database, no
 * rendering — what is asserted is the value that would be PUT.
 *
 * WHAT WENT WRONG
 * The form had no Status control. The field only ever changed as a side effect
 * of picking an approver — `status: approverChanged ? "yes" : undefined`,
 * carried from PayslipRequestForm.js. So "Approved" was reachable and "Not
 * Approved" was not, and a decided request could never be put back to In
 * Processing. The table showed a status that nothing on the screen could set.
 *
 * The rule pinned here is the order of precedence: an explicit choice wins,
 * and when the admin does not touch the box the legacy approver rule applies
 * exactly as it did.
 */
import assert from "node:assert/strict";
import test, { describe } from "node:test";

import { DEFAULT_STATUS, STATUS_CHOICES, nextApprover, nextStatus, statusHidden } from "@/features/payslips/request-status.ts";

/** What the form seeds the box with, which is what an untouched save sends back. */
const seeded = (stored?: string) => stored || DEFAULT_STATUS;

describe("what the admin chooses is what is sent", () => {
  test("Not Approved — the decision that could not be made before", () => {
    assert.equal(nextStatus("no", "inprocessing", false), "no");
  });

  test("Approved", () => {
    assert.equal(nextStatus("yes", "inprocessing", false), "yes");
  });

  test("a decided request can be put back to In Processing", () => {
    assert.equal(nextStatus("inprocessing", "yes", false), "inprocessing");
    assert.equal(nextStatus("inprocessing", "no", false), "inprocessing");
  });
});

describe("the legacy approver rule still applies", () => {
  /*
   * The box is seeded with the current status, so an untouched form carries a
   * value. If "did they change it" were asked as "is it set", every save would
   * send the seeded value and cancel this rule.
   */
  test("picking an approver still approves, with the box untouched", () => {
    assert.equal(nextStatus(seeded("inprocessing"), "inprocessing", true), "yes");
  });

  test("an explicit choice beats the approver rule", () => {
    assert.equal(nextStatus("no", "inprocessing", true), "no", "Not Approved, while naming who decided it");
  });

  test("touching nothing sends no status at all", () => {
    assert.equal(nextStatus(seeded("yes"), "yes", false), undefined);
    assert.equal(nextStatus(seeded("inprocessing"), "inprocessing", false), undefined);
  });
});

describe("a legacy row that stores no status", () => {
  /* The box shows the model's default for it; saving must not write that in. */
  test("opening and saving it changes nothing", () => {
    assert.equal(nextStatus(seeded(undefined), undefined, false), undefined);
    assert.equal(nextStatus(seeded(""), "", false), undefined);
  });

  test("but a real decision on it is still sent", () => {
    assert.equal(nextStatus("yes", undefined, false), "yes");
  });

  test("and the approver rule still reaches it", () => {
    assert.equal(nextStatus(seeded(undefined), undefined, true), "yes");
  });
});

describe("who may set it, and when", () => {
  /*
   * `adminFields: ["status", …]` on the server strips it from an employee's
   * body (src/server/crud/hr-records.ts), so this hides a control whose value
   * would be dropped — but it must still be hidden.
   */
  test("admin only", () => {
    assert.equal(statusHidden("yes", false), true);
    assert.equal(statusHidden("yes", true), false);
  });

  /* Create fills every box with "", which is how the field knows to stay away. */
  test("not offered when filing a new request", () => {
    assert.equal(statusHidden("", true), true);
    assert.equal(statusHidden(undefined, true), true);
    assert.equal(statusHidden("   ", true), true);
  });
});

describe("the choices match the table", () => {
  test("the three the badge can draw, in the badge's own words", () => {
    assert.deepEqual(STATUS_CHOICES, [
      { value: "inprocessing", label: "In Processing" },
      { value: "yes", label: "Approved" },
      { value: "no", label: "Not Approved" },
    ]);
  });

  /* The stored codes are what the badge and the server's status filter read. */
  test("the values are the stored codes, not the labels", () => {
    assert.deepEqual(STATUS_CHOICES.map((choice) => choice.value), ["inprocessing", "yes", "no"]);
    assert.equal(DEFAULT_STATUS, "inprocessing");
  });
});

describe("Approved By fills itself with the decider", () => {
  const me = "me000000000000000000000a";
  const other = "ot000000000000000000000b";

  test("approving or rejecting with no approver picked sends the decider", () => {
    assert.equal(nextApprover({ picked: "", stored: "", status: "yes", isDecider: true, me }), me);
    assert.equal(nextApprover({ picked: "", stored: "", status: "no", isDecider: true, me }), me);
  });

  test("a picked approver still wins", () => {
    assert.equal(nextApprover({ picked: other, stored: "", status: "yes", isDecider: true, me }), other);
  });

  test("an approver already stored is left alone", () => {
    assert.equal(nextApprover({ picked: other, stored: other, status: "no", isDecider: true, me }), undefined);
  });

  test("no decision, or not a decider: nothing is sent", () => {
    assert.equal(nextApprover({ picked: "", stored: "", status: undefined, isDecider: true, me }), undefined);
    assert.equal(nextApprover({ picked: "", stored: "", status: "inprocessing", isDecider: true, me }), undefined);
    assert.equal(nextApprover({ picked: "", stored: "", status: "yes", isDecider: false, me }), undefined);
  });
});
