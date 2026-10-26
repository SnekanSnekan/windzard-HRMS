import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { HttpError, requireUser } from "@/server/auth/session";
import { MAX_UPLOAD_BYTES, MULTIPART_OVERHEAD_BYTES, legacyUploadsAllowed, storageDriver } from "@/server/storage/config";
import { canUploadAs } from "@/server/storage/authorize";
import { isStorageModule } from "@/server/storage/paths";
import { StorageError, uploadObject } from "@/server/storage/service";

/*
 * Authenticated upload.
 *
 * The owner id is derived from the session, never from the body — except when
 * an admin is acting for another user (the user editor attaching a photo or a
 * document to someone else's record), which canUploadAs() is the only path to.
 *
 * Returns a storage KEY, not a URL. Reading it back always goes through
 * /api/files/sign, which re-checks authorization at that moment.
 */

const OBJECT_ID = /^[0-9a-fA-F]{24}$/;

/*
 * DEPRECATED — superseded by the signed-URL flow.
 *
 * Vercel refuses a request body at roughly 4.5MB (FUNCTION_PAYLOAD_TOO_LARGE)
 * before the function is entered, so this proxied route cannot carry a 25MB
 * attachment, a 10MB document, or even the documented 5MB resume. Uploads now
 * go browser -> Supabase via /api/files/sign-upload, and no application code
 * calls this any more (only the regression suites, which still assert its
 * guards).
 *
 * Kept deliberately, not deleted: it still works below the platform limit and
 * is a one-line client fallback if the signed flow misbehaves in production.
 * Remove once the signed flow has shipped one clean release.
 */

export async function POST(request: NextRequest) {
  try {
    const session = await requireUser(request);

    /*
     * The driver lives here, not in the browser: STORAGE_DRIVER is not a
     * NEXT_PUBLIC_ variable. While it is "firebase" this endpoint declines and
     * names the active driver, and the client falls back to the legacy
     * uploader. Reading legacy files is unaffected either way.
     */
    if (storageDriver !== "supabase") {
      /*
       * Fail closed in production. The 409 below is what tells the browser to
       * upload to Firebase instead, so emitting it from a production deploy
       * that merely forgot STORAGE_DRIVER would keep writing new files to the
       * backend we are migrating off — silently. There, this is a
       * misconfiguration and nothing is written anywhere.
       */
      if (!legacyUploadsAllowed) {
        return NextResponse.json({ message: "File storage is not configured" }, { status: 503 });
      }
      return NextResponse.json({ message: "Supabase uploads are not active", driver: "firebase" }, { status: 409 });
    }

    /*
     * Size is checked from the declared length before the body is parsed.
     * A request larger than any module allows cannot be buffered (proxy.ts
     * matches /api/:path*, so the body is cloned into memory), and formData()
     * then fails with a parse error that would surface as "Expected a file
     * upload" — a 400 reading as "you sent nothing" for what is really a
     * too-large file. validateUpload still applies the per-kind limit after.
     */
    const declared = Number(request.headers.get("content-length") ?? "");
    if (Number.isFinite(declared) && declared > MAX_UPLOAD_BYTES + MULTIPART_OVERHEAD_BYTES) {
      const mb = Math.round((MAX_UPLOAD_BYTES / (1024 * 1024)) * 10) / 10;
      return NextResponse.json({ message: `That file is larger than ${mb} MB` }, { status: 413 });
    }

    const form = await request.formData().catch(() => null);
    if (!form) return NextResponse.json({ message: "Expected a file upload" }, { status: 400 });

    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ message: "No file was supplied" }, { status: 400 });
    }

    const module = form.get("module");
    if (!isStorageModule(module)) {
      return NextResponse.json({ message: "Unknown upload target" }, { status: 400 });
    }

    /*
     * A body-supplied ownerId is accepted only from an admin, and only after
     * canUploadAs() agrees. Everyone else stores against their own id, so a
     * forged value cannot place a file under another user's prefix.
     */
    const requested = form.get("ownerId");
    const ownerId = typeof requested === "string" && OBJECT_ID.test(requested) ? requested : session._id;

    if (!canUploadAs(module, ownerId, session)) {
      return NextResponse.json({ message: "You do not have permission to do this" }, { status: 403 });
    }

    const { key } = await uploadObject({ module, ownerId, file });
    return NextResponse.json({ key, message: "File uploaded successfully" });
  } catch (error) {
    if (error instanceof HttpError || error instanceof StorageError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    console.error("file upload failed:", error);
    return NextResponse.json({ message: "That file could not be uploaded" }, { status: 500 });
  }
}
