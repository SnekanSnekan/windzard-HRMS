import { NextResponse, type NextRequest } from "next/server";

import { HttpError, requireUser } from "@/server/auth/session";
import { errorBody } from "@/server/http/error-body";
import { messages } from "@/server/http/messages";
import { mobileAccess, mobileProfile } from "@/server/services/mobile-session";

/*
 * GET /api/mobile/session → { data: { user, access }, message }
 *
 * What the mobile app reads on start with its saved bearer token. 401 when the
 * token is missing, expired, or the account was deactivated.
 */
export async function GET(request: NextRequest) {
  try {
    const session = await requireUser(request);
    const user = await mobileProfile(session._id);
    if (!user) return NextResponse.json({ data: null, message: messages.errors.unauthenticated }, { status: 401 });
    return NextResponse.json(
      { data: { user, access: mobileAccess(session.access) }, message: messages.auth.currentUserOk },
      { headers: { "X-Permissions-Version": String(session.access.version), "Cache-Control": "no-store" } }
    );
  } catch (error) {
    if (error instanceof HttpError) return NextResponse.json(errorBody(error, { withData: true }), { status: error.status });
    console.error("mobile session failed:", error);
    return NextResponse.json({ data: null, message: messages.errors.currentUser }, { status: 500 });
  }
}
