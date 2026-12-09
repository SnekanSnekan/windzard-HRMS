/*
 * What a stored file value actually is.
 *
 * `files`, `photo` and `resume` hold several different kinds of string, and
 * every one of them has to keep working:
 *
 *   supabase   a storage key written after the migration. Needs a signed URL.
 *   legacy     an http(s) URL — a Firebase download URL from before the
 *              migration. Opened exactly as it always was; never rewritten.
 *   ephemeral  blob: / data: — demo mode, and the candidate's own preview of
 *              the resume they just picked. Used verbatim.
 *   none       "Nil", "required", "true", "" — legacy placeholders stored
 *              where a URL belonged. Not files, and must never be fetched.
 *
 * This module is client-safe on purpose: it holds no secret and no server
 * import, so the browser can classify a value without a round trip. The key
 * grammar mirrors src/server/storage/paths.ts, which remains the only
 * authority — the server re-validates every key it is handed.
 */

export type FileRefKind = "supabase" | "legacy" | "ephemeral" | "none";

/** Keep in step with STORAGE_MODULES in src/server/storage/paths.ts. */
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
].join("|");

const SUPABASE_KEY = new RegExp(
  `^(?:${MODULES})/[0-9a-fA-F]{24}/\\d{4}/\\d{2}/` +
    "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-" +
    "[A-Za-z0-9][A-Za-z0-9._-]{0,119}$"
);

export function classifyFileRef(value: unknown): FileRefKind {
  if (typeof value !== "string") return "none";
  const trimmed = value.trim();
  if (!trimmed) return "none";
  if (/^(blob:|data:)/i.test(trimmed)) return "ephemeral";
  if (/^https?:/i.test(trimmed)) return "legacy";
  if (SUPABASE_KEY.test(trimmed)) return "supabase";
  return "none";
}

/**
 * True for anything that can actually be opened. Replaces the old
 * `/^(https?:|blob:|data:)/` test, which predates storage keys and would now
 * hide every newly uploaded file.
 */
export const isRealFile = (value: unknown): value is string => classifyFileRef(value) !== "none";

/** A ref that needs no signing — it is already openable as it stands. */
export const isDirectRef = (value: unknown) => {
  const kind = classifyFileRef(value);
  return kind === "legacy" || kind === "ephemeral";
};

/** Last path segment of a stored value, for display. */
export function fileLabel(value: string, index: number) {
  const kind = classifyFileRef(value);
  if (kind === "ephemeral") return `File ${index + 1}`;

  if (kind === "supabase") {
    // {uuid}-{name}: show the name the uploader chose, not the uuid
    const last = value.split("/").pop() ?? "";
    const name = last.slice(37);
    return name || `File ${index + 1}`;
  }

  try {
    const name = decodeURIComponent(new URL(value).pathname.split("/").pop() ?? "");
    return name.replace(/^.*%2F/, "").split("/").pop() || `File ${index + 1}`;
  } catch {
    return `File ${index + 1}`;
  }
}
