import "server-only";

import { MAX_UPLOAD_BYTES, SIGNED_URL_TTL, UPLOAD_LIMITS, type UploadKind } from "./config";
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

/*
 * Legacy reads.
 *
 * Uploads made before the migration — and any made while STORAGE_DRIVER is
 * still `firebase` — are stored as Firebase download URLs, not keys. Reading
 * those has to keep working (the hybrid rule), so a read path that only
 * understands keys is incomplete: the résumé reader refused every Firebase
 * attachment with "That file could not be read".
 *
 * Fetching a URL server-side is an SSRF risk, so this is deliberately narrow:
 * https only, and only the hosts Firebase Storage actually serves from. A URL
 * that is not one of those is refused without being fetched.
 */
const LEGACY_HOSTS = new Set(["firebasestorage.googleapis.com", "storage.googleapis.com"]);

const isLegacyStorageUrl = (value: string) => {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== "https:") return false;
  return LEGACY_HOSTS.has(url.hostname) || url.hostname.endsWith(".appspot.com");
};

/** The bytes behind a legacy Firebase URL. */
async function downloadLegacyUrl(value: string): Promise<Buffer> {
  if (!isLegacyStorageUrl(value)) throw new StorageError("That file reference is not valid", 400);

  const response = await fetch(value, { signal: AbortSignal.timeout(20_000) }).catch(() => null);
  if (!response || !response.ok) throw new StorageError("That file could not be read", 502);

  // refuse anything larger than the biggest upload any module allows
  const declared = Number(response.headers.get("content-length") ?? "");
  if (Number.isFinite(declared) && declared > MAX_UPLOAD_BYTES) {
    throw new StorageError("That file is too large to read", 413);
  }

  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.byteLength > MAX_UPLOAD_BYTES) throw new StorageError("That file is too large to read", 413);
  return bytes;
}

/**
 * The bytes behind a stored reference, whichever backend holds it.
 *
 * A Supabase key goes through the authorized download; a legacy Firebase URL
 * is fetched from its own host. Callers authorize the reference first — a key
 * via canReadObject, a legacy URL by the route's own session check.
 */
export async function downloadStoredFile(ref: string): Promise<Buffer> {
  if (isLegacyStorageUrl(ref)) return downloadLegacyUrl(ref);
  return downloadObject(ref);
}

/** The name to show for a stored reference, for either backend. */
export function storedFilename(ref: string): string {
  if (isLegacyStorageUrl(ref)) {
    try {
      const last = decodeURIComponent(new URL(ref).pathname.split("/").pop() ?? "");
      // Firebase encodes the folder into the object name: products%2Fcv.pdf
      return last.split("/").pop() || "";
    } catch {
      return "";
    }
  }
  // {uuid}-{name}: the name the uploader chose starts after the uuid and dash
  return (ref.split("/").pop() ?? "").slice(37);
}

export { isLegacyStorageUrl };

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
