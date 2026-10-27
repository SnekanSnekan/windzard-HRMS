/*
 * A-1 — session verification must agree with the legacy hydrated login read.
 *
 *   node --import ./tests/auth/lib/alias-hook.mjs --test tests/auth/account-state.test.ts
 *
 * The decision under test is the one that locked legacy users out: a document
 * with no `isActive` key is read with `.lean()`, which applies no schema
 * default, so `Boolean(undefined)` refused a user the sign-in path had just
 * admitted.
 *
 * The cases that matter are missing / true / false, and the several shapes a
 * legacy row can store a boolean in.
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { isAccountLive } from "../../src/server/auth/account-state.ts";

describe("isAccountLive", () => {
  describe("the three cases that decide a session", () => {
    test("isActive MISSING is active — the schema default a hydrated read applies", () => {
      assert.equal(isAccountLive({}), true);
      assert.equal(isAccountLive({ userType: "employee" } as { isActive?: unknown }), true);
    });

    test("isActive true is active", () => {
      assert.equal(isAccountLive({ isActive: true }), true);
    });

    test("isActive false is BLOCKED", () => {
      assert.equal(isAccountLive({ isActive: false }), false);
    });
  });

  describe("a deleted or unreadable account is blocked", () => {
    test("null account", () => assert.equal(isAccountLive(null), false));
    test("undefined account", () => assert.equal(isAccountLive(undefined), false));
  });

  describe("legacy stored shapes follow Mongoose's boolean cast", () => {
    // these are the values the one-line `account.isActive !== false` would
    // have wrongly admitted
    test('the STRING "false" is blocked', () => {
      assert.equal(isAccountLive({ isActive: "false" }), false);
    });
    test("the number 0 is blocked", () => {
      assert.equal(isAccountLive({ isActive: 0 }), false);
    });
    test('"no" and "0" are blocked', () => {
      assert.equal(isAccountLive({ isActive: "no" }), false);
      assert.equal(isAccountLive({ isActive: "0" }), false);
    });

    test('the STRING "true", "1", "yes" and the number 1 are active', () => {
      assert.equal(isAccountLive({ isActive: "true" }), true);
      assert.equal(isAccountLive({ isActive: "1" }), true);
      assert.equal(isAccountLive({ isActive: "yes" }), true);
      assert.equal(isAccountLive({ isActive: 1 }), true);
    });

    test("case and surrounding whitespace do not change the verdict", () => {
      assert.equal(isAccountLive({ isActive: " FALSE " }), false);
      assert.equal(isAccountLive({ isActive: "True" }), true);
    });
  });

  describe("anything unrecognised fails closed", () => {
    test("a stored null is blocked — Mongoose defaults only apply to undefined", () => {
      assert.equal(isAccountLive({ isActive: null }), false);
    });
    test("an object is blocked", () => {
      assert.equal(isAccountLive({ isActive: {} }), false);
    });
    test("an arbitrary string is blocked", () => {
      assert.equal(isAccountLive({ isActive: "maybe" }), false);
    });
  });
});
