/*
 * Age filled from Date Of Birth on the user form.
 *
 *   node --import ./tests/auth/lib/alias-hook.mjs --test tests/forms/age-from-dob.test.ts
 *
 * Offline: a pure function.
 */

import { test } from "node:test";
import assert from "node:assert/strict";

import { ageFrom } from "@/features/users/age";

const on = new Date(2026, 11, 24); // 24 Dec 2026

test("whole years, counting this year's birthday only once it has come", () => {
  assert.equal(ageFrom("2000-12-24", on), "26");
  assert.equal(ageFrom("2000-12-25", on), "25");
  assert.equal(ageFrom("2000-01-01", on), "26");
});

test("a stored ISO date-time reads by its date", () => {
  assert.equal(ageFrom("1995-06-15T00:00:00.000Z", on), "31");
});

test("incomplete, impossible or future dates give nothing", () => {
  assert.equal(ageFrom("", on), "");
  assert.equal(ageFrom("2000-02-30", on), "");
  assert.equal(ageFrom("2027-01-01", on), "");
});
