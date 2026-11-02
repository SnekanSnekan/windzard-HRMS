/*
 * A task filter carrying more than one value, through one query parameter.
 *
 *   node --import ./tests/auth/lib/alias-hook.mjs --test tests/tasks/filter-values.test.ts
 *
 * Offline: the encoder alone. No server, no network.
 *
 * The filters are one string each — that is what the legacy API reads and what
 * keeps a filtered list shareable as a URL — so several values have to travel
 * inside one. The obvious `join(",")` is what this exists to avoid: a client
 * is called "Acme, Inc." and a status reads "Interview, round 2", and naive
 * splitting turns one filter into two that match nothing.
 *
 * The property that matters is the round trip: whatever goes in comes back
 * out, for every value the data actually contains.
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { decodeFilterValues, encodeFilterValues, toggleFilterValue } from "@/features/tasks/filter-values";

const roundTrip = (values: string[]) => decodeFilterValues(encodeFilterValues(values));

describe("one value behaves exactly as it always did", () => {
  test("a plain value encodes to itself, so old links still work", () => {
    assert.equal(encodeFilterValues(["Shortlisted"]), "Shortlisted");
    assert.deepEqual(decodeFilterValues("Shortlisted"), ["Shortlisted"]);
  });

  test("an empty filter is no values, not one empty one", () => {
    assert.deepEqual(decodeFilterValues(""), []);
    assert.equal(encodeFilterValues([]), "");
    assert.equal(encodeFilterValues([""]), "");
  });
});

describe("several values", () => {
  test("two and three round-trip", () => {
    assert.deepEqual(roundTrip(["Shortlisted", "Joined"]), ["Shortlisted", "Joined"]);
    assert.deepEqual(roundTrip(["a", "b", "c"]), ["a", "b", "c"]);
  });

  test("order is kept, because the menu shows it back", () => {
    assert.deepEqual(roundTrip(["Zebra", "Apple"]), ["Zebra", "Apple"]);
  });
});

describe("values that contain the separator", () => {
  /* the whole reason this module exists */
  test("a comma inside a value does not split it", () => {
    assert.deepEqual(roundTrip(["Acme, Inc."]), ["Acme, Inc."]);
    assert.deepEqual(roundTrip(["Acme, Inc.", "Nova"]), ["Acme, Inc.", "Nova"]);
    assert.deepEqual(roundTrip(["Interview, round 2", "Joined"]), ["Interview, round 2", "Joined"]);
  });

  test("a backslash survives, including next to a comma", () => {
    assert.deepEqual(roundTrip(["back\\slash"]), ["back\\slash"]);
    assert.deepEqual(roundTrip(["ends with\\", "next"]), ["ends with\\", "next"]);
    assert.deepEqual(roundTrip(["a\\,b", "c"]), ["a\\,b", "c"]);
  });

  /*
   * The sensitivity check: the encoded form really is escaped, so the tests
   * above are not passing against something that quietly kept one value.
   */
  test("the encoded string escapes the comma rather than avoiding it", () => {
    const encoded = encodeFilterValues(["Acme, Inc.", "Nova"]);
    assert.equal(encoded, "Acme\\, Inc.,Nova");
    assert.equal(encoded.split(",").length, 3, "a naive split sees three values, which is the bug");
    assert.equal(decodeFilterValues(encoded).length, 2, "and this decoder sees two");
  });

  test("regex metacharacters are untouched — escaping those is the server's job", () => {
    for (const value of ["a.b", "C++", "Acme (India)", "3.5", "^start", "a|b"]) {
      assert.deepEqual(roundTrip([value]), [value], value);
    }
  });
});

describe("toggling, which is what the menu does", () => {
  test("adds a value that is not there", () => {
    assert.deepEqual(decodeFilterValues(toggleFilterValue("", "Joined")), ["Joined"]);
    assert.deepEqual(decodeFilterValues(toggleFilterValue("Shortlisted", "Joined")), ["Shortlisted", "Joined"]);
  });

  test("removes one that is", () => {
    const two = encodeFilterValues(["Shortlisted", "Joined"]);
    assert.deepEqual(decodeFilterValues(toggleFilterValue(two, "Shortlisted")), ["Joined"]);
  });

  test("removing the last one empties the filter", () => {
    assert.equal(toggleFilterValue("Joined", "Joined"), "");
  });

  test("a value holding a comma toggles off again, not just on", () => {
    const added = toggleFilterValue("Nova", "Acme, Inc.");
    assert.deepEqual(decodeFilterValues(added), ["Nova", "Acme, Inc."]);
    assert.deepEqual(decodeFilterValues(toggleFilterValue(added, "Acme, Inc.")), ["Nova"]);
  });
});
