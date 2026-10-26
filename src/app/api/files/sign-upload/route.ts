import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { HttpError, requireUser } from "@/server/auth/session";
import { canUploadAs } from "@/server/storage/authorize";
import { legacyUploadsAllowed, storageDriver } from "@/server/storage/config";
import { isStorageModule } from "@/server/storage/paths";
import { StorageError, signUploadTarget } from "@/server/storage/service";

/*
 * Hands an authenticated caller a one-off URL to PUT a file straight into
 * Supabase, bypassing Vercel Functions entirely.
 *
 * WHY THIS EXISTS
 * Vercel refuses a request body at roughly 4.5MB with
 * FUNCTION_PAYLOAD_TOO_LARGE, before the function runs — so the proxied
 * /api/files/upload could never carry a 25MB attachment, a 10MB document, or
 * even the documented 5MB résumé. The bytes now go browser → Supabase. Only
 * this small JSON request reaches a Function, so requirement 13 (keep the
 * signing payload tiny) holds by construction.
 *
 * WHAT IS STILL ENFORCED HERE
 * Everything the proxied route enforced, because all of it is metadata:
 *   - a session (requireUser);
 *   - a known module;
 *   - the module's type and size limits (validateUpload, inside
 *     signUploadTarget);
 *   - ownership — a body-supplied ownerId is honoured only for an admin, and
 *     only after canUploadAs agrees;
 *   - the key is derived server-side, so the browser never names a path.
 *
 * The token that comes back is scoped to exactly one key and expires. It is not
 * the service-role key and cannot read, list, or write anything else.
 *
 * The declared size is a CLAIM. A browser can ask for a small token and send
 * more, and a token does not prove the bytes arrived at all — so the object is
 * re-verified from Supabase's own metadata before any reference to it is
 * stored (verifyStoredObject, requirement 12).
 */

const OBJECT_ID = /^[0-9a-fA-F]{24}$/;

export async function POST(request: NextRequest) {
  try {
    const session = await requireUser(request);

    if (storageDriver !== "supabase") {
      // fail closed in production, exactly as the proxied uploader does
      if (!legacyUploadsAllowed) {
        return NextResponse.json({ message: "File storage is not configured" }, { status: 503 });
      }
      return NextResponse.json({ message: "Supabase uploads are not active", driver: "firebase" }, { status: 409 });
    }

    const body = await request.json().catch(() => null);
    if (!body) return NextResponse.json({ message: "Expected an upload request" }, { status: 400 });

    const { module, filename, contentType, size, ownerId: requested } = body as Record<string, unknown>;

    if (!isStorageModule(module)) {
      return NextResponse.json({ message: "Unknown upload target" }, { status: 400 });
    }
    if (typeof filename !== "string" || filename.length === 0 || filename.length > 255) {
      return NextResponse.json({ message: "No file was supplied" }, { status: 400 });
    }
    if (typeof size !== "number" || !Number.isFinite(size)) {
      return NextResponse.json({ message: "That file is empty" }, { status: 400 });
    }

    const ownerId = typeof requested === "string" && OBJECT_ID.test(requested) ? requested : session._id;
    if (!canUploadAs(module, ownerId, session)) {
      return NextResponse.json({ message: "You do not have permission to do this" }, { status: 403 });
    }

    const target = await signUploadTarget({
      module,
      ownerId,
      filename,
      contentType: typeof contentType === "string" ? contentType : "",
      size,
    });

    // the key is what the caller stores; the URL is single-use and short-lived
    return NextResponse.json({ key: target.key, signedUrl: target.signedUrl, message: "Upload ready" });
  } catch (error) {
    if (error instanceof HttpError || error instanceof StorageError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    console.error("sign upload failed:", error);
    return NextResponse.json({ message: "That upload could not be started" }, { status: 500 });
  }
}
