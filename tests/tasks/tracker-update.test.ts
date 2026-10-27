/*
 * N-13 — PUT /api/tasks/tracker must accept a partial body again.
 *
 *   node --import ./tests/auth/lib/alias-hook.mjs --test tests/tasks/tracker-update.test.ts
 *
 * The regression: this route validated against the FULL statusTrackerSchema,
 * so `{_id, currentStatus}` — which the legacy route accepted and applied —
 * was answered 400 "Invalid input: expected string, received undefined".
 *
 * Covered here: partial PUT, complete PUT, missing _id, and invalid input.
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { parseTrackerUpdate } from "../../src/features/tasks/tracker-update.ts";

const ID = "6ae02ffd73e96eadb35ddae0";
const TASK = "6ae02fee548b2b8057fa944b";

/** Narrows the result so a test can read `.update` without a cast. */
const expectOk = (result: ReturnType<typeof parseTrackerUpdate>) => {
  assert.equal(result.ok, true, `expected acceptance, got ${JSON.stringify(result)}`);
  if (!result.ok) throw new Error("unreachable");
  return result;
};
const expectRejected = (result: ReturnType<typeof parseTrackerUpdate>) => {
  assert.equal(result.ok, false, `expected rejection, got ${JSON.stringify(result)}`);
  if (result.ok) throw new Error("unreachable");
  return result;
};

describe("parseTrackerUpdate", () => {
  describe("partial body — the regression", () => {
    test("{_id, currentStatus} is accepted", () => {
      const result = expectOk(parseTrackerUpdate({ _id: ID, currentStatus: "Shortlisted" }));
      assert.equal(result.id, ID);
      assert.deepEqual(result.update, { currentStatus: "Shortlisted" });
    });

    test("only the supplied field is written — `task` is not sent, so it is absent", () => {
      const result = expectOk(parseTrackerUpdate({ _id: ID, remarks: "called back" }));
      assert.deepEqual(result.update, { remarks: "called back" });
      assert.ok(!("task" in result.update), "an unsent field must not reach the update");
      assert.ok(!("currentStatus" in result.update));
      assert.ok(!("previousStatus" in result.update));
    });

    test("a body carrying only _id is a no-op update, not an error", () => {
      const result = expectOk(parseTrackerUpdate({ _id: ID }));
      assert.deepEqual(result.update, {}, "nothing to write, and nothing is written");
    });

    test("_id never reaches the update", () => {
      const result = expectOk(parseTrackerUpdate({ _id: ID, currentStatus: "Hired" }));
      assert.ok(!("_id" in result.update), "_id must be stripped from the fields written");
    });
  });

  describe("complete body — must keep working exactly as before", () => {
    test("every field supplied is accepted and written", () => {
      const result = expectOk(
        parseTrackerUpdate({
          _id: ID,
          task: TASK,
          previousStatus: "Applied",
          currentStatus: "Shortlisted",
          remarks: "second interview",
        })
      );
      assert.equal(result.id, ID);
      assert.deepEqual(result.update, {
        task: TASK,
        previousStatus: "Applied",
        currentStatus: "Shortlisted",
        remarks: "second interview",
      });
    });

    test("unknown keys are stripped, so a body cannot set anything it likes", () => {
      const result = expectOk(
        parseTrackerUpdate({ _id: ID, currentStatus: "Hired", updatedBy: "6adf45fd460a54377d5435b3", __v: 99 })
      );
      assert.deepEqual(result.update, { currentStatus: "Hired" });
    });
  });

  describe("_id stays mandatory", () => {
    test("absent _id is refused with the id message", () => {
      const result = expectRejected(parseTrackerUpdate({ currentStatus: "Hired" }));
      assert.equal(result.status, 400);
      assert.equal(result.message, "An id is required");
    });

    test("an empty body is refused for the same reason", () => {
      const result = expectRejected(parseTrackerUpdate({}));
      assert.equal(result.status, 400);
      assert.equal(result.message, "An id is required");
    });

    test("a non-string _id is refused", () => {
      for (const id of [123, null, true, {}, []]) {
        const result = expectRejected(parseTrackerUpdate({ _id: id, currentStatus: "Hired" }));
        assert.equal(result.status, 400);
        assert.equal(result.message, "An id is required");
      }
    });
  });

  describe("a field that IS sent is still validated exactly as on create", () => {
    test("an empty currentStatus is still refused", () => {
      const result = expectRejected(parseTrackerUpdate({ _id: ID, currentStatus: "" }));
      assert.equal(result.status, 400);
      assert.equal(result.message, "A status is required");
    });

    test("a whitespace-only currentStatus is still refused", () => {
      assert.equal(expectRejected(parseTrackerUpdate({ _id: ID, currentStatus: "   " })).status, 400);
    });

    test("a malformed task reference is still refused", () => {
      const result = expectRejected(parseTrackerUpdate({ _id: ID, task: "not-an-object-id" }));
      assert.equal(result.status, 400);
      assert.equal(result.message, "Invalid id");
    });

    test("an over-long currentStatus is still refused", () => {
      assert.equal(expectRejected(parseTrackerUpdate({ _id: ID, currentStatus: "x".repeat(201) })).status, 400);
    });

    test("an over-long remarks is still refused", () => {
      assert.equal(expectRejected(parseTrackerUpdate({ _id: ID, remarks: "x".repeat(2001) })).status, 400);
    });

    test("a wrong-typed field is still refused", () => {
      assert.equal(expectRejected(parseTrackerUpdate({ _id: ID, remarks: { note: "x" } })).status, 400);
    });

    test("values are trimmed, as on create", () => {
      const result = expectOk(parseTrackerUpdate({ _id: ID, currentStatus: "  Hired  " }));
      assert.deepEqual(result.update, { currentStatus: "Hired" });
    });
  });

  describe("defensive input", () => {
    test("null and undefined bodies are refused, not thrown on", () => {
      assert.equal(expectRejected(parseTrackerUpdate(null)).message, "An id is required");
      assert.equal(expectRejected(parseTrackerUpdate(undefined)).message, "An id is required");
    });
  });
});
