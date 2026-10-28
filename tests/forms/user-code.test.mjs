/**
 * The user code: generated, shown in the box, and saved as shown.
 *
 *   node --import ./tests/auth/lib/alias-hook.mjs --test tests/forms/user-code.test.mjs
 *
 * Offline: the generator and the form-state builder. No database, no network.
 *
 * Three things went wrong here in turn, and each case below pins one of them:
 * the create route threw away whatever was typed, the box was never filled so
 * nobody saw the code until after saving, and a lower-case suggestion would
 * have been saved upper-cased by the `code` kind — shown one thing, stored
 * another.
 */
import assert from "node:assert/strict";
import test, { describe } from "node:test";

import { USER_CODE_LENGTH, generateUserCode } from "@/features/users/user-code.ts";
import { toFormState } from "@/features/users/user-model.ts";
import { normaliseValue } from "@/fields/kinds.ts";

describe("the generated code", () => {
  test("is seven hex characters, as the legacy route produced", () => {
    for (let i = 0; i < 20; i += 1) {
      const code = generateUserCode();
      assert.equal(code.length, USER_CODE_LENGTH);
      assert.match(code, /^[0-9A-F]{7}$/, `${code} should be hex`);
    }
  });

  /*
   * The field's kind is `code`, and normaliseValue upper-cases it at submit.
   * A lower-case suggestion in the box would therefore be saved as something
   * else — the surprise the pre-filled box exists to remove.
   */
  test("is already in the case it will be saved in", () => {
    for (let i = 0; i < 20; i += 1) {
      const code = generateUserCode();
      assert.equal(normaliseValue("code", code), code, "what is shown must be what is stored");
    }
  });

  test("does not repeat", () => {
    const codes = new Set(Array.from({ length: 200 }, generateUserCode));
    assert.equal(codes.size, 200);
  });
});

describe("the box on the form", () => {
  test("a create arrives with a code already in it", () => {
    const code = toFormState(null).values.userCode;
    assert.match(String(code), /^[0-9A-F]{7}$/, "a new user should start with a suggested code");
  });

  test("two creates do not suggest the same code", () => {
    assert.notEqual(toFormState(null).values.userCode, toFormState(null).values.userCode);
  });

  /*
   * Generating over a stored code would quietly reassign it, and the code is
   * what the letters and the payslip print as the Employee ID.
   */
  test("an edit keeps the record's own code", () => {
    const state = toFormState({ _id: "6adf45fd460a54377d5435b3", userCode: "WZ0001", firstName: "A" });
    assert.equal(state.values.userCode, "WZ0001");
  });

  test("an edit of a record with no code does not invent one", () => {
    const state = toFormState({ _id: "6adf45fd460a54377d5435b3", firstName: "A" });
    assert.equal(state.values.userCode, "", "only a create suggests a code");
  });
});
