/*
 * A holiday range on the Add form: one holiday per day, and the To date rule.
 *
 *   node --import ./tests/auth/lib/alias-hook.mjs --test tests/forms/holiday-range.test.ts
 *
 * Offline: pure functions only.
 */

import { test } from "node:test";
import assert from "node:assert/strict";

import { holidayDays } from "@/features/master-data/holiday-days";
import { dateError, dateMin } from "@/fields/date-rules";

const base = { date: "2026-12-30T09:00", reason: "Year end", user: "u1" };

test("no To date is one holiday, as before", () => {
  assert.deepEqual(holidayDays(base, ""), [base]);
});

test("To date on the same day is one holiday", () => {
  assert.deepEqual(holidayDays(base, "2026-12-30"), [base]);
});

test("a range is one holiday per day, across the year end, same time and reason", () => {
  const days = holidayDays(base, "2027-01-02");
  assert.deepEqual(
    days.map((d) => d.date),
    ["2026-12-30T09:00", "2026-12-31T09:00", "2027-01-01T09:00", "2027-01-02T09:00"]
  );
  assert.ok(days.every((d) => d.reason === "Year end" && d.user === "u1"));
});

test("To date may be the same day as a datetime Date, not the day before", () => {
  const rule = { after: "date", afterLabel: "Date" };
  assert.equal(dateError(rule, "2099-12-30", { date: "2099-12-30T09:00" }), undefined);
  assert.equal(dateError(rule, "2099-12-29", { date: "2099-12-30T09:00" }), "Cannot be before Date");
  assert.equal(dateMin(rule, "date", { date: "2099-12-30T09:00" }), "2099-12-30");
});
