/*
 * Per-job applicant statuses: the list rules, and the colours.
 *
 *   node --import ./tests/auth/lib/alias-hook.mjs --test tests/jobs/applicant-statuses.test.ts
 *
 * Offline: schemas and helpers only. The routes apply the same schema, so the
 * rules checked here are the ones the API enforces.
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { applicationStatusSchema, applicationStatusesSchema, DEFAULT_APPLICATION_STATUSES } from "@/features/jobs/schemas";
import { jobApplicationStatuses, statusDot } from "@/features/jobs/lib";

const list = (statuses: unknown) => applicationStatusesSchema.safeParse({ statuses });

describe("a job's status list", () => {
  test("a job saved before the list existed uses the original four", () => {
    assert.deepEqual(jobApplicationStatuses({}), [...DEFAULT_APPLICATION_STATUSES]);
    assert.deepEqual(jobApplicationStatuses(null), [...DEFAULT_APPLICATION_STATUSES]);
    assert.deepEqual(jobApplicationStatuses({ applicationStatuses: [] }), [...DEFAULT_APPLICATION_STATUSES]);
  });

  test("a custom list is used as saved, in its order", () => {
    assert.deepEqual(jobApplicationStatuses({ applicationStatuses: ["New", "Interview", "Offer"] }), ["New", "Interview", "Offer"]);
  });

  test("custom names are accepted and tidied", () => {
    const result = list(["Applied", "  Interview   Round 1 ", "Offer Sent"]);
    assert.ok(result.success);
    assert.deepEqual(result.data.statuses, ["Applied", "Interview Round 1", "Offer Sent"]);
  });

  test("names must be unique regardless of case", () => {
    const result = list(["Hired", "hired"]);
    assert.equal(result.success, false);
    assert.equal(result.error?.issues[0]?.message, "Each status name can be used only once");
  });

  test("at least one, at most twenty, none blank or over 40 characters", () => {
    assert.equal(list([]).success, false);
    assert.equal(list(Array.from({ length: 21 }, (_, i) => `S${i}`)).success, false);
    assert.equal(list(Array.from({ length: 20 }, (_, i) => `S${i}`)).success, true);
    assert.equal(list(["   "]).success, false);
    assert.equal(list(["x".repeat(41)]).success, false);
  });
});

describe("one application's status", () => {
  test("any name is shaped correctly here; the route checks it belongs to the job", () => {
    assert.equal(applicationStatusSchema.safeParse({ status: "Interview Scheduled" }).success, true);
    assert.equal(applicationStatusSchema.safeParse({ status: "" }).success, false);
    assert.equal(applicationStatusSchema.safeParse({}).success, false);
  });
});

describe("status colours", () => {
  test("the original four keep their colours", () => {
    assert.equal(statusDot("Shortlisted"), "bg-amber-500");
    assert.equal(statusDot("Hired"), "bg-emerald-500");
    assert.equal(statusDot(undefined), statusDot("Applied"));
  });

  test("a custom status always gets the same colour", () => {
    assert.equal(statusDot("Interview Scheduled"), statusDot("Interview Scheduled"));
    assert.match(statusDot("Interview Scheduled"), /^bg-[a-z]+-500$/);
  });
});
