/**
 * `verifyStoredObject` - the save-time re-check behind requirement 12.
 *
 * ***** REAL-CLOUD INTEGRATION TEST - OPT-IN ONLY *****
 *
 * This file is NOT offline. It reads `.env.storage-qa.local`, signs real upload URLs and
 * PUTs real bytes into the configured Supabase buckets, then removes them
 * again in its `after` hook. Run it only deliberately, against a QA project:
 *
 *   STORAGE_LIVE_TESTS=yes \
 *   QA_SUPABASE_PROJECT_REF=<qa project ref> \
 *   QA_STORAGE_BUCKETS=<qa-documents>,<qa-attachments> \
 *   QA_KEY_PREFIX=qa-$(date +%s) \
 *     node --import ./tests/auth/lib/alias-hook.mjs --test tests/storage/verify-object.mjs
 *
 * Without that variable every case is SKIPPED and nothing below the gate runs:
 * no QA configuration is loaded, no credential enters the process, and the
 * service module is never imported - so no storage operation is possible.
 *
 * Two deliberate properties of the gate:
 *   - it is a skip, not a failure, so a batch run of the offline tier stays
 *     green while never touching the cloud;
 *   - the whole body sits inside it, so a case added to this file later is
 *     covered automatically rather than needing its own `{ skip }`.
 *
 * The file is named `verify-object.mjs`, not `*.test.mjs`, to match the other
 * live scripts in this tree (`verify-hybrid.mjs`, `verify-direct-upload.mjs`,
 * `verify-identity.mjs`). `node --test` directory discovery looks for
 * `*.test.mjs`, so it can no longer be swept into an offline run by accident.
 * The MOCK equivalent of this surface - the six routes against an in-memory
 * bucket, with no credential in the process - is
 * `tests/storage/hybrid-mock.test.mjs`. See tests/README.md.
 *
 * Driven directly, because the interesting case cannot be produced through the
 * HTTP flow: declaring a small size to the signer and then PUTting a much larger
 * file succeeds at the storage layer (Supabase only enforces the bucket's own
 * 25MB cap), so the ONLY thing standing between that object and a stored
 * reference is this function. A test that merely showed the upload "succeeded"
 * would prove nothing.
 */

import { test, after } from "node:test";
import assert from "node:assert/strict";

/*
 * The gate. `tests/storage/lib/storage-preflight.mjs` is the project's single
 * authority on whether a real-cloud run is permitted, so this file asks it
 * rather than inventing a second, weaker rule: an explicit
 * STORAGE_LIVE_TESTS=yes, a QA project reference that MATCHES the configured
 * Supabase project, QA bucket names and a unique key prefix. It denies by
 * default and has no bypass.
 *
 * The preflight reads the QA configuration file, plus `.env.local` read-only
 * for the sole purpose of proving the QA project is a DIFFERENT project; it
 * never loads a credential into the environment and never opens a socket.
 * Nothing below this branch runs unless it passes, so the storage service is
 * not even imported on a refused run.
 */
const { storageSafetyReport } = await import("./lib/storage-preflight.mjs");
const safety = storageSafetyReport();

if (!safety.safe) {
  test("real-cloud storage verification (refused by the storage preflight)", {
    skip: String(safety.reason).split("\n")[0],
  }, () => {});
} else {
  console.log(
    `storage preflight passed: project ${safety.projectRef}, buckets ${safety.buckets}, prefix ${safety.keyPrefix}`
  );

  /*
   * Load the configuration the preflight just authorised - the QA file, not
   * `.env.local`.
   *
   * This used to read `.env.local`, which was coherent only while the preflight
   * read that same file. Once the preflight moved to the QA file the two
   * diverged: it would validate QA bucket names and then configure the service
   * from the application's own, writing real objects into the buckets the app
   * uses. Both sides now come from one file.
   */
  const { loadQaEnv } = await import("./lib/qa-env.mjs");
  loadQaEnv();

  process.env.STORAGE_DRIVER = "supabase";

  // say out loud which project is about to be written to; never the key
  const host = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).host : "<unset>";
  console.log(`writing and removing real objects in Supabase project ${host}`);

  const { signUploadTarget, verifyStoredObject, removeObject, StorageError } = await import(
    "../../src/server/storage/service.ts"
  );


  const OWNER = "6adb000000000000000000aa";
  const OTHER = "6adb000000000000000000bb";
  const written = [];

  const pdf = (mb) => {
    const buf = Buffer.alloc(Math.round(mb * 1024 * 1024), 0x20);
    Buffer.from("%PDF-1.4").copy(buf, 0);
    return buf;
  };

  /** Signs with a DECLARED size, then PUTs whatever bytes we choose. */
  async function uploadDeclaring({ module, declaredSize, bytes, filename, contentType = "application/pdf", ownerId = OWNER }) {
    const target = await signUploadTarget({ module, ownerId, filename, contentType, size: declaredSize });
    const put = await fetch(target.signedUrl, { method: "PUT", headers: { "content-type": contentType }, body: bytes });
    if (!put.ok) throw new Error(`PUT failed: ${put.status} ${await put.text()}`);
    written.push(target.key);
    return target.key;
  }

  after(async () => {
    for (const key of written) await removeObject(key).catch(() => {});
  });

  test("accepts an object that matches what was declared", async () => {
    const key = await uploadDeclaring({ module: "tasks", declaredSize: 1024 * 1024, bytes: pdf(1), filename: "honest.pdf" });
    const object = await verifyStoredObject(key, { expectedModule: "tasks", expectedOwnerId: OWNER });
    assert.equal(object.size, 1024 * 1024);
    assert.equal(object.contentType, "application/pdf");
    assert.equal(object.module, "tasks");
  });

  test("REJECTS a file that is larger than the module allows, however small the claim was", async () => {
    // declared 1KB, actually 12MB — user-documents allows only 10MB
    const key = await uploadDeclaring({
      module: "user-documents",
      declaredSize: 1024,
      bytes: pdf(12),
      filename: "understated.pdf",
    });

    await assert.rejects(
      () => verifyStoredObject(key),
      (error) => {
        assert.ok(error instanceof StorageError, "a StorageError, not a raw driver error");
        assert.equal(error.status, 413);
        assert.match(error.message, /larger than 10 MB/);
        return true;
      },
      "the real size must be judged, not the declared one"
    );
  });

  test("rejects a key whose object was never uploaded", async () => {
    const unused = await signUploadTarget({
      module: "tasks",
      ownerId: OWNER,
      filename: "never-sent.pdf",
      contentType: "application/pdf",
      size: 1024,
    });
    await assert.rejects(
      () => verifyStoredObject(unused.key),
      (error) => {
        assert.equal(error.status, 400);
        assert.match(error.message, /was not uploaded/i);
        return true;
      }
    );
  });

  test("rejects a malformed key", async () => {
    await assert.rejects(() => verifyStoredObject("not/a/real/key"), (e) => e instanceof StorageError && e.status === 400);
  });

  test("rejects a key from an unexpected module", async () => {
    const key = await uploadDeclaring({ module: "tasks", declaredSize: 1024, bytes: pdf(0.01), filename: "wrong-module.pdf" });
    await assert.rejects(
      () => verifyStoredObject(key, { expectedModule: "job-applications" }),
      (e) => e instanceof StorageError && e.status === 400
    );
  });

  test("rejects a key owned by somebody else", async () => {
    const key = await uploadDeclaring({ module: "tasks", declaredSize: 1024, bytes: pdf(0.01), filename: "wrong-owner.pdf" });
    await assert.rejects(
      () => verifyStoredObject(key, { expectedOwnerId: OTHER }),
      (e) => e instanceof StorageError && e.status === 400
    );
  });

  test("judges content type from the STORED object, not the upload request", async () => {
    /*
     * Worth being precise about what this does and does not catch.
     *
     * Supabase records the Content-Type the PUT declared, so a file whose BYTES
     * are not really a PDF while its header says `application/pdf` is stored as a
     * PDF and passes here. Content sniffing is not part of this layer.
     *
     * What the re-check does give is that the type is read back from the object
     * rather than taken from the save request: a caller cannot store a key and
     * separately assert a different, allowed type for it. The disallowed-type gate
     * proper runs at signing (D8), before any URL is issued.
     */
    const key = await uploadDeclaring({
      module: "tasks",
      declaredSize: 1024,
      bytes: Buffer.from("MZ\x90\x00not really a pdf"),
      filename: "disguised.pdf",
      contentType: "application/pdf",
    });
    const object = await verifyStoredObject(key);
    assert.equal(object.contentType, "application/pdf", "read from storage metadata");
    assert.equal(object.key, key);
  });
}
