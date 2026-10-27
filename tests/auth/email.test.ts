/*
 * A-3 — a duplicate email must be found whatever case it was stored in.
 *
 *   node --import ./tests/auth/lib/alias-hook.mjs --test tests/auth/email.test.ts
 *
 * `emailMatchFilter` builds the Mongo filter the registration routes use. The
 * filter is a RegExp, so these tests exercise it the way Mongo would: by
 * testing it against the stored string.
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { emailMatchFilter, escapeRegex } from "../../src/server/auth/email.ts";

/** What Mongo does with `{ email: /…/i }` against a stored value. */
const matches = (lookFor: string, stored: string) => emailMatchFilter(lookFor).email.test(stored);

describe("emailMatchFilter", () => {
  describe("mixed-case duplicates are found", () => {
    test("a legacy mixed-case row is found by its lower-case form", () => {
      assert.equal(matches("admin@demo.com", "Admin@Demo.com"), true);
    });
    test("and the other way round", () => {
      assert.equal(matches("Admin@Demo.com", "admin@demo.com"), true);
    });
    test("SHOUTING matches too", () => {
      assert.equal(matches("ADMIN@DEMO.COM", "admin@demo.com"), true);
    });
    test("an identical address still matches", () => {
      assert.equal(matches("admin@demo.com", "admin@demo.com"), true);
    });
  });

  describe("a different address is not a duplicate", () => {
    test("different local part", () => {
      assert.equal(matches("admin@demo.com", "employee@demo.com"), false);
    });
    test("different domain", () => {
      assert.equal(matches("admin@demo.com", "admin@other.com"), false);
    });
  });

  describe("it is an equality test, not a substring search", () => {
    // without the ^…$ anchors every one of these would be a false duplicate
    test("a stored address that merely ends with the lookup does not match", () => {
      assert.equal(matches("b@x.com", "ab@x.com"), false);
    });
    test("a stored address that merely starts with the lookup does not match", () => {
      assert.equal(matches("admin@demo.com", "admin@demo.community"), false);
    });
  });

  describe("regex metacharacters in the address are data, not pattern syntax", () => {
    test("a dot matches only a dot", () => {
      // unescaped, /^a.b@x.com$/i would match "axb@x.com"
      assert.equal(matches("a.b@x.com", "axb@x.com"), false);
      assert.equal(matches("a.b@x.com", "A.B@X.com"), true);
    });
    test("a plus-addressed alias is matched literally", () => {
      assert.equal(matches("user+tag@x.com", "User+Tag@x.com"), true);
      assert.equal(matches("user+tag@x.com", "usertag@x.com"), false);
    });
    test("a crafted value cannot inject a pattern", () => {
      assert.equal(matches(".*@.*", "anyone@anywhere.com"), false);
      assert.equal(matches(".*@.*", ".*@.*"), true);
    });
    test("every metacharacter is escaped", () => {
      assert.equal(escapeRegex("a.b*c+d?e^f$g{h}i(j)k|l[m]n\\o"), "a\\.b\\*c\\+d\\?e\\^f\\$g\\{h\\}i\\(j\\)k\\|l\\[m\\]n\\\\o");
    });
  });

  test("surrounding whitespace in the lookup is ignored", () => {
    assert.equal(matches("  admin@demo.com  ", "Admin@Demo.com"), true);
  });
});
