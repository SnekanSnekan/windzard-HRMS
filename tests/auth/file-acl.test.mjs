/**
 * The document-level file-access matrix, as a unit test.
 *
 *   node --import ./tests/auth/lib/alias-hook.mjs --test tests/auth/file-acl.test.mjs
 *
 * This tests src/server/storage/authorize.ts directly, against the `Session`
 * shape the NextAuth facade now produces.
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
 *   job-applications   admin only          (résumés)
 *   user-documents     admin only          (PAN / Aadhaar / documentChecklist)
 *   employee-letters   admin or the owner
 *   payslips           admin or the owner
 *   user-photos        any signed-in user
 *   tasks / notices / events / sales-tasks
 *                      any signed-in user
 */

import { test } from "node:test";
import assert from "node:assert/strict";

import { canDeleteObject, canReadObject, canUploadAs } from "../../src/server/storage/authorize.ts";
import { bucketFor } from "../../src/server/storage/paths.ts";

const OWNER = "6adb569e549779b9ac921d19";
const OTHER = "6adb569e549779b9ac921d1a";

const admin = { _id: "6adb569e549779b9ac921d00", userType: "employer" };
const ownerEmployee = { _id: OWNER, userType: "employee" };
const otherEmployee = { _id: OTHER, userType: "employee" };
/** A session with no userType at all — the old unsafe-default shape. */
const roleless = { _id: OWNER };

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

test("delete is admin-only for every module", () => {
  assert.equal(canDeleteObject(admin), true);
  assert.equal(canDeleteObject(ownerEmployee), false);
  assert.equal(canDeleteObject(otherEmployee), false);
  assert.equal(canDeleteObject(null), false);
  assert.equal(canDeleteObject(undefined), false);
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
test("a session with no userType is not an admin here", () => {
  assert.equal(canReadObject(key("user-documents", OWNER), roleless), false, "admin-only module");
  assert.equal(canReadObject(key("job-applications", OWNER), roleless), false, "résumés");
  assert.equal(canDeleteObject(roleless), false, "delete");
  assert.equal(canUploadAs("user-documents", OWNER, roleless), false, "upload into documents");
  // it is still a signed-in user, so the permissive modules stay readable
  assert.equal(canReadObject(key("user-photos", OWNER), roleless), true, "user-photos");
});
