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
  | "job-posts"
  | "letterheads"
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

type SignResponse = { key?: string; signedUrl?: string; message?: string; driver?: string };

/**
 * Asks the server for a one-off Supabase URL, then PUTs the bytes to it.
 *
 * The bytes never pass through a Vercel Function: Vercel refuses a request body
 * at roughly 4.5MB with FUNCTION_PAYLOAD_TOO_LARGE, before the function is
 * entered, so a 25MB attachment — or even the documented 5MB résumé — could not
 * be delivered the proxied way. Only the small JSON below reaches a Function.
 *
 * The browser holds no storage credential: the URL it is handed carries a
 * short-lived token scoped to exactly one key, and the key itself was derived
 * server-side from the session.
 *
 * Returns null when the driver is firebase, so the caller can fall back.
 */
async function signAndPut(file: File, body: Record<string, unknown>, endpoint: string): Promise<string | null> {
  const signed = await fetch(endpoint, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ filename: file.name, contentType: file.type || "application/octet-stream", size: file.size, ...body }),
  });
  const payload = (await signed.json().catch(() => null)) as SignResponse | null;

  if (signed.status === 409 && payload?.driver === "firebase") return null;
  if (!signed.ok || !payload?.key || !payload?.signedUrl) {
    // the server's message names the real reason — size, type, permission
    throw new Error(payload?.message || "That file could not be uploaded");
  }

  /*
   * One retry, and only for a transport failure or a 5xx from storage.
   *
   * A signed URL is single-use, so a retry cannot reuse it — the caller starts
   * over and gets a fresh token. A 4xx is not retried: it means the request
   * itself was wrong, and repeating it would only waste the rate-limit budget.
   */
  const put = await putBytes(payload.signedUrl, file);
  if (!put.ok && put.retryable) {
    const again = await signAndPut(file, body, endpoint);
    if (again) return again;
    throw new Error("That file could not be uploaded. Please try again.");
  }
  if (!put.ok) throw new Error("That file could not be uploaded. Please try again.");

  return payload.key;
}

async function putBytes(signedUrl: string, file: File): Promise<{ ok: boolean; retryable: boolean }> {
  try {
    const response = await fetch(signedUrl, {
      method: "PUT",
      headers: { "content-type": file.type || "application/octet-stream" },
      body: file,
    });
    return { ok: response.ok, retryable: !response.ok && response.status >= 500 };
  } catch {
    // network failure mid-transfer: worth one more attempt with a new token
    return { ok: false, retryable: true };
  }
}

/** One file, signed then PUT. Returns null when the driver is firebase. */
async function uploadToSupabase(file: File, options: UploadOptions): Promise<string | null> {
  return signAndPut(
    file,
    { module: options.module ?? "tasks", ...(options.ownerId ? { ownerId: options.ownerId } : {}) },
    "/api/files/sign-upload"
  );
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

  const key = await signAndPut(file, { publicId }, "/api/files/application-sign-upload");
  if (key === null) {
    // driver is firebase: the candidate's browser uploads the legacy way
    const [url] = await uploadViaFirebase([file]);
    return url;
  }
  return key;
}
