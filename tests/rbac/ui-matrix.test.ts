/*
 * RBAC T10–T12 — the role editor's pure helpers (src/features/rbac/matrix.ts).
 *
 *   node --import ./tests/auth/lib/alias-hook.mjs --test tests/rbac/ui-matrix.test.ts
 *
 * Offline: no React, no network.
 */
import { describe, test } from "node:test";
import assert from "node:assert/strict";

import {
  auditSentence,
  changeCount,
  cleanGrants,
  columnState,
  diffGrants,
  diffIds,
  everyGrant,
  groupModules,
  isSensitiveRole,
  rowState,
  sameIds,
  snapshotGrants,
  snapshotRoles,
  toggleAction,
  toggleColumn,
  toggleRow,
  touchesSensitive,
} from "../../src/features/rbac/matrix.ts";
import { MODULES } from "../../src/lib/rbac/catalogue.ts";

describe("ticking boxes", () => {
  test("ticking any action also ticks view", () => {
    assert.deepEqual(toggleAction({}, "LV-REQ", "approve", true), { "LV-REQ": ["view", "approve"] });
  });

  test("actions come back in catalogue order", () => {
    let g = toggleAction({}, "LV-REQ", "export", true);
    g = toggleAction(g, "LV-REQ", "create", true);
    assert.deepEqual(g["LV-REQ"], ["view", "create", "export"]);
  });

  test("unticking view clears the whole row", () => {
    const g = { "LV-REQ": ["view", "create", "approve"] as const };
    assert.deepEqual(toggleAction(cleanGrants(g), "LV-REQ", "view", false), {});
  });

  test("unticking another action keeps view", () => {
    const g = cleanGrants({ "LV-REQ": ["view", "approve"] });
    assert.deepEqual(toggleAction(g, "LV-REQ", "approve", false), { "LV-REQ": ["view"] });
  });

  test("an unsupported action is ignored", () => {
    const g = cleanGrants({ "HR-DIR": ["view"] });
    assert.equal(toggleAction(g, "HR-DIR", "delete", true), g);
  });

  test("the input is never mutated", () => {
    const g = cleanGrants({ "LV-REQ": ["view"] });
    toggleAction(g, "LV-REQ", "approve", true);
    assert.deepEqual(g, { "LV-REQ": ["view"] });
  });
});

describe("row and column toggles", () => {
  test("a row toggles every supported action, or none", () => {
    assert.deepEqual(toggleRow({}, "HR-PAY", true), { "HR-PAY": ["view", "edit"] });
    assert.deepEqual(toggleRow({ "HR-PAY": ["view", "edit"] }, "HR-PAY", false), {});
  });

  test("row state", () => {
    assert.equal(rowState({}, "HR-PAY"), "none");
    assert.equal(rowState({ "HR-PAY": ["view"] }, "HR-PAY"), "some");
    assert.equal(rowState({ "HR-PAY": ["view", "edit"] }, "HR-PAY"), "all");
  });

  test("a column only touches modules supporting the action, and implies view", () => {
    const g = toggleColumn({}, ["HR-DIR", "HR-EMP", "HR-PAY"], "delete", true);
    assert.deepEqual(g, { "HR-EMP": ["view", "delete"] });
    assert.equal(columnState(g, ["HR-DIR", "HR-EMP", "HR-PAY"], "delete"), "all");
    assert.equal(columnState(g, ["HR-DIR", "HR-EMP", "HR-PAY"], "view"), "some");
    assert.equal(columnState(g, ["HR-DIR"], "approve"), "none");
  });

  test("unticking the view column clears those rows", () => {
    const g = cleanGrants({ "HR-EMP": ["view", "edit"], "HR-PAY": ["view"], "LV-REQ": ["view"] });
    assert.deepEqual(toggleColumn(g, ["HR-EMP", "HR-PAY"], "view", false), { "LV-REQ": ["view"] });
  });
});

describe("cleaning", () => {
  test("unknown modules and actions are dropped, view implied", () => {
    assert.deepEqual(cleanGrants({ "NOPE": ["view"], "HR-DIR": ["delete"], "LV-REQ": ["approve"] }), { "LV-REQ": ["view", "approve"] });
  });

  test("everyGrant covers every module", () => {
    const all = everyGrant();
    assert.equal(Object.keys(all).length, MODULES.length);
  });
});

describe("search and grouping", () => {
  test("groups keep catalogue order", () => {
    const groups = groupModules();
    assert.equal(groups[0].group, "People");
    assert.equal(groups.reduce((n, g) => n + g.modules.length, 0), MODULES.length);
  });

  test("matches name or key, case-insensitive", () => {
    assert.deepEqual(groupModules("leave").flatMap((g) => g.modules.map((m) => m.key)), ["LV-REQ", "SS-LV"]);
    assert.deepEqual(groupModules("hr-pay").flatMap((g) => g.modules.map((m) => m.key)), ["HR-PAY"]);
    assert.deepEqual(groupModules("zzz"), []);
  });
});

describe("diffing", () => {
  const before = cleanGrants({ "LV-REQ": ["view", "approve"], "HR-PAY": ["view"] });
  const after = cleanGrants({ "LV-REQ": ["view", "export"], "TK-TSK": ["view"] });

  test("granted and removed per module", () => {
    const diff = diffGrants(before, after);
    assert.deepEqual(diff.granted, [
      { module: "LV-REQ", actions: ["export"] },
      { module: "TK-TSK", actions: ["view"] },
    ]);
    assert.deepEqual(diff.removed, [
      { module: "HR-PAY", actions: ["view"] },
      { module: "LV-REQ", actions: ["approve"] },
    ]);
    assert.equal(changeCount(diff), 4);
  });

  test("sensitive detection", () => {
    assert.equal(touchesSensitive(diffGrants(before, after)), true); // HR-PAY
    assert.equal(touchesSensitive(diffGrants({}, { "LV-REQ": ["view"] })), false);
    assert.equal(changeCount(diffGrants(before, before)), 0);
  });

  test("a sensitive role", () => {
    assert.equal(isSensitiveRole({ superAdmin: true, grants: {} }), true);
    assert.equal(isSensitiveRole({ grants: { "HR-EMP": ["view"] } }), true);
    assert.equal(isSensitiveRole({ grants: { "LV-REQ": ["view", "approve"] } }), false);
    assert.equal(isSensitiveRole({ grants: { "HR-EMP": [] } }), false);
  });

  test("id lists", () => {
    assert.deepEqual(diffIds(["a", "b"], ["b", "c"]), { added: ["c"], removed: ["a"] });
    assert.equal(sameIds(["a", "b"], ["b", "a"]), true);
    assert.equal(sameIds(["a"], ["a", "b"]), false);
  });
});

describe("audit snapshots", () => {
  test("grants in every stored form", () => {
    assert.deepEqual(snapshotGrants({ grants: { "LV-REQ": ["view"] } }), { "LV-REQ": ["view"] });
    assert.deepEqual(snapshotGrants({ permissions: ["LV-REQ:view", "LV-REQ:approve"] }), { "LV-REQ": ["view", "approve"] });
    assert.deepEqual(snapshotGrants({ permissions: [{ module: "HR-PAY", action: "edit" }] }), { "HR-PAY": ["view", "edit"] });
    assert.deepEqual(snapshotGrants({ "LV-REQ": ["view"] }), { "LV-REQ": ["view"] });
    assert.equal(snapshotGrants({ superAdmin: true })?.["AD-ROL"]?.length, 4);
    assert.equal(snapshotGrants(null), null);
    assert.equal(snapshotGrants({ name: "x" }), null);
  });

  test("roles by name, by id with a lookup, or by key", () => {
    const names = new Map([["r1", "Recruiter"]]);
    assert.deepEqual(snapshotRoles({ roles: [{ _id: "r1", name: "Recruiter" }] }), ["Recruiter"]);
    assert.deepEqual(snapshotRoles({ roleIds: ["r1", "r2"] }, names), ["Recruiter", "r2"]);
    assert.deepEqual(snapshotRoles({ roleKeys: ["employee"] }), ["employee"]);
    assert.equal(snapshotRoles(null), null);
  });
});

describe("audit sentences", () => {
  test("permissions granted", () => {
    assert.equal(
      auditSentence({
        entityType: "role_permissions",
        operation: "update",
        entityName: "Recruiter",
        before: { grants: { "LV-REQ": ["view"] } },
        after: { grants: { "LV-REQ": ["view", "approve"] } },
      }),
      "Granted LV-REQ approve to Recruiter"
    );
  });

  test("permissions granted and removed", () => {
    assert.equal(
      auditSentence({
        entityType: "role_permissions",
        operation: "update",
        entityName: "Recruiter",
        before: { permissions: ["HR-PAY:view"] },
        after: { permissions: ["LV-REQ:view"] },
      }),
      "Granted LV-REQ view to Recruiter; removed HR-PAY view from Recruiter"
    );
  });

  test("roles assigned", () => {
    assert.equal(
      auditSentence(
        { entityType: "user_roles", operation: "update", entityName: "Priya", before: { roleIds: ["e"] }, after: { roleIds: ["e", "r"] } },
        new Map([["e", "Employee"], ["r", "Recruiter"]])
      ),
      "Assigned Recruiter to Priya"
    );
  });

  test("roles removed", () => {
    assert.equal(
      auditSentence({ entityType: "user_roles", operation: "update", entityName: "Priya", before: { roles: [{ _id: "1", name: "Admin" }, { _id: "2", name: "Employee" }] }, after: { roles: [{ _id: "2", name: "Employee" }] } }),
      "Removed Admin from Priya"
    );
  });

  test("role lifecycle", () => {
    assert.equal(auditSentence({ entityType: "role", operation: "create", entityName: "Recruiter" }), "Created role Recruiter");
    assert.equal(auditSentence({ entityType: "role", operation: "delete", entityName: "Recruiter" }), "Deleted role Recruiter");
    assert.equal(
      auditSentence({ entityType: "role", operation: "update", entityName: "Hiring", before: { name: "Recruiter" }, after: { name: "Hiring" } }),
      "Renamed role Recruiter to Hiring"
    );
  });
});
