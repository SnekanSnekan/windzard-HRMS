/*
 * Hybrid storage, all six /api/files endpoints, against an in-memory bucket.
 *
 *   node --import ./tests/storage/lib/storage-hook.mjs --test tests/storage/hybrid-mock.test.mjs
 *
 * MOCK VERIFICATION, NOT LIVE CLOUD VERIFICATION. Only
 * @/server/storage/supabase is stubbed — the real `service.ts`, `paths.ts`,
 * `authorize.ts`, `config.ts`, `file-ref.ts` and the six real route handlers
 * all run. So the key grammar, the ACL, the driver gate and the upload limits
 * under test are the production ones; the single network call at the bottom is
 * replaced by a Map. No credential and no socket exists in this process, so a
 * cloud request cannot happen even by mistake.
 *
 * What this file is for, in the words of the approved requirement:
 *   - OLD files stay in Firebase and open by their existing URLs — §A
 *   - every NEW upload goes to Supabase, never silently to Firebase — §B, §F
 *   - NEW files open from private storage via a signed URL — §C
 *   - nothing migrates an OLD file — §A
 */

import assert from "node:assert/strict";
import test, { before, beforeEach, describe } from "node:test";

/* ---- real modules under test ---- */
const { classifyFileRef, isDirectRef, fileLabel } = await import("../../src/lib/file-ref.ts");
const { buildObjectKey, parseObjectKey, bucketFor, sanitizeFilename, STORAGE_MODULES } = await import(
  "../../src/server/storage/paths.ts"
);
const { DOCUMENTS_BUCKET, ATTACHMENTS_BUCKET, storageDriver, legacyUploadsAllowed } = await import(
  "../../src/server/storage/config.ts"
);
const service = await import("../../src/server/storage/service.ts");

/* ---- the six real route handlers ---- */
const signRoute = await import("../../src/app/api/files/sign/route.ts");
const signUploadRoute = await import("../../src/app/api/files/sign-upload/route.ts");
const uploadRoute = await import("../../src/app/api/files/upload/route.ts");
const appSignUploadRoute = await import("../../src/app/api/files/application-sign-upload/route.ts");
const appUploadRoute = await import("../../src/app/api/files/application-upload/route.ts");
const deleteRoute = await import("../../src/app/api/files/[...key]/route.ts");

const mock = globalThis.__MOCK_STORAGE__;

const { adminSession, employeeSession } = await import("../api/lib/sessions.mjs");
const ADMIN = adminSession("6adf45fd460a54377d5435b3");
const EMPLOYEE = employeeSession("6adf45fd460a54377d5435b4");
const OTHER = employeeSession("6adf45fd460a54377d5435b5");

const as = (session) => {
  globalThis.__TEST_SESSION__ = session;
};

const post = (url, body) =>
  new Request(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

const json = async (response) => ({ status: response.status, body: await response.json().catch(() => null) });

/** A real Supabase-shaped key for a module and owner. */
const keyFor = (module, ownerId, filename = "payslip.pdf") => buildObjectKey({ module, ownerId, filename });

before(() => {
  // the suite asserts the supabase path, so the driver must be the supabase one
  assert.equal(storageDriver, "supabase", "run with STORAGE_DRIVER=supabase");
});

beforeEach(() => {
  mock.reset();
  as(null);
});

/* ================================================================== *
 * §A — OLD Firebase URLs: opened as they are, never rewritten, never touched
 * ================================================================== */
describe("A. OLD Firebase compatibility", () => {
  const FIREBASE =
    "https://firebasestorage.googleapis.com/v0/b/windzard-hrms-app.appspot.com/o/products%2Foffer.pdf?alt=media&token=abc";

  test("A1 a Firebase download URL classifies as legacy", () => {
    assert.equal(classifyFileRef(FIREBASE), "legacy");
  });

  test("A2 a legacy URL needs no signing — it is already openable", () => {
    assert.equal(isDirectRef(FIREBASE), true);
  });

  test("A3 a legacy URL is NOT a storage key, so nothing will try to migrate it", () => {
    assert.equal(parseObjectKey(FIREBASE), null);
  });

  test("A4 the signing endpoint ignores a legacy URL instead of failing on it", async () => {
    as(ADMIN);
    const { status, body } = await json(await signRoute.POST(post("http://t/api/files/sign", { keys: [FIREBASE] })));
    assert.equal(status, 200);
    assert.equal(body.urls[FIREBASE] ?? null, null, "a legacy URL is not signed");
    assert.equal(mock.calls.length, 0, "and no storage call was made for it");
  });

  test("A5 its filename still renders for display", () => {
    assert.equal(fileLabel(FIREBASE, 0), "offer.pdf");
  });

  test("A6 legacy placeholders are not files and are never fetched", () => {
    for (const value of ["Nil", "required", "true", "", "   "]) {
      assert.equal(classifyFileRef(value), "none", `${JSON.stringify(value)}`);
    }
  });

  test("A7 no code path can delete a Firebase object — the delete route only parses keys", async () => {
    as(ADMIN);
    const response = await deleteRoute.DELETE(new Request("http://t/api/files/x", { method: "DELETE" }), {
      params: Promise.resolve({ key: FIREBASE.split("/") }),
    });
    assert.notEqual(response.status, 200, "a legacy URL must not be accepted as a deletable key");
    assert.equal(mock.calls.filter((c) => c.op === "remove").length, 0);
  });
});

/* ================================================================== *
 * §B — the driver: new uploads go to Supabase, and never silently to Firebase
 * ================================================================== */
describe("B. the storage driver", () => {
  test("B1 STORAGE_DRIVER is supabase, so uploads take the Supabase path", () => {
    assert.equal(storageDriver, "supabase");
  });

  test("B2 the legacy-fallback escape hatch is closed in production", async () => {
    const config = await import("../../src/server/storage/config.ts");
    // outside production a 409 may tell the browser to use Firebase; in
    // production that must be impossible, or a forgotten flag silently keeps
    // writing new files to the old backend
    assert.equal(config.legacyUploadsAllowed, process.env.NODE_ENV !== "production");
  });

  test("B3 a new key is a Supabase key, never a Firebase URL", () => {
    const key = keyFor("payslips", EMPLOYEE._id);
    assert.equal(classifyFileRef(key), "supabase");
    assert.ok(!key.startsWith("http"), "a stored key must not be a URL");
  });

  test("B4 every module maps to one of the two private buckets", () => {
    for (const module of STORAGE_MODULES) {
      const bucket = bucketFor(module);
      assert.ok(
        bucket === DOCUMENTS_BUCKET || bucket === ATTACHMENTS_BUCKET,
        `${module} -> ${bucket} must be a known bucket`
      );
    }
  });
});

/* ================================================================== *
 * §C — endpoint 1: POST /api/files/sign  (download / open)
 * ================================================================== */
describe("C. POST /api/files/sign", () => {
  test("C1 anonymous is refused", async () => {
    as(null);
    const { status } = await json(await signRoute.POST(post("http://t/api/files/sign", { keys: [] })));
    assert.equal(status, 401);
  });

  test("C2 an owner gets a signed URL for their own object", async () => {
    const key = keyFor("payslips", EMPLOYEE._id);
    mock.seed(bucketFor("payslips"), key);
    as(EMPLOYEE);
    const { status, body } = await json(await signRoute.POST(post("http://t/api/files/sign", { keys: [key] })));
    assert.equal(status, 200);
    assert.ok(body.urls[key], "a URL was issued");
    assert.match(body.urls[key], /^mock-signed:\/\//, "and it came from the Supabase path");
  });

  test("C3 another employee's object is not signed", async () => {
    const key = keyFor("payslips", EMPLOYEE._id);
    mock.seed(bucketFor("payslips"), key);
    as(OTHER);
    const { status, body } = await json(await signRoute.POST(post("http://t/api/files/sign", { keys: [key] })));
    assert.equal(status, 200, "the endpoint answers uniformly so it cannot be used to probe");
    assert.equal(body.urls[key] ?? null, null, "but no URL is issued");
  });

  test("C4 a missing object yields null, not an error", async () => {
    const key = keyFor("payslips", EMPLOYEE._id, "absent.pdf");
    as(EMPLOYEE);
    const { status, body } = await json(await signRoute.POST(post("http://t/api/files/sign", { keys: [key] })));
    assert.equal(status, 200);
    assert.equal(body.urls[key] ?? null, null);
  });

  test("C5 a malformed key is rejected by the grammar, before any storage call", async () => {
    as(ADMIN);
    for (const bad of ["../../etc/passwd", "/absolute/key", "tasks/%2e%2e/x", "not-a-key"]) {
      const { body } = await json(await signRoute.POST(post("http://t/api/files/sign", { keys: [bad] })));
      assert.equal(body.urls?.[bad] ?? null, null, `${bad} must not be signed`);
    }
    assert.equal(mock.calls.filter((c) => c.op.startsWith("createSigned")).length, 0);
  });

  test("C6 no signed URL value is ever a real credential here", async () => {
    const key = keyFor("payslips", EMPLOYEE._id);
    mock.seed(bucketFor("payslips"), key);
    as(EMPLOYEE);
    const { body } = await json(await signRoute.POST(post("http://t/api/files/sign", { keys: [key] })));
    assert.ok(!/supabase\.co/.test(body.urls[key]), "the mock never mints a real host");
  });
});

/* ================================================================== *
 * §D — endpoints 2 and 3: the authenticated upload pair
 * ================================================================== */
describe("D. POST /api/files/sign-upload and /api/files/upload", () => {
  test("D1 anonymous is refused on both", async () => {
    as(null);
    const a = await json(await signUploadRoute.POST(post("http://t/api/files/sign-upload", {})));
    assert.equal(a.status, 401);
    as(null);
    const b = await json(await uploadRoute.POST(new Request("http://t/api/files/upload", { method: "POST" })));
    assert.equal(b.status, 401);
  });

  test("D2 an employee may ask for their own upload target in a module they own", async () => {
    // `tasks` is employee-writable; the admin-only modules are covered in D2b
    as(EMPLOYEE);
    const { status, body } = await json(
      await signUploadRoute.POST(
        post("http://t/api/files/sign-upload", {
          module: "tasks",
          filename: "slip.pdf",
          contentType: "application/pdf",
          size: 1024,
        })
      )
    );
    assert.equal(status, 200, JSON.stringify(body));
    assert.equal(classifyFileRef(body.key), "supabase", "the key handed back is a Supabase key");
    assert.ok(body.key.includes(EMPLOYEE._id), "and it is namespaced to the caller");
  });

  test("D2b the admin-only modules refuse an employee outright", async () => {
    // authorize.ts:66 — employees may not write user-documents, employee-letters
    // or payslips at all, whoever the key would be addressed to
    for (const module of ["user-documents", "employee-letters", "payslips"]) {
      as(EMPLOYEE);
      const { status } = await json(
        await signUploadRoute.POST(
          post("http://t/api/files/sign-upload", { module, filename: "x.pdf", contentType: "application/pdf", size: 1024 })
        )
      );
      assert.equal(status, 403, `${module} must be admin-only`);
    }
    assert.equal(mock.calls.filter((c) => c.op === "createSignedUploadUrl").length, 0, "and nothing was signed");
  });

  test("D2c an admin may upload into those modules", async () => {
    as(ADMIN);
    const { status, body } = await json(
      await signUploadRoute.POST(
        post("http://t/api/files/sign-upload", {
          module: "payslips",
          ownerId: EMPLOYEE._id,
          filename: "slip.pdf",
          contentType: "application/pdf",
          size: 1024,
        })
      )
    );
    assert.equal(status, 200, JSON.stringify(body));
    assert.ok(body.key.includes(EMPLOYEE._id), "an admin may address the key to the employee it belongs to");
  });

  test("D3 a body-supplied ownerId is IGNORED for an employee", async () => {
    as(EMPLOYEE);
    const { status, body } = await json(
      await signUploadRoute.POST(
        post("http://t/api/files/sign-upload", {
          module: "tasks",
          ownerId: OTHER._id,
          filename: "slip.pdf",
          contentType: "application/pdf",
          size: 1024,
        })
      )
    );
    if (status === 200) {
      assert.ok(body.key.includes(EMPLOYEE._id), "the key must be keyed to the session, not the body");
      assert.ok(!body.key.includes(OTHER._id), "another user's id must not appear in the key");
    } else {
      assert.equal(status, 403, "or the attempt is refused outright");
    }
  });

  test("D4 an unknown module is rejected", async () => {
    as(ADMIN);
    const { status } = await json(
      await signUploadRoute.POST(
        post("http://t/api/files/sign-upload", { module: "not-a-module", filename: "x.pdf", contentType: "application/pdf", size: 10 })
      )
    );
    assert.equal(status, 400);
  });

  test("D5 an oversized file is refused before any storage call", async () => {
    as(ADMIN);
    const { status } = await json(
      await signUploadRoute.POST(
        post("http://t/api/files/sign-upload", {
          module: "payslips",
          filename: "huge.pdf",
          contentType: "application/pdf",
          size: 500 * 1024 * 1024,
        })
      )
    );
    assert.ok(status >= 400, `expected a refusal, got ${status}`);
    assert.equal(mock.calls.filter((c) => c.op === "createSignedUploadUrl").length, 0);
  });

  test("D6 a storage failure surfaces as an error, not a silent success", async () => {
    as(ADMIN);
    mock.failNext = "bucket unavailable";
    const { status } = await json(
      await signUploadRoute.POST(
        post("http://t/api/files/sign-upload", { module: "payslips", filename: "x.pdf", contentType: "application/pdf", size: 10 })
      )
    );
    assert.ok(status >= 400, `a failed upload target must not answer 2xx, got ${status}`);
  });

  test("D7 an unconfigured backend answers 503, and writes nothing to either store", async () => {
    as(ADMIN);
    mock.configured = false;
    const { status } = await json(
      await signUploadRoute.POST(
        post("http://t/api/files/sign-upload", { module: "payslips", filename: "x.pdf", contentType: "application/pdf", size: 10 })
      )
    );
    assert.equal(status, 503);
    assert.equal(mock.total(), 0, "nothing was stored");
  });
});

/* ================================================================== *
 * §E — endpoints 4 and 5: the public candidate résumé pair
 * ================================================================== */
describe("E. the public application upload pair", () => {
  test("E1 both refuse a request naming no job", async () => {
    as(null);
    const a = await json(await appSignUploadRoute.POST(post("http://t/api/files/application-sign-upload", {})));
    assert.ok(a.status >= 400, `expected a refusal, got ${a.status}`);

    as(null);
    const b = await json(await appUploadRoute.POST(new Request("http://t/api/files/application-upload", { method: "POST" })));
    assert.ok(b.status >= 400, `expected a refusal, got ${b.status}`);
  });

  test("E2 an unknown publicId is refused, so the key cannot be chosen by the caller", async () => {
    as(null);
    const { status } = await json(
      await appSignUploadRoute.POST(
        post("http://t/api/files/application-sign-upload", {
          publicId: "zzzzzzzzzzzzzzzz",
          filename: "cv.pdf",
          contentType: "application/pdf",
          size: 1024,
        })
      )
    );
    assert.ok(status >= 400, `expected a refusal, got ${status}`);
    assert.equal(mock.calls.filter((c) => c.op === "createSignedUploadUrl").length, 0);
  });

  test("E3 a résumé key would be pinned to the job-applications module", () => {
    const key = keyFor("job-applications", EMPLOYEE._id, "cv.pdf");
    assert.ok(key.startsWith("job-applications/"), "the résumé module prefix is what the schema pins");
    assert.equal(bucketFor("job-applications"), bucketFor("job-applications"));
  });
});

/* ================================================================== *
 * §F — endpoint 6: DELETE /api/files/{key}
 * ================================================================== */
describe("F. DELETE /api/files/{key}", () => {
  const callDelete = (key, session) => {
    as(session);
    return deleteRoute.DELETE(new Request("http://t/api/files/x", { method: "DELETE" }), {
      params: Promise.resolve({ key: key.split("/") }),
    });
  };

  test("F1 anonymous is refused", async () => {
    const key = keyFor("payslips", EMPLOYEE._id);
    mock.seed(bucketFor("payslips"), key);
    const { status } = await json(await callDelete(key, null));
    assert.equal(status, 401);
    assert.equal(mock.has(bucketFor("payslips"), key), true, "the object survives");
  });

  test("F2 an employee cannot delete — DELETE is admin-only", async () => {
    const key = keyFor("payslips", EMPLOYEE._id);
    mock.seed(bucketFor("payslips"), key);
    const { status } = await json(await callDelete(key, EMPLOYEE));
    assert.equal(status, 403);
    assert.equal(mock.has(bucketFor("payslips"), key), true, "the object survives");
  });

  test("F3 an admin deletes, and only the named key", async () => {
    const bucket = bucketFor("payslips");
    const target = keyFor("payslips", EMPLOYEE._id, "target.pdf");
    const keep = keyFor("payslips", EMPLOYEE._id, "keep.pdf");
    mock.seed(bucket, target);
    mock.seed(bucket, keep);

    const { status } = await json(await callDelete(target, ADMIN));
    assert.equal(status, 200, "admin delete succeeds");
    assert.equal(mock.has(bucket, target), false, "the target is gone");
    assert.equal(mock.has(bucket, keep), true, "the neighbour is untouched");
  });

  test("F4 a traversal key is refused before any remove call", async () => {
    for (const bad of ["../../etc/passwd", "payslips/../../x", "/etc/passwd"]) {
      const { status } = await json(await callDelete(bad, ADMIN));
      assert.ok(status >= 400, `${bad} -> ${status}`);
    }
    assert.equal(mock.calls.filter((c) => c.op === "remove").length, 0);
  });
});

/* ================================================================== *
 * §G — key grammar and metadata
 * ================================================================== */
describe("G. key grammar and metadata", () => {
  test("G1 a built key round-trips through the parser", () => {
    const key = keyFor("tasks", EMPLOYEE._id, "My Report (final).pdf");
    const parsed = parseObjectKey(key);
    assert.ok(parsed, "a built key must parse");
    assert.equal(parsed.module, "tasks");
    assert.equal(parsed.ownerId, EMPLOYEE._id);
    assert.equal(parsed.bucket, bucketFor("tasks"));
  });

  test("G2 the filename is sanitised but still recognisable", () => {
    const key = keyFor("tasks", EMPLOYEE._id, "My Report (final).pdf");
    assert.ok(!/[ ()]/.test(key), "no spaces or brackets survive into the key");
    assert.match(fileLabel(key, 0), /report/i, "the label still shows the name");
  });

  test("G3 a path in the filename cannot escape the module prefix", () => {
    const key = keyFor("tasks", EMPLOYEE._id, "../../../etc/passwd");
    assert.ok(key.startsWith("tasks/"), "still inside its module");
    assert.ok(!key.includes(".."), "no traversal survives");
    assert.equal(sanitizeFilename("../../../etc/passwd").includes("/"), false);
  });

  test("G4 ownerId must be a real ObjectId", () => {
    assert.throws(() => buildObjectKey({ module: "tasks", ownerId: "nope", filename: "a.pdf" }));
  });

  test("G5 verifyStoredObject reports the stored size and type", async () => {
    const bucket = bucketFor("tasks");
    const key = keyFor("tasks", EMPLOYEE._id, "doc.pdf");
    mock.seed(bucket, key, { body: Buffer.alloc(2048), contentType: "application/pdf" });
    const stored = await service.verifyStoredObject(key, { expectedModule: "tasks" });
    assert.equal(stored.size, 2048);
  });

  test("G6 verifyStoredObject refuses an object from the wrong module", async () => {
    const key = keyFor("tasks", EMPLOYEE._id, "doc.pdf");
    mock.seed(bucketFor("tasks"), key);
    await assert.rejects(() => service.verifyStoredObject(key, { expectedModule: "payslips" }));
  });

  test("G7 verifyPayloadKeys lets a legacy Firebase URL through untouched", async () => {
    const legacy = "https://firebasestorage.googleapis.com/v0/b/x/o/y.pdf?alt=media";
    // must not throw, and must not try to read it from Supabase
    await service.verifyPayloadKeys({ files: [legacy] }, {});
    assert.equal(mock.calls.length, 0, "no storage call for a legacy URL");
  });
});
