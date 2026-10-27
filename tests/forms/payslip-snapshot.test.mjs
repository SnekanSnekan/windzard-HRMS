/**
 * A payslip stores the employee's details, instead of only borrowing them.
 *
 *   node --import ./tests/auth/lib/alias-hook.mjs --test tests/forms/payslip-snapshot.test.mjs
 *
 * Offline: the Zod schema only. No database, no network.
 *
 * The failure this guards against is a silent one. Every box in the payslip
 * form was a read-only copy of the picked employee, and the two layers behind
 * it agreed: `payslipSchema` stripped any key it did not declare, and the
 * Mongoose model is `strict`, so it dropped the rest. Making the inputs
 * editable WITHOUT widening both would have let an admin type a bank account,
 * press save, get a success toast, and lose every character — worse than the
 * disabled box it replaced. So the schema's job here is to PRESERVE these
 * fields, and that is what is asserted.
 */
import assert from "node:assert/strict";
import test, { describe } from "node:test";

import { payslipSchema } from "@/server/crud/hr-records.ts";

const OID = "6adf45fd460a54377d5435b3";

/** The fields the form now types, by section. */
const BASIC = {
  titles: "mr",
  firstName: "Priya",
  lastName: "Raman",
  email: "priya.raman@windzard.test",
  mobileNumber: "9876543210",
  altMobileNumber: "9876543211",
  location: "Chennai",
  role: "employee",
  joinedDate: "01-04-2024",
  relievedDate: "",
  relievedReason: "",
  shift: "day",
};

const BANK = {
  bankName: "State Bank",
  accountHolderName: "Priya Raman",
  accountNumber: "123456789012",
  ifscCode: "SBIN0001234",
  esiNumber: "ESI123",
  pfNumber: "PF123",
  aadhar: "123456789012",
  panNumber: "ABCDE1234F",
  esiPercentage: "0.75",
  pfPercentage: "12",
  tdsPercentage: "10",
  lopPerDay: "1000",
};

const EARNINGS = {
  basicSalary: "20000",
  hra: "8000",
  conveyance: "1600",
  telephoneAllowance: "500",
  otherAllowance: "900",
  stipend: "0",
};

const full = { user: OID, payslipDateAndTime: "2026-10", ...BASIC, ...BANK, ...EARNINGS };

describe("payslipSchema keeps the snapshot fields", () => {
  test("a full payslip parses", () => {
    const parsed = payslipSchema.safeParse(full);
    assert.equal(parsed.success, true, parsed.error?.issues?.[0]?.message);
  });

  for (const [section, fields] of [
    ["basic details", BASIC],
    ["bank and professional details", BANK],
    ["earnings", EARNINGS],
  ]) {
    test(`${section} survive parsing instead of being stripped`, () => {
      const parsed = payslipSchema.parse(full);
      for (const [key, value] of Object.entries(fields)) {
        // "" is dropped by the trim/optional chain, which is the existing
        // behaviour for every other string field on these records
        if (value === "") continue;
        assert.equal(parsed[key], value, `${key} must reach the database`);
      }
    });
  }

  test("the earnings behind ledger #12 are among them", () => {
    const parsed = payslipSchema.parse(full);
    for (const key of ["basicSalary", "hra", "conveyance", "telephoneAllowance", "otherAllowance"]) {
      assert.ok(parsed[key], `${key} is what the printed earnings column needs`);
    }
  });
});

describe("the caps match what the form would accept", () => {
  test("an over-long PAN is refused rather than truncated", () => {
    const parsed = payslipSchema.safeParse({ ...full, panNumber: "ABCDE1234FGHIJ" });
    assert.equal(parsed.success, false);
  });

  test("an over-long mobile number is refused", () => {
    const parsed = payslipSchema.safeParse({ ...full, mobileNumber: "98765432100000" });
    assert.equal(parsed.success, false);
  });

  test("an account number at the 18-digit limit is accepted", () => {
    const parsed = payslipSchema.safeParse({ ...full, accountNumber: "1".repeat(18) });
    assert.equal(parsed.success, true);
  });
});

describe("existing payslips stay saveable", () => {
  test("a payslip with none of the snapshot fields still parses", () => {
    // every one is optional, so a record written before this change is valid
    const parsed = payslipSchema.safeParse({
      user: OID,
      payslipDateAndTime: "2026-01",
      lossOfPay: "0",
      pf: "1800",
      totalEarnings: "31000",
    });
    assert.equal(parsed.success, true, parsed.error?.issues?.[0]?.message);
  });

  test("a legacy amount with a comma is kept as sent, not rejected", () => {
    const parsed = payslipSchema.safeParse({ ...full, basicSalary: "12,000" });
    assert.equal(parsed.success, true, "an old record must stay editable");
    assert.equal(parsed.data.basicSalary, "12,000");
  });

  test("a number on a string path is cast, as Mongoose did (§7.2)", () => {
    const parsed = payslipSchema.safeParse({ ...full, hra: 8000 });
    assert.equal(parsed.success, true);
    assert.equal(parsed.data.hra, "8000");
  });
});
