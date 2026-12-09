import "server-only";

import { ATTACHMENTS_BUCKET, DOCUMENTS_BUCKET } from "./config";
import { MODULE_UPLOAD_KIND, type UploadKind } from "@/lib/upload-limits";

/*
 * Object keys, and the rules that keep them safe.
 *
 * Firebase wrote every file to `products/{originalFilename}` — one flat prefix
 * keyed by a name the uploader chose. Two candidates uploading `resume.pdf`
 * meant the second silently destroyed the first. The scheme here fixes that
 * and makes keys self-describing:
 *
 *   {module}/{ownerId}/{yyyy}/{mm}/{uuid}-{sanitizedFilename}
 *
 * Every segment is server-derived. `module` comes from the allow-list below,
 * `ownerId` from the session or a server-side lookup (never from the request
 * body unless the caller is an admin), and the UUID makes collisions
 * impossible. A key therefore carries its own authorization context, which is
 * what authorize.ts reads back out of it.
 */

/** Every module allowed to store files. Anything else is rejected. */
export const STORAGE_MODULES = [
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
] as const;

export type StorageModule = (typeof STORAGE_MODULES)[number];

export const isStorageModule = (value: unknown): value is StorageModule =>
  typeof value === "string" && (STORAGE_MODULES as readonly string[]).includes(value);

/** Which bucket a module writes to, and which limit set applies to it. */
/** Which bucket a module writes to. The size/type rules come from the shared
 *  limits map, so the browser and the server hold a module to the same ceiling. */
const MODULE_BUCKET: Record<StorageModule, string> = {
  "job-applications": DOCUMENTS_BUCKET,
  "user-documents": DOCUMENTS_BUCKET,
  "employee-letters": DOCUMENTS_BUCKET,
  payslips: DOCUMENTS_BUCKET,
  "user-photos": ATTACHMENTS_BUCKET,
  tasks: ATTACHMENTS_BUCKET,
  notices: ATTACHMENTS_BUCKET,
  events: ATTACHMENTS_BUCKET,
  "sales-tasks": ATTACHMENTS_BUCKET,
  // job posting images; the public apply page reaches them only through a
  // link the server signs for an open job
  "job-posts": ATTACHMENTS_BUCKET,
  // letter backgrounds: every letter a user may open prints on one
  letterheads: ATTACHMENTS_BUCKET,
};

export const bucketFor = (module: StorageModule) => MODULE_BUCKET[module];
export const uploadKindFor = (module: StorageModule): UploadKind => MODULE_UPLOAD_KIND[module];

const OBJECT_ID = /^[0-9a-fA-F]{24}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** What survives sanitising: the only shape a stored filename may take. */
const SAFE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,119}$/;

/**
 * Reduce a client-supplied filename to something that cannot escape its
 * prefix or confuse a path parser.
 *
 * Drops any directory part (so `../../etc/passwd` becomes `passwd`), replaces
 * every character outside `[A-Za-z0-9._-]` — which removes separators, control
 * characters and percent-encoded traversal alike — strips leading dots so no
 * key segment starts with `.` or `..`, and truncates while keeping a short
 * extension.
 */
export function sanitizeFilename(raw: unknown): string {
  const input = typeof raw === "string" ? raw : "";
  // last segment only: both separators, so a Windows path is handled too
  const base = input.split(/[/\\]/).pop() ?? "";
  const cleaned = base
    .replace(/[^A-Za-z0-9._-]/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^[.\-]+/, "");

  if (!cleaned) return "file";

  if (cleaned.length <= 120) return SAFE_NAME.test(cleaned) ? cleaned : "file";

  // keep the extension when truncating, so previews still pick the right viewer
  const dot = cleaned.lastIndexOf(".");
  const extension = dot > 0 && cleaned.length - dot <= 11 ? cleaned.slice(dot) : "";
  const stem = (extension ? cleaned.slice(0, dot) : cleaned).slice(0, 120 - extension.length);
  const result = `${stem}${extension}`;
  return SAFE_NAME.test(result) ? result : "file";
}

/**
 * Build an object key. `ownerId` must already be a server-trusted ObjectId —
 * the session's own id, or one an admin is permitted to act for.
 */
export function buildObjectKey(input: { module: StorageModule; ownerId: string; filename: unknown }): string {
  if (!OBJECT_ID.test(input.ownerId)) {
    throw new Error("buildObjectKey: ownerId must be a 24-character ObjectId");
  }
  const now = new Date();
  const year = String(now.getUTCFullYear());
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  return `${input.module}/${input.ownerId}/${year}/${month}/${crypto.randomUUID()}-${sanitizeFilename(input.filename)}`;
}

export type ParsedKey = { module: StorageModule; ownerId: string; bucket: string };

/**
 * Validate a key that arrived from a client and recover its authorization
 * context. Anything that does not match the scheme exactly returns null, so a
 * caller can never reach an object by describing a path of its own.
 */
export function parseObjectKey(raw: unknown): ParsedKey | null {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > 400) return null;
  // reject before splitting: traversal, absolute paths, encodings, control chars
  if (raw.includes("..") || raw.includes("\\") || raw.includes("%") || raw.startsWith("/")) return null;
  // eslint-disable-next-line no-control-regex -- rejecting control characters is the point
  if (/[\u0000-\u001f\u007f]/.test(raw)) return null;

  const parts = raw.split("/");
  if (parts.length !== 5) return null;
  const [module, ownerId, year, month, filename] = parts;

  if (!isStorageModule(module)) return null;
  if (!OBJECT_ID.test(ownerId)) return null;
  if (!/^\d{4}$/.test(year) || !/^\d{2}$/.test(month)) return null;

  // {uuid}-{name}: the uuid is fixed width, so the split point is unambiguous
  if (filename.length < 38) return null;
  if (!UUID.test(filename.slice(0, 36)) || filename[36] !== "-") return null;
  if (!SAFE_NAME.test(filename.slice(37))) return null;

  return { module, ownerId, bucket: bucketFor(module) };
}
