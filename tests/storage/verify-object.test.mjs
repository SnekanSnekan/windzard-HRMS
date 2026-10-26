/**
 * `verifyStoredObject` — the save-time re-check behind requirement 12.
 *
 *   node --import ./tests/auth/lib/alias-hook.mjs --test tests/storage/verify-object.test.mjs
 *
 * Driven directly, because the interesting case cannot be produced through the
 * HTTP flow: declaring a small size to the signer and then PUTting a much larger
 * file succeeds at the storage layer (Supabase only enforces the bucket's own
 * 25MB cap), so the ONLY thing standing between that object and a stored
 * reference is this function. A test that merely showed the upload "succeeded"
 * would prove nothing.
 *
 * Writes and removes its own objects in the QA buckets.
 */

import { test, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/* .env.local is the local QA configuration; the service module reads it too. */
for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const match = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
  if (match && !process.env[match[1]]) process.env[match[1]] = match[2].replace(/^["']|["']$/g, "");
}
process.env.STORAGE_DRIVER = "supabase";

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
