import "server-only";

/*
 * Storage configuration and the driver switch (Phase B).
 *
 * This module is deliberately INERT: nothing imports it yet, it has no
 * side effects at import time, and it never throws while merely being loaded.
 * A missing Supabase configuration must not break `next build` or the running
 * app while the driver is still "firebase".
 *
 * `server-only` is the hard guarantee behind requirement 6: if a client
 * component ever imports this file (and therefore the service-role key), the
 * build fails rather than shipping the secret to a browser.
 */

/** Which backend new uploads are written to. Reads are always resolved per value. */
export type StorageDriver = "firebase" | "supabase";

const isProduction = process.env.NODE_ENV === "production";

/**
 * Which backend new uploads are written to.
 *
 * Outside production an unset value still means `firebase`, so local work and
 * the legacy path keep behaving as they did.
 */
export const storageDriver: StorageDriver =
  process.env.STORAGE_DRIVER === "supabase" ? "supabase" : "firebase";

/**
 * May an upload fall back to the legacy Firebase uploader?
 *
 * NO in production — this is the fail-closed rule. The fallback is driven by the
 * upload endpoints answering `409 { driver: "firebase" }`, which tells the
 * browser to upload to Firebase itself. A production deploy that simply forgot
 * to set STORAGE_DRIVER would therefore have gone on writing NEW files to
 * Firebase, silently, with no error anywhere — the one outcome the migration
 * exists to prevent.
 *
 * In production a driver that is not `supabase` is a misconfiguration, not a
 * routing choice: the endpoints refuse with 503 and nothing is written to either
 * backend. Reading legacy Firebase URLs is untouched either way — that path
 * never consults the driver (src/lib/file-ref.ts).
 */
export const legacyUploadsAllowed = !isProduction;

/** True when production is running with a driver it must not use. */
export const storageMisconfigured = isProduction && process.env.STORAGE_DRIVER !== "supabase";

if (storageMisconfigured) {
  // loud, once, at import: the deploy is wrong and uploads will refuse
  console.error(
    `STORAGE_DRIVER is "${process.env.STORAGE_DRIVER ?? "<unset>"}" in production. ` +
      `Uploads are disabled until it is set to "supabase". Legacy file reads are unaffected.`
  );
}

export const DOCUMENTS_BUCKET = process.env.SUPABASE_STORAGE_BUCKET_DOCUMENTS || "hrms-documents";
export const ATTACHMENTS_BUCKET = process.env.SUPABASE_STORAGE_BUCKET_ATTACHMENTS || "hrms-attachments";

/** Signed-URL lifetime in seconds. Clamped so a stray value cannot mint a long-lived URL. */
export const SIGNED_URL_TTL = (() => {
  const raw = Number.parseInt(process.env.SUPABASE_SIGNED_URL_TTL ?? "", 10);
  if (!Number.isFinite(raw) || raw <= 0) return 300;
  return Math.min(raw, 3600);
})();

/**
 * Upload limits, enforced SERVER-SIDE for every module (requirements 1 and 3).
 * The résumé numbers mirror RESUME_EXTENSIONS / RESUME_MAX_BYTES in
 * src/features/jobs/schemas.ts, which until now were only ever checked in the
 * browser.
 */
export const UPLOAD_LIMITS = {
  resume: {
    maxBytes: 5 * 1024 * 1024,
    extensions: ["pdf", "doc", "docx"],
    mimeTypes: [
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ],
  },
  photo: {
    maxBytes: 5 * 1024 * 1024,
    extensions: ["jpg", "jpeg", "png", "webp", "avif"],
    mimeTypes: ["image/jpeg", "image/png", "image/webp", "image/avif"],
  },
  document: {
    maxBytes: 10 * 1024 * 1024,
    extensions: ["pdf", "doc", "docx", "xls", "xlsx", "jpg", "jpeg", "png", "webp"],
    mimeTypes: [
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/vnd.ms-excel",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "image/jpeg",
      "image/png",
      "image/webp",
    ],
  },
} as const;

export type UploadKind = keyof typeof UPLOAD_LIMITS;

/**
 * The largest upload any module permits, and the slack a multipart envelope
 * adds on top of it (boundaries, part headers, field names).
 *
 * Used to answer an over-large request with a 413 BEFORE parsing the body. The
 * per-kind limit in validateUpload is still the real gate — a `photo` sent at
 * 9MB passes this check and is then correctly refused there. This exists only
 * so that a body too big to parse at all produces the right status instead of
 * a 400 that reads as "no file was supplied".
 */
export const MAX_UPLOAD_BYTES = Math.max(...Object.values(UPLOAD_LIMITS).map((limit) => limit.maxBytes));
export const MULTIPART_OVERHEAD_BYTES = 64 * 1024;

/**
 * True only when every value the Supabase client needs is present. Callers use
 * this to fall back to Firebase rather than crashing on a half-set environment.
 */
export function isSupabaseConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

/**
 * Human-readable configuration state for the Phase B check and for startup
 * logs. Reports only presence — never a value, so a log line can never leak
 * the service-role key.
 */
export function storageConfigReport() {
  return {
    driver: storageDriver,
    supabaseUrlSet: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL),
    serviceRoleKeySet: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
    documentsBucket: DOCUMENTS_BUCKET,
    attachmentsBucket: ATTACHMENTS_BUCKET,
    signedUrlTtl: SIGNED_URL_TTL,
    ready: isSupabaseConfigured(),
  };
}
