import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { HttpError, requireUser } from "@/server/auth/session";
import { canReadObject } from "@/server/storage/authorize";
import { parseObjectKey } from "@/server/storage/paths";
import { signObjects } from "@/server/storage/service";

/*
 * Batch signing.
 *
 * POST rather than GET because a list view sends many keys at once, and one
 * round trip per page is the whole reason photos can live in a private bucket
 * without a request per row.
 *
 * Authorization happens per key, here, at the moment of signing — not when the
 * key was first handed out. A key that the caller may not read comes back as
 * null, with no indication of whether the object exists, so this endpoint
 * cannot be used to probe for files.
 */

const MAX_KEYS = 100;

export async function POST(request: NextRequest) {
  try {
    const session = await requireUser(request);

    const body = await request.json().catch(() => null);
    const keys = body && Array.isArray(body.keys) ? body.keys : null;
    if (!keys) return NextResponse.json({ message: "Expected a list of file keys" }, { status: 400 });
    if (keys.length > MAX_KEYS) {
      return NextResponse.json({ message: `Too many files requested (maximum ${MAX_KEYS})` }, { status: 400 });
    }

    const urls: Record<string, string | null> = {};
    const permitted: string[] = [];

    for (const raw of keys) {
      if (typeof raw !== "string") continue;
      const parsed = parseObjectKey(raw);
      // a malformed key and a forbidden one are answered identically
      if (!parsed || !canReadObject(parsed, session)) {
        urls[raw] = null;
        continue;
      }
      permitted.push(raw);
    }

    if (permitted.length > 0) Object.assign(urls, await signObjects(permitted));

    return NextResponse.json({ urls, message: "Signed urls generated successfully" });
  } catch (error) {
    if (error instanceof HttpError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    console.error("signing failed:", error);
    return NextResponse.json({ message: "Those files could not be opened" }, { status: 500 });
  }
}
