import { isDemoActive } from "@/lib/demo";

export { fileLabel } from "@/lib/file-ref";

/*
 * Upload files and return what the API stores in `files` / `photo` / `resume`.
 *
 * The contract every call site already relied on is unchanged: hand in Files,
 * get back a list of strings. What those strings ARE depends on the active
 * driver, which only the server knows:
 *
 *   STORAGE_DRIVER=supabase  → storage keys, resolved to signed URLs on read
 *   STORAGE_DRIVER=firebase  → Firebase download URLs, exactly as before
 *
 * `STORAGE_DRIVER` is deliberately not a NEXT_PUBLIC_ variable, so the browser
 * cannot read it. Instead the upload endpoint answers 409 with
 * `{ driver: "firebase" }` while Supabase is dormant, and this module falls
 * back to the legacy uploader and remembers the answer for the session. That
 * keeps the switch server-side: flipping the flag needs no client change and
 * no public copy of the setting.
 *
 * Reading is never affected by the driver — see src/lib/file-url.ts.
 */

export type StorageModule =
  | "tasks"
  | "notices"
  | "events"
  | "sales-tasks"
  | "user-photos"
  | "user-documents"
  | "employee-letters"
  | "payslips";

type UploadOptions = {
  /** Which module the file belongs to; decides bucket and key prefix. */
  module?: StorageModule;
  /** Only honoured for admins; everyone else stores against their own id. */
  ownerId?: string;
  /** Demo mode only: inline the bytes so the file survives a page change. */
  durable?: boolean;
};

/** null = not yet probed. Set on the first upload of the session. */
let supabaseActive: boolean | null = null;

/** Demo only: the file itself as a data: URL. */
const readAsDataUrl = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(reader.error ?? new Error("Could not read that file"));
    reader.readAsDataURL(file);
  });

async function uploadViaFirebase(files: File[]): Promise<string[]> {
  const { uploadImagesAndReturnUrls } = await import("@/helpers/fileUploadHandling");
  return uploadImagesAndReturnUrls(files);
}

/** One file to /api/files/upload. Returns null when the driver is firebase. */
async function uploadToSupabase(file: File, options: UploadOptions): Promise<string | null> {
  const form = new FormData();
  form.append("file", file);
  form.append("module", options.module ?? "tasks");
  if (options.ownerId) form.append("ownerId", options.ownerId);

  const response = await fetch("/api/files/upload", { method: "POST", body: form });
  const body = (await response.json().catch(() => null)) as { key?: string; message?: string; driver?: string } | null;

  if (response.status === 409 && body?.driver === "firebase") return null;
  if (!response.ok || !body?.key) throw new Error(body?.message || "That file could not be uploaded");
  return body.key;
}

export async function uploadFiles(files: File[], options: UploadOptions = {}): Promise<string[]> {
  if (files.length === 0) return [];

  if (isDemoActive()) {
    /*
     * A blob: URL belongs to the document that created it, which is fine for a
     * form read back on the same screen but not for a resume an admin opens
     * elsewhere. `durable` keeps the bytes in the URL instead.
     */
    if (options.durable) return Promise.all(files.map(readAsDataUrl));
    return files.map((file) => URL.createObjectURL(file));
  }

  if (supabaseActive === false) return uploadViaFirebase(files);

  const keys: string[] = [];
  for (const file of files) {
    const key = await uploadToSupabase(file, options);
    if (key === null) {
      // driver is firebase: remember it, and send everything the legacy way
      supabaseActive = false;
      return uploadViaFirebase(files);
    }
    supabaseActive = true;
    keys.push(key);
  }
  return keys;
}

/**
 * The candidate's resume, uploaded without an account.
 *
 * Goes to its own endpoint, which takes the job's shareable publicId, checks
 * the posting is still open and derives the storage key itself — the browser
 * never names a path and never holds a storage credential.
 */
export async function uploadApplicationResume(file: File, publicId: string): Promise<string> {
  if (isDemoActive()) return readAsDataUrl(file);

  const form = new FormData();
  form.append("file", file);
  form.append("publicId", publicId);

  const response = await fetch("/api/files/application-upload", { method: "POST", body: form });
  const body = (await response.json().catch(() => null)) as { key?: string; message?: string; driver?: string } | null;

  if (response.status === 409 && body?.driver === "firebase") {
    const [url] = await uploadViaFirebase([file]);
    return url;
  }
  if (!response.ok || !body?.key) throw new Error(body?.message || "That file could not be uploaded");
  return body.key;
}
