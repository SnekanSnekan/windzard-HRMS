import "server-only";

import { classifyFileRef } from "@/lib/file-ref";

import { SIGNED_URL_TTL, UPLOAD_LIMITS, type UploadKind } from "./config";
import { buildObjectKey, bucketFor, parseObjectKey, sanitizeFilename, uploadKindFor, type StorageModule } from "./paths";
import { StorageError, storageClient } from "./supabase";

export { StorageError } from "./supabase";

/*
 * The centralized storage service. Every read and write of a stored file goes
 * through here, so the limits, the key scheme and the bucket mapping are
 * enforced in exactly one place.
 *
 * Nothing in this file makes an authorization decision — routes do that with
 * authorize.ts before calling in. This module assumes it has already been
 * asked by someone entitled to ask.
 */

const extensionOf = (filename: string) => {
  const dot = filename.lastIndexOf(".");
  return dot > 0 ? filename.slice(dot + 1).toLowerCase() : "";
};

/**
 * Server-side upload validation (requirements 1 and 3): size, MIME type and
 * extension, for every module.
 *
 * Both the MIME type and the extension must be on the allow-list. The browser
 * supplies the MIME type and can lie about it, so the extension check is the
 * second lock, and the bucket's own allowed_mime_types is the third — the one
 * an attacker cannot reach at all.
 */
export function validateUpload(kind: UploadKind, file: { size: number; type: string; name: string }): void {
  const limits = UPLOAD_LIMITS[kind];

  if (!Number.isFinite(file.size) || file.size <= 0) {
    throw new StorageError("That file is empty", 400);
  }
  if (file.size > limits.maxBytes) {
    const mb = Math.round((limits.maxBytes / (1024 * 1024)) * 10) / 10;
    throw new StorageError(`That file is larger than ${mb} MB`, 413);
  }

  const extension = extensionOf(sanitizeFilename(file.name));
  if (!(limits.extensions as readonly string[]).includes(extension)) {
    throw new StorageError(`That file type is not allowed (accepted: ${limits.extensions.join(", ")})`, 415);
  }

  // the browser may omit the type entirely; the extension has already passed
  const mime = (file.type || "").split(";")[0].trim().toLowerCase();
  if (mime && !(limits.mimeTypes as readonly string[]).includes(mime)) {
    throw new StorageError("That file type is not allowed", 415);
  }
}

export type UploadInput = {
  module: StorageModule;
  /** Server-trusted owner id. Never taken from a request body unseen. */
  ownerId: string;
  file: File;
};

/** Store a file and return its key. Never returns a URL. */
export async function uploadObject({ module, ownerId, file }: UploadInput): Promise<{ key: string; bucket: string }> {
  validateUpload(uploadKindFor(module), { size: file.size, type: file.type, name: file.name });

  const bucket = bucketFor(module);
  const key = buildObjectKey({ module, ownerId, filename: file.name });

  const { error } = await storageClient()
    .storage.from(bucket)
    .upload(key, file, {
      contentType: file.type || "application/octet-stream",
      /*
       * Never overwrite. The key already carries a UUID so a collision is
       * effectively impossible, but upsert:false means that even a forged or
       * replayed key cannot destroy an existing object (requirement 4).
       */
      upsert: false,
    });

  if (error) throw new StorageError("That file could not be stored", 502);
  return { key, bucket };
}

/**
 * A short-lived signed URL for one key, or null if the key is malformed or the
 * object is gone. Callers must have authorized the key first.
 */
export async function signObject(key: string, ttlSeconds = SIGNED_URL_TTL): Promise<string | null> {
  const parsed = parseObjectKey(key);
  if (!parsed) return null;

  const { data, error } = await storageClient().storage.from(parsed.bucket).createSignedUrl(key, ttlSeconds);
  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}

/**
 * Batch signing, so a list view costs one round trip rather than one per row.
 * Keys that fail to sign come back as null rather than failing the whole call.
 */
export async function signObjects(keys: string[], ttlSeconds = SIGNED_URL_TTL): Promise<Record<string, string | null>> {
  const out: Record<string, string | null> = {};
  const byBucket = new Map<string, string[]>();

  for (const key of keys) {
    const parsed = parseObjectKey(key);
    if (!parsed) {
      out[key] = null;
      continue;
    }
    const list = byBucket.get(parsed.bucket);
    if (list) list.push(key);
    else byBucket.set(parsed.bucket, [key]);
  }

  for (const [bucket, bucketKeys] of byBucket) {
    const { data, error } = await storageClient().storage.from(bucket).createSignedUrls(bucketKeys, ttlSeconds);
    if (error || !data) {
      for (const key of bucketKeys) out[key] = null;
      continue;
    }
    for (const row of data) {
      // `path` echoes the key back; a row without one cannot be matched
      if (row.path) out[row.path] = row.signedUrl ?? null;
    }
    for (const key of bucketKeys) if (!(key in out)) out[key] = null;
  }

  return out;
}

/* ------------------------------------------------------------------ *
 * Direct-to-Supabase uploads
 * ------------------------------------------------------------------ */

export type SignUploadInput = {
  module: StorageModule;
  /** Server-trusted owner id. Never taken from a request body unseen. */
  ownerId: string;
  /** Only used to derive the stored name and to check the extension. */
  filename: string;
  contentType: string;
  /** Declared byte length, checked against the module's ceiling. */
  size: number;
};

export type SignedUploadTarget = {
  key: string;
  bucket: string;
  /** Absolute, single-use, carries its own token. Safe to hand to a browser. */
  signedUrl: string;
};

/**
 * A one-off URL the browser can PUT a file to, straight into Supabase.
 *
 * This exists because Vercel rejects request bodies at roughly 4.5MB before the
 * function is even entered (FUNCTION_PAYLOAD_TOO_LARGE), so a 25MB attachment —
 * or even a 5MB résumé — could never reach `uploadObject`. The bytes now go
 * browser → Supabase and never traverse a Function; only this small JSON
 * request does.
 *
 * Everything that made the proxied upload safe still happens HERE, on the
 * server, before any URL is issued: the module must be known, the type and the
 * size must pass the module's own limits, and the caller must be entitled to
 * write for `ownerId` (the route checks that with canUploadAs). The key is
 * derived server-side, so the browser never names a path.
 *
 * The URL carries a short-lived token scoped to exactly one key. It is NOT the
 * service-role key and grants nothing else — no listing, no reading, no other
 * path. That is what keeps requirement 8 (no service-role in the browser) true.
 *
 * The declared size is a claim, not proof: a browser could lie, and a token
 * alone does not mean the bytes arrived. `verifyStoredObject` re-checks the
 * real object before any reference to it is stored.
 */
export async function signUploadTarget({ module, ownerId, filename, contentType, size }: SignUploadInput): Promise<SignedUploadTarget> {
  validateUpload(uploadKindFor(module), { size, type: contentType, name: filename });

  const bucket = bucketFor(module);
  const key = buildObjectKey({ module, ownerId, filename });

  const { data, error } = await storageClient().storage.from(bucket).createSignedUploadUrl(key);
  if (error || !data?.signedUrl) throw new StorageError("That upload could not be started", 502);

  return { key, bucket, signedUrl: data.signedUrl };
}

export type StoredObject = { key: string; size: number; contentType: string; ownerId: string; module: StorageModule };

/**
 * Proof that a key names a real, acceptable object — requirement 12.
 *
 * A signed upload token is permission to write, not evidence of a completed
 * write, and the size the browser declared when asking for it was never
 * checked against the bytes it actually sent. So before a key is stored on a
 * task, an application or a profile, the object itself is read back and
 * re-judged on what Supabase reports:
 *
 *   - it exists (an abandoned or failed upload has no object);
 *   - its real size is within the module's ceiling;
 *   - its real content type is on the module's allow-list;
 *   - it sits under `expectedOwnerId`, when the caller knows who that must be.
 *
 * Without this, a caller could ask for a 1KB token, PUT 25MB, and have the
 * reference accepted — or submit a key for an object that was never uploaded at
 * all.
 *
 * @throws StorageError with a message meant for the person, never driver text
 */
export async function verifyStoredObject(key: string, options: { expectedOwnerId?: string; expectedModule?: StorageModule } = {}): Promise<StoredObject> {
  const parsed = parseObjectKey(key);
  if (!parsed) throw new StorageError("That file reference is not valid", 400);

  if (options.expectedModule && parsed.module !== options.expectedModule) {
    throw new StorageError("That file reference is not valid", 400);
  }
  if (options.expectedOwnerId && parsed.ownerId !== options.expectedOwnerId) {
    throw new StorageError("That file reference is not valid", 400);
  }

  const slash = key.lastIndexOf("/");
  const { data, error } = await storageClient()
    .storage.from(parsed.bucket)
    .list(key.slice(0, slash), { search: key.slice(slash + 1), limit: 1 });

  const found = !error && data?.find((entry) => entry.name === key.slice(slash + 1));
  if (!found) throw new StorageError("That file was not uploaded. Please attach it again.", 400);

  const metadata = (found.metadata ?? {}) as { size?: number; mimetype?: string };
  const size = Number(metadata.size ?? 0);
  const contentType = String(metadata.mimetype ?? "");

  /*
   * Re-judged on the stored object, not on anything the client said. The same
   * limits as the upload path, so there is one rule per module rather than two
   * that can drift.
   */
  validateUpload(uploadKindFor(parsed.module), { size, type: contentType, name: key });

  return { key, size, contentType, ownerId: parsed.ownerId, module: parsed.module };
}

/**
 * Verifies EVERY storage key anywhere in a request payload.
 *
 * Checking named fields was not enough. The admin user routes spread the whole
 * request body into the update (`{ ...body }`), so a key could ride in on any
 * field at all — including one nobody has added yet — and be persisted without
 * ever being looked at. This walks the payload instead of trusting a list, so a
 * new field cannot silently bypass verification (requirement 4).
 *
 * Only Supabase keys are touched. Legacy Firebase http(s) URLs, demo
 * blob:/data: values and the "Nil"/"required" placeholders are not keys and are
 * left exactly as they are, so previously stored files keep working
 * (requirement 3).
 *
 * `fieldModules` pins the fields whose module is known — a `photo` must live in
 * `user-photos`, not in `job-applications` — and `ownerId` pins who it must
 * belong to. Anything found outside that map is still required to exist and to
 * pass its module's size and type limits; it just cannot be pinned further.
 *
 * @throws StorageError — the caller maps it to a response
 */
export async function verifyPayloadKeys(
  payload: unknown,
  options: { ownerId?: string; fieldModules?: Record<string, StorageModule> } = {}
): Promise<void> {
  const seen = new Set<string>();
  const found: Array<{ key: string; field?: string }> = [];

  const walk = (value: unknown, field?: string, depth = 0) => {
    if (depth > 6) return;
    if (typeof value === "string") {
      if (classifyFileRef(value) === "supabase" && !seen.has(value)) {
        seen.add(value);
        found.push({ key: value, field });
      }
      return;
    }
    if (Array.isArray(value)) {
      for (const entry of value) walk(entry, field, depth + 1);
      return;
    }
    if (value && typeof value === "object") {
      for (const [name, entry] of Object.entries(value as Record<string, unknown>)) {
        walk(entry, name, depth + 1);
      }
    }
  };

  walk(payload);
  if (found.length === 0) return;

  for (const { key, field } of found) {
    const expectedModule = field ? options.fieldModules?.[field] : undefined;
    await verifyStoredObject(key, {
      ...(expectedModule ? { expectedModule } : {}),
      ...(expectedModule && options.ownerId ? { expectedOwnerId: options.ownerId } : {}),
    });
  }
}

/**
 * The object's bytes, for server-side processing (résumé text extraction).
 *
 * Deliberately not exposed as a route: a caller that may read a file gets a
 * short-lived signed URL instead (/api/files/sign). This exists so the server
 * can read a file it has already authorized without going out through a URL and
 * back, and it performs no authorization of its own — the caller must have
 * checked canReadObject first.
 */
export async function downloadObject(key: string): Promise<Buffer> {
  const parsed = parseObjectKey(key);
  if (!parsed) throw new StorageError("That file reference is not valid", 400);

  const { data, error } = await storageClient().storage.from(parsed.bucket).download(key);
  if (error || !data) throw new StorageError("That file could not be read", 502);

  return Buffer.from(await data.arrayBuffer());
}

/** Does the object exist? Used by verification, never by a hot path. */
export async function objectExists(key: string): Promise<boolean> {
  const parsed = parseObjectKey(key);
  if (!parsed) return false;

  const slash = key.lastIndexOf("/");
  const folder = key.slice(0, slash);
  const name = key.slice(slash + 1);

  const { data, error } = await storageClient().storage.from(parsed.bucket).list(folder, { search: name, limit: 1 });
  if (error || !data) return false;
  return data.some((entry) => entry.name === name);
}

/** Remove one object. Admin-gated at the route; this performs no check itself. */
export async function removeObject(key: string): Promise<void> {
  const parsed = parseObjectKey(key);
  if (!parsed) throw new StorageError("That file reference is not valid", 400);

  const { error } = await storageClient().storage.from(parsed.bucket).remove([key]);
  if (error) throw new StorageError("That file could not be removed", 502);
}
