/**
 * "Employer" is written as "Employer (Admin)", and the stored value is untouched.
 *
 *   node --import ./tests/auth/lib/alias-hook.mjs --test tests/forms/user-type-label.test.mjs
 *
 * Offline: one map and one function. No database, no network, no React.
 *
 * The value is the thing to be careful about. `isAdminType` is
 * `userType === "employer"` and 45 places read it, so the label may say
 * whatever is clearest but the stored string has to stay exactly what the
 * model's enum accepts — renaming it would quietly demote every admin.
 */
import assert from "node:assert/strict";
import test, { describe } from "node:test";

import { USER_TYPES, userTypeChoices, userTypeLabel } from "@/features/users/user-type.ts";

describe("the stored values are untouched", () => {
  test("they are exactly the two the model's enum declares", () => {
    assert.deepEqual([...USER_TYPES], ["employer", "employee"]);
  });

  test("the select submits those values, whatever the labels read", () => {
    assert.deepEqual(
      userTypeChoices.map((choice) => choice.value),
      ["employer", "employee"]
    );
  });
});

describe("the labels say what the role is", () => {
  test("employer is marked as the admin role", () => {
    assert.equal(userTypeLabel("employer"), "Employer (Admin)");
    assert.match(userTypeChoices[0].label, /Employer \(Admin\)/);
  });

  test("employee stays plain", () => {
    assert.equal(userTypeLabel("employee"), "Employee");
  });

  test("the select keeps the leading space the other legacy option lists use", () => {
    for (const choice of userTypeChoices) assert.match(choice.label, /^ /);
  });

  test("a table or details row gets the label trimmed", () => {
    for (const value of USER_TYPES) assert.equal(userTypeLabel(value), userTypeLabel(value).trim());
  });
});

describe("values that are not one of the two", () => {
  /*
   * The legacy form could submit the literal string "null" — its Select had
   * `<Option value="null">Select One</Option>` and no validation — and the
   * legacy model had no enum to stop it. Such a row is shown as it is rather
   * than hidden, so somebody can see what needs fixing.
   */
  test("an unrecognised value is shown as stored, not swallowed", () => {
    assert.equal(userTypeLabel("null"), "null");
    assert.equal(userTypeLabel("manager"), "manager");
  });

  test("nothing at all reads as empty, for the caller's own dash to take over", () => {
    assert.equal(userTypeLabel(undefined), "");
    assert.equal(userTypeLabel(null), "");
    assert.equal(userTypeLabel(""), "");
    assert.equal(userTypeLabel("   "), "");
  });

  test("a non-string cannot reach the output", () => {
    assert.equal(userTypeLabel(42), "");
    assert.equal(userTypeLabel({ userType: "employer" }), "");
  });
});
