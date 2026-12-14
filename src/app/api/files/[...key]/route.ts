import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { HttpError, requireUser } from "@/server/auth/session";
import { errorResponse } from "@/server/http/error-body";
import { canDeleteObject } from "@/server/storage/authorize";
import { parseObjectKey } from "@/server/storage/paths";
import { StorageError, removeObject } from "@/server/storage/service";

/*
 * Permission-gated deletion of one stored object: the key's module decides
 * which permission is needed (canDeleteObject, src/server/storage/authorize.ts).
 *
 * This is a new capability — Firebase had no delete path at all, so removed
 * attachments accumulated in the bucket forever. It is deliberately NOT wired
 * to the form's remove button: there, clicking X still only drops the
 * reference from the form, which keeps that action undoable by abandoning the
 * edit. Existing behaviour is preserved; this endpoint is for deliberate
 * cleanup.
 *
 * The key arrives as path segments and is re-validated by parseObjectKey
 * before anything is touched, so a traversal attempt is rejected rather than
 * resolved.
 */

export async function DELETE(request: NextRequest, ctx: { params: Promise<{ key: string[] }> }) {
  try {
    const session = await requireUser(request);

    const { key: segments } = await ctx.params;
    const key = (segments ?? []).join("/");

    const parsed = parseObjectKey(key);
    if (!parsed) return NextResponse.json({ message: "That file reference is not valid" }, { status: 400 });

    if (!canDeleteObject(parsed, session)) {
      return NextResponse.json(
        { message: "You do not have permission to do this", error: { code: "FORBIDDEN", message: "You do not have permission to do this", details: { module: parsed.module, action: "delete" } } },
        { status: 403 }
      );
    }

    await removeObject(key);
    return NextResponse.json({ message: "File deleted successfully" });
  } catch (error) {
    if (error instanceof HttpError) return errorResponse(error);
    if (error instanceof StorageError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    console.error("file delete failed:", error);
    return NextResponse.json({ message: "That file could not be deleted" }, { status: 500 });
  }
}
