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

import { APP_ENFORCED, LEGACY_ENFORCED, REQUESTED_ENFORCED, SERVER_ENFORCED, isEnforcedField } from "@/features/users/required-fields.ts";
import { isObjectId } from "@/server/http/object-id.ts";
import { allFields } from "@/features/users/fields.ts";
import { fieldSchema } from "@/fields/kinds.ts";

describe("what actually blocks a create", () => {
  /*
   * Legacy marked 49 boxes and validated 16 — the bare antd `required` prop
   * draws an asterisk and validates nothing, which the blueprint's own audit
   * records as "Validation is `required` only, often not enforced". The new
   * form used one flag for both, so every asterisk blocked the save.
   */
  test("the legacy four, what the server refuses, what breaks if blank, and what was asked for", () => {
    const blocking = allFields.filter((f) => f.required && isEnforcedField(f.name)).map((f) => f.name).sort();
    assert.deepEqual(blocking, [
      "activeStatus",
      "age",
      "department",
      "designation",
      "documentChecklist",
      "email",
      "empExpDetails",
      "firstName",
      "gender",
      "mobileNumber",
      "password",
      "signedBy",
      "userCode",
      "userType",
      "workLocation",
    ]);
  });

  test("the four reasons are kept apart", () => {
    assert.deepEqual([...LEGACY_ENFORCED], ["workLocation", "department", "designation", "signedBy"]);
    assert.deepEqual([...SERVER_ENFORCED], ["password", "email"]);
    assert.deepEqual([...APP_ENFORCED], ["firstName", "activeStatus", "userCode"]);
    assert.deepEqual([...REQUESTED_ENFORCED], ["userType", "gender", "age", "empExpDetails", "documentChecklist", "mobileNumber"]);
  });

  /*
   * Every one of them must already be marked, or adding it to the set would
   * change nothing: `isRequired` returns false for a field without the flag.
   */
  test("each requested field is a field of this form, and marked", () => {
    for (const name of REQUESTED_ENFORCED) {
      const field = allFields.find((f) => f.name === name);
      assert.ok(field, `${name} is not a field on the user form`);
      assert.equal(field.required, true, `${name} must carry the asterisk to block`);
    }
  });

  /*
   * Four of the five are lists, and the checklist is a multiselect — which
   * counts an empty array as blank, not as a filled-in answer.
   */
  test("the requested fields are lists, apart from Age and Mobile", () => {
    const kindOf = (name) => allFields.find((f) => f.name === name).kind;
    assert.equal(kindOf("userType"), "select");
    assert.equal(kindOf("gender"), "select");
    assert.equal(kindOf("empExpDetails"), "select");
    assert.equal(kindOf("documentChecklist"), "multiselect");
    assert.equal(kindOf("age"), "integer");
    assert.equal(kindOf("mobileNumber"), "phone");
  });

  /*
   * Requiring Mobile must not change what counts as a valid one: the `phone`
   * kind's format rule applied to anything typed before and still does, and a
   * required box only adds the empty case.
   */
  test("Mobile: blank is refused, ten digits pass, nine still do not", () => {
    assert.equal(fieldSchema("phone", true).safeParse("").success, false);
    assert.equal(fieldSchema("phone", true).safeParse("9876543210").success, true);
    assert.equal(fieldSchema("phone", true).safeParse("987654321").success, false);
  });

  test("an empty checklist is refused, one document passes", () => {
    assert.equal(fieldSchema("multiselect", true).safeParse([]).success, false);
    assert.equal(fieldSchema("multiselect", true).safeParse(["panCardXerox"]).success, true);
  });

  /*
   * It blocks only because the create route now KEEPS what is typed. While the
   * route overwrote it with a generated code, requiring it would have forced
   * somebody to fill a box whose value was discarded.
   */
  test("Employee Code blocks, now that a create keeps the typed value", () => {
    assert.equal(isEnforcedField("userCode"), true);
  });

  test("Alternate Mobile is untouched: only Mobile was asked for", () => {
    assert.equal(isEnforcedField("altMobileNumber"), false);
    assert.equal(allFields.find((f) => f.name === "altMobileNumber").required, undefined, "it is not even marked");
  });

  test("a personal detail HR may simply not know never stops a create", () => {
    // gender was here until the team asked for it; it is a closed list now, not a guess
    for (const name of ["religion", "spouseName", "bloodGroup", "fatherName", "motherName", "maritalStatus"]) {
      assert.equal(isEnforcedField(name), false, `${name} must not block`);
    }
  });

  /*
   * Marking is legacy fidelity (ledger #49); enforcement is the list above,
   * and the gap between the two numbers is the whole point of this module.
   *
   * 38 of the 55, not 49: the loose `required: true` count in fields.ts
   * includes the 11 repeater fields, which the repeater validates
   * unconditionally and which never reach `allFields`. The 17 unmarked are the
   * 8 Salary and 6 Earnings boxes — the legacy EDIT form declares those with
   * no rules at all — plus Relieved Reason, Work Email and Alternate Mobile.
   */
  test("the asterisks are untouched: marked and enforced stay different numbers", () => {
    const marked = allFields.filter((f) => f.required).length;
    const enforced = allFields.filter((f) => f.required && isEnforcedField(f.name)).length;
    assert.equal(allFields.length, 55);
    assert.equal(marked, 38, "an asterisk moved: check fields.ts against the legacy forms");
    assert.equal(enforced, 15);
    assert.ok(marked > enforced, "far more boxes are marked than block a save");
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
