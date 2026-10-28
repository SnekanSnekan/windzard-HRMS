/**
 * Which dates an internship letter cannot be issued without.
 *
 * node --import ./tests/auth/lib/alias-hook.mjs --test tests/letters/letter-requirements.test.mjs
 *
 * Offline: the letter templates and `templateValues`, nothing else.
 *
 * The internship form requires the Completion Date for a completion letter and
 * the employee's Joined Date for either letter. Those two rules exist for one
 * reason only — the templates print those dates — so that is what is asserted
 * here. If a template is ever reworded to drop a token, the rule guarding it
 * has lost its justification and this test is the thing that notices.
 *
 * `longDate` renders a missing date as "-", which is the whole problem: the
 * letter went out reading "effective from -." and nothing warned the admin.
 */
import assert from "node:assert/strict";
import test, { describe } from "node:test";

import { DEFAULT_TEMPLATES, LETTER_KEYS, templateValues } from "@/features/letters/template.ts";
import { longDate } from "@/features/letters/lib.ts";

const bodyOf = (key) => DEFAULT_TEMPLATES[key].body.join(" ");

describe("internship templates: the tokens the form's rules protect", () => {
  test("both letters print the employee's joined date", () => {
    for (const key of [LETTER_KEYS.joining, LETTER_KEYS.completion]) {
      assert.match(bodyOf(key), /\{\{joinedDate\}\}/, `${key} must print {{joinedDate}}`);
    }
  });

  test("only the completion letter prints the completion date", () => {
    assert.match(bodyOf(LETTER_KEYS.completion), /\{\{completionDate\}\}/);
    assert.doesNotMatch(
      bodyOf(LETTER_KEYS.joining),
      /\{\{completionDate\}\}/,
      "a joining letter must not demand a completion date"
    );
  });
});

describe("a missing date is printed as a dash, not left blank", () => {
  test("longDate has no date to print", () => {
    assert.equal(longDate(null), "-");
    assert.equal(longDate(undefined), "-");
    assert.equal(longDate(""), "-");
  });

  /*
   * What the letter actually read before the form started refusing it. Both
   * values come out "-", which is why neither is optional in practice.
   */
  test("the completion letter with neither date filled in", () => {
    const values = templateValues({
      internshipLetterType: "completion",
      user: { firstName: "Ravi", lastName: "Kumar", joinedDate: null },
      completionDate: null,
    });
    assert.equal(values.joinedDate, "-");
    assert.equal(values.completionDate, "-");
  });

  test("the joining letter with no joined date on the employee's profile", () => {
    const values = templateValues({
      internshipLetterType: "joining",
      user: { firstName: "Ravi", lastName: "Kumar", joinedDate: null },
    });
    assert.equal(values.joinedDate, "-", "this is the sentence the admin never saw a warning about");
  });

  test("a real joined date is printed, so the rule only bites when it is absent", () => {
    const values = templateValues({
      internshipLetterType: "joining",
      user: { firstName: "Ravi", lastName: "Kumar", joinedDate: "2026-02-01T00:00:00.000Z" },
    });
    assert.notEqual(values.joinedDate, "-");
    assert.match(values.joinedDate, /2026/);
  });
});
