/*
 * Deletion policy for leave and payslip requests.
 *
 *   node --import ./tests/auth/lib/alias-hook.mjs --test tests/auth/request-delete-policy.test.mjs
 *
 * Policy, as approved:
 *   employee + own request + exactly "inprocessing"  → allowed
 *   employee + own request + any other status        → denied
 *   another employee's request, any status           → denied
 *   admin                                            → unchanged, anything
 *
 * The policy was written in terms of "Pending / Approved / Rejected /
 * Processed / Completed". The database has none of those words — both models
 * declare a bare `String` with no enum and the application stores only:
 *
 *   "inprocessing"  In Processing   (the schema default)
 *   "yes"           Approved
 *   "no"            Not Approved
 *
 * so these tests assert the real vocabulary. Deletion is ALLOWLISTED against
 * the single literal "inprocessing": blank, whitespace, "nil", null, missing,
 * differently-cased and unknown values are all denied, even though the screens
 * label some of them "In Processing".
 */
import assert from "node:assert/strict";
import test, { describe } from "node:test";

const { canDeleteRequest, isDecidedStatus, isPendingStatus, ownerIdOf, PENDING_STATUS, DECIDED_STATUSES } =
  await import("../../src/features/resources/request-status.ts");

const OWNER = "6adf45fd460a54377d5435b4";
const OTHER = "6adf45fd460a54377d5435b5";

const employee = { userId: OWNER, isAdmin: false };
const otherEmployee = { userId: OTHER, isAdmin: false };
const admin = { userId: "6adf45fd460a54377d5435b3", isAdmin: true };
const anonymous = { userId: null, isAdmin: false };

const own = (status) => ({ ownerId: OWNER, status });
const theirs = (status) => ({ ownerId: OTHER, status });

/** Every value that must NOT grant deletion. Named so a failure says which. */
const NOT_PENDING = [
  ["approved", "yes"],
  ["rejected", "no"],
  ["empty string", ""],
  ["whitespace", "   "],
  ["legacy nil", "nil"],
  ["null", null],
  ["undefined", undefined],
  ["missing key", Symbol("absent")], // handled specially below
  ["unknown word", "archived"],
  ["policy word Pending", "Pending"],
  ["policy word Processed", "Processed"],
  ["policy word Completed", "Completed"],
  ["different case", "InProcessing"],
  ["upper case", "INPROCESSING"],
  ["padded", " inprocessing "],
  ["trailing space", "inprocessing "],
  ["number zero", 0],
  ["number one", 1],
  ["true", true],
  ["object", {}],
  ["array", []],
];

/** Builds a row, honouring the "missing key" case. */
const rowFor = (ownerId, status) =>
  typeof status === "symbol" ? { ownerId } : { ownerId, status };

describe("the allowlist — exactly one value is pending", () => {
  test("the constant is the schema default", () => {
    assert.equal(PENDING_STATUS, "inprocessing");
  });

  test('only "inprocessing" is pending', () => {
    assert.equal(isPendingStatus("inprocessing"), true);
  });

  test("nothing else is pending — blank, nil, null, missing, unknown, cased, padded", () => {
    for (const [label, value] of NOT_PENDING) {
      const actual = typeof value === "symbol" ? isPendingStatus(undefined) : isPendingStatus(value);
      assert.equal(actual, false, `${label} must NOT be pending`);
    }
  });
});

describe("decided is narrower still, and is only used for the message", () => {
  test("only yes and no are decided", () => {
    assert.deepEqual([...DECIDED_STATUSES], ["yes", "no"]);
    assert.equal(isDecidedStatus("yes"), true);
    assert.equal(isDecidedStatus("no"), true);
  });

  test("an unrecognised value is neither pending NOR decided", () => {
    // this is the three-way partition: it must not be reported as "reviewed"
    for (const value of ["", "   ", "nil", null, undefined, "archived", "Completed"]) {
      assert.equal(isPendingStatus(value), false, `${JSON.stringify(value)} pending`);
      assert.equal(isDecidedStatus(value), false, `${JSON.stringify(value)} decided`);
    }
  });

  test("case and padding do not make a value decided either", () => {
    for (const value of ["YES", " yes ", "No"]) {
      assert.equal(isDecidedStatus(value), false, `${JSON.stringify(value)} must not count as decided`);
    }
  });
});

describe("ownerIdOf accepts both reference shapes", () => {
  test("a populated reference", () => assert.equal(ownerIdOf({ _id: OWNER, email: "e@x.com" }), OWNER));
  test("a raw id", () => assert.equal(ownerIdOf(OWNER), OWNER));
  test("absent", () => {
    assert.equal(ownerIdOf(undefined), "");
    assert.equal(ownerIdOf(null), "");
  });
});

describe("employee — their OWN request", () => {
  test('exactly "inprocessing": may delete', () => {
    assert.equal(canDeleteRequest(own("inprocessing"), employee), true);
  });

  test("every other status: may NOT delete", () => {
    for (const [label, value] of NOT_PENDING) {
      assert.equal(canDeleteRequest(rowFor(OWNER, value), employee), false, `own request, ${label}`);
    }
  });

  test("a populated requestedBy reference is matched, not just a raw id", () => {
    assert.equal(canDeleteRequest({ ownerId: { _id: OWNER }, status: "inprocessing" }, employee), true);
    assert.equal(canDeleteRequest({ ownerId: { _id: OTHER }, status: "inprocessing" }, employee), false);
  });
});

describe("employee — SOMEONE ELSE'S request", () => {
  test("may not delete it in any state, pending included", () => {
    assert.equal(canDeleteRequest(theirs("inprocessing"), employee), false);
    for (const [label, value] of NOT_PENDING) {
      assert.equal(canDeleteRequest(rowFor(OTHER, value), employee), false, `other's request, ${label}`);
    }
  });

  test("mirrored: the other employee cannot delete this one's pending request", () => {
    assert.equal(canDeleteRequest(own("inprocessing"), otherEmployee), false);
  });
});

describe("admin — unchanged permissions", () => {
  test("may delete any request in any state, their own or not", () => {
    assert.equal(canDeleteRequest(own("inprocessing"), admin), true);
    assert.equal(canDeleteRequest(theirs("inprocessing"), admin), true);
    for (const [label, value] of NOT_PENDING) {
      assert.equal(canDeleteRequest(rowFor(OWNER, value), admin), true, `admin, own, ${label}`);
      assert.equal(canDeleteRequest(rowFor(OTHER, value), admin), true, `admin, other, ${label}`);
    }
  });

  test("the strict allowlist does not restrict an admin", () => {
    assert.equal(canDeleteRequest(theirs(""), admin), true);
    assert.equal(canDeleteRequest(theirs("yes"), admin), true);
  });
});

describe("no session", () => {
  test("anonymous may never delete", () => {
    for (const row of [own("inprocessing"), own("yes"), theirs("inprocessing")]) {
      assert.equal(canDeleteRequest(row, anonymous), false);
    }
  });

  test("a missing user id is not treated as matching a missing owner", () => {
    // the trap: "" === "" would let a session with no id delete an ownerless row
    assert.equal(canDeleteRequest({ ownerId: undefined, status: "inprocessing" }, anonymous), false);
    assert.equal(canDeleteRequest({ ownerId: "", status: "inprocessing" }, { userId: "", isAdmin: false }), false);
  });
});

describe("the server wires the real status field for each resource", () => {
  const read = async (path) =>
    (await import("node:fs/promises")).readFile(new URL(path, import.meta.url), "utf8");

  test("leave requests use approvalStatus, payslip requests use status", async () => {
    const source = await read("../../src/server/crud/hr-records.ts");
    const leave = source.slice(source.indexOf("leaveRequests:"), source.indexOf("payslipRequests:"));
    const payslip = source.slice(source.indexOf("payslipRequests:"), source.indexOf("payslips:"));

    assert.match(leave, /employeeDelete: true/);
    assert.match(leave, /employeeDeleteStatusField: "approvalStatus"/);
    assert.match(payslip, /employeeDelete: true/);
    assert.match(payslip, /employeeDeleteStatusField: "status"/);
  });

  test("no other resource opts an employee into deleting", async () => {
    const source = await read("../../src/server/crud/hr-records.ts");
    assert.equal(
      (source.match(/employeeDelete: true/g) ?? []).length,
      2,
      "only leave requests and payslip requests may be deleted by their owner"
    );
  });

  test("the DELETE handler allowlists on isPendingStatus, not on isDecidedStatus", async () => {
    const source = await read("../../src/server/crud/resource-route.ts");
    const handler = source.slice(source.indexOf("export function resourceItemRoute"));
    // the deny test must be the allowlist; isDecidedStatus may only pick the message
    assert.match(handler, /!isPendingStatus\(/, "deletion must be gated on isPendingStatus");
    assert.ok(
      !/if \([^)]*isDecidedStatus\([^)]*\)\) \{\s*return/.test(handler),
      "isDecidedStatus must not be the gate; it only chooses the refusal message"
    );
  });

  test("the DELETE handler checks ownership BEFORE status, so another employee's state never leaks", async () => {
    const source = await read("../../src/server/crud/resource-route.ts");
    const handler = source.slice(source.indexOf("export function resourceItemRoute"));
    const notFound = handler.indexOf("errors.notFound");
    const forbidden = handler.indexOf("errors.forbidden");
    const decided = handler.indexOf("errors.requestDecided");

    assert.ok(notFound > -1 && forbidden > -1 && decided > -1, "all three refusals must be present");
    assert.ok(notFound < forbidden, "a missing row must answer 404 before any ownership message");
    assert.ok(forbidden < decided, "ownership must be refused before the status is consulted");
  });

  test("both screens use the shared rule rather than their own copy", async () => {
    for (const path of ["../../src/features/leave-requests/config.tsx", "../../src/features/payslips/payslip-requests.tsx"]) {
      const source = await read(path);
      assert.match(source, /canDeleteRequest/, `${path} must delegate to the shared rule`);
      assert.ok(
        !/"inprocessing"/.test(source.slice(source.indexOf("canDeleteRow"))),
        `${path} must not re-implement the status literal at the call site`
      );
    }
  });
});
