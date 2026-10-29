/**
 * The employee record's tabs must between them show every field the form has.
 *
 *   node --import ./tests/auth/lib/alias-hook.mjs --test tests/forms/user-record-layout.test.mjs
 *
 * Offline: two arrays and a lookup. No database, no network, no rendering.
 *
 * WHY THIS EXISTS
 * The record page follows the profile page and puts the sections behind tabs,
 * so each field is on exactly one of them. A field left out of every tab is
 * then simply absent from the record — the page still renders, nothing throws,
 * and nobody finds out until an employee's PAN cannot be looked up. ./fields is
 * edited often, so this walks the layout data and the form's own field list and
 * asserts they describe the same set.
 */
import assert from "node:assert/strict";
import test, { describe } from "node:test";

import { allFields, educationRepeater, experienceRepeater, sections } from "@/features/users/fields.ts";
import {
  HIDDEN_FIELDS,
  IDENTITY_FIELDS,
  RECORD_TABS,
  displayedFieldNames,
  expectedFieldNames,
  fieldIcon,
  identityFields,
  workFields,
} from "@/features/users/record-layout.ts";

const sectionFields = (id) => sections.find((item) => item.id === id)?.fields ?? [];

/*
 * A lucide icon is `forwardRef(...)`, which is an OBJECT carrying $$typeof,
 * not a function — so `typeof icon === "function"` fails on every one of them.
 * This asks the question that matters: would React render it?
 */
const isComponent = (icon) =>
  typeof icon === "function" || (typeof icon === "object" && icon !== null && "$$typeof" in icon);
const repeaterNames = [...educationRepeater.fields, ...experienceRepeater.fields].map((field) => field.name);

describe("nothing falls off the record", () => {
  test("every field the form collects is shown somewhere, exactly once", () => {
    const shown = displayedFieldNames(sectionFields, []);
    const duplicates = shown.filter((name, index) => shown.indexOf(name) !== index);
    assert.deepEqual(duplicates, [], "a field is printed twice");
    assert.deepEqual([...shown].sort(), [...expectedFieldNames()].sort());
  });

  /*
   * The identity card and the Work tab both draw on `basic`, and the Work tab
   * is defined as the remainder — so this is the pair that would break first
   * if someone added a field to IDENTITY_FIELDS and forgot the subtraction.
   */
  test("the identity card and the Work tab partition the basic section", () => {
    const basic = sectionFields("basic");
    const identity = identityFields(basic).map((f) => f.name);
    const work = workFields(basic).map((f) => f.name);
    assert.equal(new Set([...identity, ...work]).size, identity.length + work.length, "they overlap");
    assert.deepEqual(
      [...identity, ...work].sort(),
      basic.map((f) => f.name).filter((n) => !HIDDEN_FIELDS.includes(n)).sort()
    );
  });

  test("the identity card keeps the order this module sets, not the form's", () => {
    assert.deepEqual(identityFields(sectionFields("basic")).map((f) => f.name), [...IDENTITY_FIELDS]);
  });

  /*
   * The password is the one deliberate omission: `toFormState` blanks it and
   * the API never returns it, so the row could only read "Password -", which
   * on a record page claims the employee has no password.
   */
  test("the password is left out on purpose, and it is the only omission", () => {
    assert.deepEqual([...HIDDEN_FIELDS], ["password"]);
    const shown = displayedFieldNames(sectionFields, []);
    assert.ok(!shown.includes("password"));
    const missing = allFields.map((f) => f.name).filter((n) => !shown.includes(n));
    assert.deepEqual(missing, ["password"]);
  });

  test("every repeater field is reachable too", () => {
    const names = displayedFieldNames(sectionFields, repeaterNames);
    for (const name of repeaterNames) assert.ok(names.includes(name), `${name} is not shown`);
  });
});

describe("every row gets a chip", () => {
  test("no field falls through to nothing", () => {
    for (const field of [...allFields, ...educationRepeater.fields, ...experienceRepeater.fields]) {
      assert.ok(isComponent(fieldIcon(field)), `${field.name} (${field.kind}) has no icon`);
    }
  });

  /* A date should not come out wearing a rupee sign. */
  test("the kind decides it when the name says nothing", () => {
    assert.equal(fieldIcon({ name: "someNewDate", kind: "date" }), fieldIcon({ name: "anotherDate", kind: "date" }));
    assert.notEqual(fieldIcon({ name: "x", kind: "date" }), fieldIcon({ name: "y", kind: "amount" }));
  });

  test("a name override wins over the kind", () => {
    assert.notEqual(fieldIcon({ name: "bankName", kind: "text" }), fieldIcon({ name: "religion", kind: "text" }));
  });
});

describe("the tabs themselves", () => {
  test("five tabs, in the order the form collects the sections", () => {
    assert.deepEqual(RECORD_TABS.map((tab) => tab.id), ["work", "personal", "pay", "history", "documents"]);
  });

  test("every tab has a label, an icon and at least one card", () => {
    for (const tab of RECORD_TABS) {
      assert.ok(tab.label, `${tab.id} has no label`);
      assert.ok(isComponent(tab.icon), `${tab.id} has no icon`);
      assert.ok(tab.cards.length > 0, `${tab.id} has no cards`);
      for (const card of tab.cards) {
        assert.ok(card.title, `a card of ${tab.id} has no title`);
        assert.ok(isComponent(card.icon), `${card.title} has no icon`);
        if (card.body === "section") assert.ok(sectionFields(card.section).length > 0, `${card.section} is not a section of ./fields`);
      }
    }
  });

  test("card ids are unique, since they key the headings", () => {
    const ids = RECORD_TABS.flatMap((tab) => tab.cards.map((card) => card.id));
    assert.equal(new Set(ids).size, ids.length);
  });
});
