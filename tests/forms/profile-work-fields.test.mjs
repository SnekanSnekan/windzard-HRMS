/**
 * The work rows on /profile have to resolve to names, not ids and not fiction.
 *
 *   node --import ./tests/auth/lib/alias-hook.mjs --test tests/forms/profile-work-fields.test.mjs
 *
 * Offline: a field lookup and a string reduction. No database, no rendering.
 *
 * WHAT WENT WRONG
 * Department, Designation, Location and Employment Type were invented in
 * profile-page.tsx — a table of defaults per user type. Two of them never read
 * the record at all, and the other two ran the real value through
 * `nameOf(v) ?? fallback`: /api/users/currentuser does not populate, so `v` was
 * a 24-character ObjectId string, `typeof v === "string"` was true, and the id
 * was handed back as if it were a name. The page showed an ObjectId to anybody
 * who had a department and a made-up name to anybody who did not.
 *
 * They go through `ReviewValue` with the user form's own field config now, so
 * this pins the two things that would silently make those rows print "-" again:
 * the field names must exist, and the three refs must be API-backed pickers.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test, { describe } from "node:test";

import { allFields } from "@/features/users/fields.ts";
import { refId } from "@/features/users/user-model.ts";

/** Exactly what RefValue is asked for on /profile. */
const WORK_ROWS = ["department", "designation", "workLocation", "jobType"];

describe("the fields /profile asks for", () => {
  /*
   * RefValue returns "-" for a name it cannot find, which looks identical to
   * "this employee has no department". A rename in ./fields would blank these
   * rows with nothing to notice.
   */
  test("every one of them is a real field of the user form", () => {
    for (const name of WORK_ROWS) {
      assert.ok(allFields.some((field) => field.name === name), `${name} is not a field in ./fields`);
    }
  });

  /*
   * ReviewValue only maps an id to a label for a field that HAS options. For
   * one without, it prints the value — which for a ref is the ObjectId, the
   * original bug.
   */
  test("the three refs are API-backed pickers, so an id can become a name", () => {
    for (const name of ["department", "designation", "workLocation"]) {
      const field = allFields.find((item) => item.name === name);
      assert.ok(field.options, `${name} has no options source, so its id would print raw`);
      assert.equal(field.kind, "select");
      assert.ok(field.options.endpoint.startsWith("/api/"), `${name} must read a list`);
    }
  });

  test("the pickers read the lists any signed-in user may fetch", () => {
    const endpoints = ["department", "designation", "workLocation"].map((name) => allFields.find((f) => f.name === name).options.endpoint);
    // master-data GET is requireUser, not requireAdmin, so an employee's own profile resolves too
    assert.deepEqual(endpoints, ["/api/departments", "/api/designations", "/api/cities"]);
  });

  /* Employment Type is a code with static choices: "fullTime" must read as its label. */
  test("Employment Type carries the legacy option texts", () => {
    const field = allFields.find((item) => item.name === "jobType");
    assert.ok(field.choices, "jobType should carry static choices");
    assert.equal(field.choices.find((choice) => choice.value === "fullTime").label, " FULL TIME");
  });
});

describe("the id reduction both pages share", () => {
  test("a populated document gives its id", () => {
    assert.equal(refId({ _id: "6adf45fd460a54377d5435b3", name: "Chennai" }), "6adf45fd460a54377d5435b3");
  });

  test("an unpopulated id passes through", () => {
    assert.equal(refId("6adf45fd460a54377d5435b3"), "6adf45fd460a54377d5435b3");
  });

  /* Blank, not the string "null" — ReviewValue renders `empty` for "". */
  test("nothing on file gives the empty string", () => {
    assert.equal(refId(null), "");
    assert.equal(refId(undefined), "");
  });
});

describe("the invented data is gone", () => {
  /*
   * A source check, because what matters is that these never render again —
   * the fallback table was the bug, not the way it was read.
   *
   * Comments are stripped first: the notes that record this fix name the values
   * they removed, and "the page no longer shows Chennai" is the point of the
   * comment rather than a string the page can print.
   */
  const BLOCK = new RegExp("/\\*[\\s\\S]*?\\*/", "g");
  const LINE = new RegExp("//[^\\n]*", "g");
  const code = () =>
    readFileSync(new URL("../../src/features/profile/profile-page.tsx", import.meta.url), "utf8").replace(BLOCK, "").replace(LINE, "");

  test("no hardcoded department, designation, location or employment type", () => {
    const source = code();
    for (const invented of ["System Administrator", "Recruiter", '"Chennai"', '"Full Time"', "workDetails"]) {
      assert.ok(!source.includes(invented), `profile-page.tsx still renders ${invented}`);
    }
  });

  test("the Leave Balance tab is gone, numbers and all", () => {
    const source = code();
    for (const gone of ["leaveBalance", "Leave Balance", "Casual Leave", "Sample balances"]) {
      assert.ok(!source.includes(gone), `profile-page.tsx still renders ${gone}`);
    }
  });
});
