/*
 * RBAC T1 — the module catalogue and the default matrix, pinned.
 *
 *   node --import ./tests/auth/lib/alias-hook.mjs --test tests/rbac/catalogue.test.ts
 *
 * The two tables below ARE the spec. Changing src/lib/rbac/catalogue.ts or
 * src/lib/rbac/default-matrix.ts fails this file until the table here is updated
 * in the same commit, on purpose, with product-owner sign-off.
 *
 * Letters: V view · C create · E edit · D delete · A approve · X export
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";

import {
  ACTIONS,
  MODULES,
  GrantError,
  allGrants,
  intersectCatalogue,
  normaliseGrants,
  supports,
} from "../../src/lib/rbac/catalogue.ts";
import { SYSTEM_ROLES, defaultGrantsFor, systemRoleForUserType } from "../../src/lib/rbac/default-matrix.ts";

const LETTER = { view: "V", create: "C", edit: "E", delete: "D", approve: "A", export: "X" } as const;
const letters = (actions: readonly string[] = []) =>
  actions.length ? actions.map((a) => LETTER[a as keyof typeof LETTER]).join(" ") : "—";

/** key → [supported actions, sensitive?, Admin default, Employee default] */
const SPEC: Record<string, [string, boolean, string, string]> = {
  "HR-DIR": ["V", false, "V", "V"],
  "HR-EMP": ["V C E D X", true, "V C E D X", "—"],
  "HR-PAY": ["V E", true, "V E", "—"],
  "HR-DOC": ["V C E D", true, "V C E D", "—"],
  "HR-ORG": ["V C E D", false, "V C E D", "—"],
  "LV-POL": ["V C E D", false, "V C E D", "—"],
  "AT-ATT": ["V C E D X", false, "V C E D X", "—"],
  "LV-REQ": ["V C E D A X", false, "V C E D A X", "—"],
  "PY-PSL": ["V C E D X", true, "V C E D X", "—"],
  "PY-REQ": ["V C E D A X", false, "V C E D A X", "—"],
  "LT-TPL": ["V C E D", false, "V C E D", "—"],
  "LT-ISS": ["V C E D X", true, "V C E D X", "—"],
  "TK-TSK": ["V C E D X", false, "V C E D X", "—"],
  "TK-MST": ["V C E D", false, "V C E D", "—"],
  "SL-TSK": ["V C E D X", false, "V C E D X", "—"],
  "SL-MST": ["V C E D", false, "V C E D", "—"],
  "RC-JOB": ["V C E D", false, "V C E D", "—"],
  "RC-CAN": ["V E D X", false, "V E D X", "—"],
  "CM-NTC": ["V C E D", false, "V C E D", "—"],
  "SS-PRF": ["V E", false, "V E", "V E"],
  "SS-ATT": ["V C", false, "V C", "V C"],
  "SS-LV": ["V C E D", false, "V C E D", "V C E D"],
  "SS-PSL": ["V C E D", false, "V C E D", "V C E D"],
  "SS-TSK": ["V C E", false, "V C E", "V C E"],
  "SS-SLS": ["V E", false, "V E", "V E"],
  "SS-LTR": ["V", false, "V", "V"],
  "AD-ROL": ["V C E D", true, "V C E D", "—"],
  "AD-USR": ["V C E D", true, "V C E D", "—"],
  "AD-AUD": ["V X", false, "V X", "—"],
};

describe("catalogue (snapshot)", () => {
  test("the module list is exactly the spec, in order", () => {
    assert.deepEqual(
      MODULES.map((m) => m.key),
      Object.keys(SPEC)
    );
  });

  for (const m of MODULES) {
    test(`${m.key} supports ${SPEC[m.key]?.[0]}`, () => {
      assert.equal(letters(m.actions), SPEC[m.key][0]);
      assert.equal(m.sensitive, SPEC[m.key][1], "sensitive flag");
    });
  }

  test("every module supports view, and only catalogue actions", () => {
    for (const m of MODULES) {
      assert.ok(m.actions.includes("view"), `${m.key} has no view`);
      for (const a of m.actions) assert.ok((ACTIONS as readonly string[]).includes(a), `${m.key}: ${a}`);
    }
  });

  test("self-service modules are exactly the SS-* keys", () => {
    for (const m of MODULES) assert.equal(Boolean("selfService" in m && m.selfService), m.key.startsWith("SS-"), m.key);
  });
});

describe("default matrix (snapshot)", () => {
  test("there are exactly two system roles: admin and employee", () => {
    assert.deepEqual(
      SYSTEM_ROLES.map((r) => [r.key, r.superAdmin]),
      [
        ["admin", true],
        ["employee", false],
      ]
    );
  });

  const admin = defaultGrantsFor("admin");
  const employee = defaultGrantsFor("employee");

  for (const key of Object.keys(SPEC)) {
    test(`${key}: Admin ${SPEC[key][2]} · Employee ${SPEC[key][3]}`, () => {
      assert.equal(letters(admin[key as keyof typeof admin]), SPEC[key][2], "Admin");
      assert.equal(letters(employee[key as keyof typeof employee]), SPEC[key][3], "Employee");
    });
  }

  test("the stored Employee matrix is already normalised", () => {
    assert.deepEqual(normaliseGrants(employee), employee);
  });

  test("Admin is every supported action on every module", () => {
    assert.deepEqual(admin, allGrants());
  });

  test("legacy userType maps to a system role", () => {
    assert.equal(systemRoleForUserType("employer"), "admin");
    assert.equal(systemRoleForUserType("employee"), "employee");
    assert.equal(systemRoleForUserType(undefined), "employee");
    assert.equal(systemRoleForUserType("anything-else"), "employee");
  });
});

describe("normaliseGrants (saving a matrix)", () => {
  test("any action implies view (A1 / R2)", () => {
    assert.deepEqual(normaliseGrants({ "LV-REQ": ["approve"] }), { "LV-REQ": ["view", "approve"] });
  });

  test("actions come back in catalogue order, de-duplicated", () => {
    assert.deepEqual(normaliseGrants({ "TK-TSK": ["export", "edit", "edit", "view"] }), {
      "TK-TSK": ["view", "edit", "export"],
    });
  });

  test("an empty row is dropped", () => {
    assert.deepEqual(normaliseGrants({ "TK-TSK": [] }), {});
  });

  test("an unsupported action is rejected (R3)", () => {
    assert.throws(
      () => normaliseGrants({ "HR-DIR": ["delete"] }),
      (e: unknown) => e instanceof GrantError && e.code === "UNSUPPORTED_ACTION" && e.details.action === "delete"
    );
  });

  test("an action outside the catalogue is rejected", () => {
    assert.throws(
      () => normaliseGrants({ "TK-TSK": ["publish"] }),
      (e: unknown) => e instanceof GrantError && e.code === "UNSUPPORTED_ACTION"
    );
  });

  test("an unknown module is rejected", () => {
    assert.throws(
      () => normaliseGrants({ "PY-RUN": ["view"] }),
      (e: unknown) => e instanceof GrantError && e.code === "UNKNOWN_MODULE"
    );
  });
});

describe("intersectCatalogue (reading a stored matrix)", () => {
  test("drops unknown modules and unsupported actions silently", () => {
    assert.deepEqual(intersectCatalogue({ "PY-RUN": ["view"], "HR-DIR": ["view", "delete"], "AD-AUD": ["export"] }), {
      "HR-DIR": ["view"],
      "AD-AUD": ["export"],
    });
  });

  test("supports() answers from the catalogue", () => {
    assert.equal(supports("LV-REQ", "approve"), true);
    assert.equal(supports("HR-DIR", "create"), false);
    assert.equal(supports("NOPE", "view"), false);
  });
});
