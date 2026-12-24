import { describe, test } from "node:test";
import assert from "node:assert/strict";

import { payslipFilters } from "@/server/crud/hr-records";

const run = (query: string) => payslipFilters(new URLSearchParams(query));
const ID = "64b7f0c2a1b2c3d4e5f60718";

describe("All Payslips filters", () => {
  test("nothing asked, nothing filtered", () => {
    assert.deepEqual(run(""), {});
  });

  test("the employee goes in $and, so it can never replace the owner scope", () => {
    const filter = run(`employee=${ID}`);
    assert.equal("user" in filter, false);
    assert.deepEqual(filter, { $and: [{ user: ID }] });
  });

  test("a malformed employee id is ignored", () => {
    assert.deepEqual(run("employee=not-an-id"), {});
  });

  test("a month range covers whole IST months, both ends inclusive", () => {
    const filter = run("from=2026-03&to=2026-05") as { $and: { payslipDateAndTime: { $gte: Date; $lt: Date } }[] };
    const range = filter.$and[0].payslipDateAndTime;
    assert.equal(range.$gte.toISOString(), "2026-02-28T18:30:00.000Z");
    assert.equal(range.$lt.toISOString(), "2026-05-31T18:30:00.000Z");
  });

  test("December rolls over into January", () => {
    const filter = run("to=2026-12") as { $and: { payslipDateAndTime: { $lt: Date } }[] };
    assert.equal(filter.$and[0].payslipDateAndTime.$lt.toISOString(), "2026-12-31T18:30:00.000Z");
  });

  test("a bad month is ignored", () => {
    assert.deepEqual(run("from=March"), {});
  });
});
