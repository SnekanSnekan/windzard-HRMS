/**
 * The user form's two local rules: what blocks a save, and what a picker accepts.
 *
 *   node --import ./tests/auth/lib/alias-hook.mjs --test tests/forms/user-form-rules.test.mjs
 *
 * Offline: a set, a predicate and the shared id rule. No database, no network.
 *
 * Both of these were found by auditing the form against the API rather than by
 * using it, and both showed up as the same symptom — a submit refused with a
 * message that belonged to no box.
 */
import assert from "node:assert/strict";
import test, { describe } from "node:test";

import { APP_ENFORCED, LEGACY_ENFORCED, SERVER_ENFORCED, isEnforcedField } from "@/features/users/required-fields.ts";
import { isObjectId } from "@/server/http/object-id.ts";
import { allFields } from "@/features/users/fields.ts";

describe("what actually blocks a create", () => {
  /*
   * Legacy marked 49 boxes and validated 16 — the bare antd `required` prop
   * draws an asterisk and validates nothing, which the blueprint's own audit
   * records as "Validation is `required` only, often not enforced". The new
   * form used one flag for both, so every asterisk blocked the save.
   */
  test("the legacy four, what the server refuses, and what breaks if blank", () => {
    const blocking = allFields.filter((f) => f.required && isEnforcedField(f.name)).map((f) => f.name).sort();
    assert.deepEqual(blocking, [
      "activeStatus",
      "department",
      "designation",
      "email",
      "firstName",
      "password",
      "signedBy",
      "userCode",
      "workLocation",
    ]);
  });

  test("the three reasons are kept apart", () => {
    assert.deepEqual([...LEGACY_ENFORCED], ["workLocation", "department", "designation", "signedBy"]);
    assert.deepEqual([...SERVER_ENFORCED], ["password", "email"]);
    assert.deepEqual([...APP_ENFORCED], ["firstName", "activeStatus", "userCode"]);
  });

  /*
   * It blocks only because the create route now KEEPS what is typed. While the
   * route overwrote it with a generated code, requiring it would have forced
   * somebody to fill a box whose value was discarded.
   */
  test("Employee Code blocks, now that a create keeps the typed value", () => {
    assert.equal(isEnforcedField("userCode"), true);
  });

  test("a personal detail HR may simply not know never stops a create", () => {
    for (const name of ["religion", "spouseName", "bloodGroup", "fatherName", "motherName", "gender"]) {
      assert.equal(isEnforcedField(name), false, `${name} must not block`);
    }
  });

  test("the asterisks are untouched: most fields are still marked", () => {
    // marking is legacy fidelity (ledger #49); enforcement is the list above
    const marked = allFields.filter((f) => f.required).length;
    assert.ok(marked > 40, `expected most of the ${allFields.length} fields to stay marked, got ${marked}`);
  });
});

describe("a picker's value has to be a document id", () => {
  /*
   * Work Location, Department, Designation and Digitally Signed By all post
   * `doc._id` and all go through `refField` on the server, which takes 24 hex
   * characters, "" or null. The form accepted any text in them, so a list that
   * failed to load left a value the API answered with a bare 400 "Invalid id".
   */
  const pickers = allFields.filter((f) => f.options).map((f) => f.name);

  test("the API-backed pickers are exactly the four", () => {
    assert.deepEqual(pickers.sort(), ["department", "designation", "signedBy", "workLocation"]);
  });

  test("an id passes", () => {
    assert.equal(isObjectId("6adf45fd460a54377d5435b3"), true);
  });

  test("the values that used to slip through do not", () => {
    for (const value of ["x", "0", "Chennai", "a".repeat(24) + "z", "6adf45fd460a54377d5435b"]) {
      assert.equal(isObjectId(value), false, `${JSON.stringify(value)} is not an id`);
    }
  });

  test("blank is left to the required check, not reported as a bad id", () => {
    // the form only applies the id rule to a non-blank value
    assert.equal(isObjectId(""), false);
    assert.equal(isObjectId(undefined), false);
  });
});
