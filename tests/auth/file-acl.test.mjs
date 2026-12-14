/**
 * The document-level file-access matrix, as a unit test.
 *
 *   node --import ./tests/auth/lib/alias-hook.mjs --test tests/auth/file-acl.test.mjs
 *
 * This tests src/server/storage/authorize.ts directly, against the `Session`
 * shape the NextAuth facade now produces — identity plus RBAC `access`. The
 * two system roles must reproduce the old admin/employee matrix exactly; a
 * custom role gets exactly what its grants say (last section).
 *
 * It exists because the matrix cannot be verified over HTTP: /api/files/sign
 * answers a forbidden key and an unsignable one identically (both `null`, by
 * design — so the endpoint cannot be used to probe for files), and a signed URL
 * for an object that is not in the bucket is also null. An HTTP probe therefore
 * cannot tell "denied" from "permitted but absent", which is exactly the
 * distinction that matters here. The real session wiring is covered instead by
 * the 63-case HTTP baseline and by the revocation checks in verify-identity.mjs.
 *
 * Expectations come from the matrix documented in authorize.ts itself:
 *
 *   job-applications   RC-CAN:view         (résumés)
 *   user-documents     HR-DOC:view         (PAN / Aadhaar / documentChecklist)
 *   employee-letters   LT-ISS:view, or the owner with SS-LTR:view
 *   payslips           PY-PSL:view, or the owner with SS-PSL:view
 *   user-photos        any signed-in user
 *   tasks / notices / events / sales-tasks
 *                      any signed-in user
 */

import { test } from "node:test";
import assert from "node:assert/strict";

import { canDeleteObject, canReadObject, canUploadAs } from "../../src/server/storage/authorize.ts";
import { bucketFor } from "../../src/server/storage/paths.ts";
import { adminSession, customSession, employeeSession } from "../api/lib/sessions.mjs";

const OWNER = "6adb569e549779b9ac921d19";
const OTHER = "6adb569e549779b9ac921d1a";

const admin = adminSession("6adb569e549779b9ac921d00");
const ownerEmployee = employeeSession(OWNER);
const otherEmployee = employeeSession(OTHER);
/** A session with no access at all (and no userType) — must be denied, never defaulted up. */
const roleless = { _id: OWNER };
/** A legacy "employer" userType with no admin permissions: userType must decide nothing. */
const employerNoGrants = { _id: OWNER, userType: "employer", access: { version: 1, superAdmin: false, grants: {}, roleIds: [] } };

const key = (module, ownerId) => ({ module, ownerId, bucket: bucketFor(module) });

const MODULES = [
  "job-applications",
  "user-documents",
  "employee-letters",
  "payslips",
  "user-photos",
  "tasks",
  "notices",
  "events",
  "sales-tasks",
  "job-posts",
  "letterheads",
];

/** module → [anonymous, employeeNotOwner, employeeOwner, admin] */
const READ = {
  "job-applications": [false, false, false, true],
  "user-documents": [false, false, false, true],
  "employee-letters": [false, false, true, true],
  payslips: [false, false, true, true],
  "user-photos": [false, true, true, true],
  tasks: [false, true, true, true],
  notices: [false, true, true, true],
  events: [false, true, true, true],
  "sales-tasks": [false, true, true, true],
  "job-posts": [false, true, true, true],
  letterheads: [false, true, true, true],
};

test("every storage module has a declared read policy", () => {
  assert.deepEqual(Object.keys(READ).sort(), [...MODULES].sort());
});

for (const module of MODULES) {
  const [anonymous, notOwner, owner, asAdmin] = READ[module];

  test(`read: ${module}`, () => {
    assert.equal(canReadObject(key(module, OWNER), null), anonymous, "anonymous");
    assert.equal(canReadObject(key(module, OWNER), undefined), anonymous, "undefined session");
    assert.equal(canReadObject(key(module, OWNER), otherEmployee), notOwner, "employee, not the owner");
    assert.equal(canReadObject(key(module, OWNER), ownerEmployee), owner, "employee, the owner");
    assert.equal(canReadObject(key(module, OWNER), admin), asAdmin, "admin");
  });
}

test("delete: the Admin role may delete in every module, an Employee in none", () => {
  for (const module of MODULES) {
    assert.equal(canDeleteObject(key(module, OWNER), admin), true, `${module} admin`);
    assert.equal(canDeleteObject(key(module, OWNER), ownerEmployee), false, `${module} owner employee`);
    assert.equal(canDeleteObject(key(module, OWNER), otherEmployee), false, `${module} other employee`);
    assert.equal(canDeleteObject(key(module, OWNER), null), false, `${module} anonymous`);
    assert.equal(canDeleteObject(key(module, OWNER), undefined), false, `${module} undefined`);
  }
});

test("upload: an employee may only write against their own id", () => {
  assert.equal(canUploadAs("user-photos", OWNER, ownerEmployee), true);
  assert.equal(canUploadAs("user-photos", OTHER, ownerEmployee), false, "cannot act for another user");
  assert.equal(canUploadAs("tasks", OWNER, ownerEmployee), true);
  assert.equal(canUploadAs("tasks", OTHER, ownerEmployee), false);
});

test("upload: employees are shut out of the admin-only document modules", () => {
  for (const module of ["user-documents", "employee-letters", "payslips", "job-posts", "letterheads"]) {
    assert.equal(canUploadAs(module, OWNER, ownerEmployee), false, `${module} as owner`);
    assert.equal(canUploadAs(module, OTHER, ownerEmployee), false, `${module} for another`);
  }
});

test("upload: an admin may act on behalf of another user", () => {
  for (const module of MODULES) {
    assert.equal(canUploadAs(module, OTHER, admin), true, module);
  }
});

/*
 * The unsafe-default regression, at the layer that enforces it.
 *
 * A user document created without `userType` used to default to "employer",
 * i.e. admin. The model default is now "employee", but this asserts the other
 * half of the defence: a session carrying NO role must not be treated as an
 * admin by the file layer either.
 */
test("a session with no permissions is not an admin here, whatever its userType", () => {
  for (const session of [roleless, employerNoGrants]) {
    assert.equal(canReadObject(key("user-documents", OWNER), session), false, "admin-only module");
    assert.equal(canReadObject(key("job-applications", OWNER), session), false, "résumés");
    assert.equal(canDeleteObject(key("tasks", OWNER), session), false, "delete");
    assert.equal(canUploadAs("user-documents", OWNER, session), false, "upload into documents");
    // it is still a signed-in user, so the permissive modules stay readable
    assert.equal(canReadObject(key("user-photos", OWNER), session), true, "user-photos");
  }
});

/* ---------- a custom role gets exactly its grants ---------- */

test("custom role: a Recruiter reads résumés and job images, nothing HR-private", () => {
  const recruiter = customSession(OTHER, { "RC-JOB": ["view", "create", "edit", "delete"], "RC-CAN": ["view", "edit", "delete"] });
  assert.equal(canReadObject(key("job-applications", OWNER), recruiter), true, "résumés");
  assert.equal(canReadObject(key("user-documents", OWNER), recruiter), false, "PAN/Aadhaar");
  assert.equal(canReadObject(key("payslips", OWNER), recruiter), false, "someone else's payslip");
  assert.equal(canUploadAs("job-posts", OWNER, recruiter), true, "job image for anyone");
  assert.equal(canUploadAs("letterheads", OTHER, recruiter), false, "letterheads are LT-TPL");
  assert.equal(canDeleteObject(key("job-applications", OWNER), recruiter), true, "RC-CAN:delete");
  assert.equal(canDeleteObject(key("job-posts", OWNER), recruiter), true, "RC-JOB:delete");
  assert.equal(canDeleteObject(key("tasks", OWNER), recruiter), false, "no TK-TSK:delete");
});

test("custom role: HR documents clerk with HR-DOC but no letters", () => {
  const clerk = customSession(OTHER, { "HR-DOC": ["view", "create", "edit"] });
  assert.equal(canReadObject(key("user-documents", OWNER), clerk), true);
  assert.equal(canUploadAs("user-documents", OWNER, clerk), true, "for another user");
  assert.equal(canDeleteObject(key("user-documents", OWNER), clerk), false, "no HR-DOC:delete");
  assert.equal(canReadObject(key("employee-letters", OWNER), clerk), false, "not their letter, no LT-ISS:view");
});

test("custom role: own letters and payslips need the self-service grant", () => {
  const noSelf = customSession(OWNER, { "HR-DIR": ["view"] });
  assert.equal(canReadObject(key("payslips", OWNER), noSelf), false, "owner without SS-PSL:view");
  assert.equal(canReadObject(key("employee-letters", OWNER), noSelf), false, "owner without SS-LTR:view");
  const self = customSession(OWNER, { "SS-PSL": ["view"] });
  assert.equal(canReadObject(key("payslips", OWNER), self), true);
  assert.equal(canReadObject(key("payslips", OTHER), self), false);
});

test("user photos: your own is always yours to upload; another's needs HR-EMP create|edit", () => {
  assert.equal(canUploadAs("user-photos", OWNER, customSession(OWNER, {})), true);
  assert.equal(canUploadAs("user-photos", OTHER, customSession(OWNER, {})), false);
  assert.equal(canUploadAs("user-photos", OTHER, customSession(OWNER, { "HR-EMP": ["view", "edit"] })), true);
  assert.equal(canDeleteObject(key("user-photos", OTHER), customSession(OWNER, { "HR-EMP": ["view", "edit"] })), true);
});
