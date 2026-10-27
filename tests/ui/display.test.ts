/*
 * Table cells show "-" for an absent value, and show falsy-but-real values.
 *
 *   node --import ./tests/auth/lib/alias-hook.mjs --test tests/ui/display.test.ts
 *
 * The distinction under test is "empty" versus "falsy". A form left blank
 * stores "" or nothing at all and must read as a dash; a measurement of 0 is
 * data, often the interesting data, and must read as 0. Collapsing the two is
 * the mistake this helper exists to prevent, so the 0 / false / "0" cases
 * matter as much as the empty ones.
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { displayValue, isEmptyDisplay, EMPTY_DISPLAY } from "../../src/lib/display.ts";

describe("displayValue — absent values become the placeholder", () => {
  test("null", () => assert.equal(displayValue(null), "-"));
  test("undefined", () => assert.equal(displayValue(undefined), "-"));
  test("a missing argument", () => assert.equal(displayValue(undefined), "-"));
  test("the empty string", () => assert.equal(displayValue(""), "-"));

  test("whitespace only, in every shape a form can submit", () => {
    for (const blank of [" ", "   ", "\t", "\n", "\r\n", " \t \n "]) {
      assert.equal(displayValue(blank), "-", `${JSON.stringify(blank)} should read as empty`);
    }
  });

  test("NaN — a calculation with nothing to calculate from", () => {
    assert.equal(displayValue(Number.NaN), "-");
    assert.equal(displayValue(Number("not a number")), "-");
  });

  test("the placeholder is the shared constant, not a literal per call site", () => {
    assert.equal(EMPTY_DISPLAY, "-");
    assert.equal(displayValue(null), EMPTY_DISPLAY);
  });
});

describe("displayValue — falsy but real values survive", () => {
  test("zero is data, not emptiness", () => {
    assert.equal(displayValue(0), 0);
    assert.notEqual(displayValue(0), "-");
  });

  test("negative zero reads as zero", () => assert.equal(displayValue(-0), -0));

  test("false is rendered, because React would render a boolean as nothing", () => {
    assert.equal(displayValue(false), "false");
    assert.equal(displayValue(true), "true");
  });

  test('the STRINGS "0" and "false" are text and pass through unchanged', () => {
    assert.equal(displayValue("0"), "0");
    assert.equal(displayValue("false"), "false");
  });

  test("Infinity is NOT hidden — it means a division by zero worth seeing", () => {
    assert.equal(displayValue(Number.POSITIVE_INFINITY), Number.POSITIVE_INFINITY);
  });
});

describe("displayValue — ordinary values are untouched", () => {
  test("text keeps its own spacing; only wholly blank text is empty", () => {
    assert.equal(displayValue("Priya Raman"), "Priya Raman");
    assert.equal(displayValue("  padded  "), "  padded  ", "inner value is not trimmed for display");
  });

  test("numbers pass through as numbers, not strings", () => {
    assert.equal(displayValue(42), 42);
    assert.equal(displayValue(-15.5), -15.5);
    assert.equal(typeof displayValue(42), "number");
  });

  test("a formatted date string is just text here", () => {
    assert.equal(displayValue("27-10-2026"), "27-10-2026");
  });

  test("a bigint is shown rather than dropped", () => {
    // BigInt(10) rather than a 10n literal: the tests target predates ES2020
    assert.equal(displayValue(BigInt(10)), "10");
  });
});

describe("displayValue — shapes React cannot render", () => {
  /*
   * React throws "Objects are not valid as a React child", so a column that
   * hands over a populated reference instead of a field from it would take the
   * page down. A dash keeps it up and makes the wrong column obvious.
   */
  test("an object becomes the placeholder instead of crashing the row", () => {
    assert.equal(displayValue({ name: "Engineering" }), "-");
  });
  test("an array becomes the placeholder", () => {
    assert.equal(displayValue([]), "-");
    assert.equal(displayValue(["a.pdf"]), "-");
  });
});

describe("isEmptyDisplay", () => {
  test("agrees with displayValue about what counts as empty", () => {
    for (const empty of [null, undefined, "", "   ", Number.NaN, {}]) {
      assert.equal(isEmptyDisplay(empty), true, `${JSON.stringify(empty) ?? "undefined"} should be empty`);
    }
    for (const real of [0, false, "0", "text", 42, -0]) {
      assert.equal(isEmptyDisplay(real), false, `${JSON.stringify(real)} should NOT be empty`);
    }
  });

  test('the literal string "-" is reported as empty, which a dash in the data is', () => {
    // a legacy row that literally stores "-" is indistinguishable from an
    // absent one at the display layer, and that is the intended behaviour
    assert.equal(isEmptyDisplay("-"), true);
  });
});
