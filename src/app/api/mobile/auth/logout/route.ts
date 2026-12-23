import { NextResponse } from "next/server";

import { messages } from "@/server/http/messages";

/*
 * POST /api/mobile/auth/logout → { data: null, message }
 *
 * Mobile tokens are stateless today: the app deletes its copy from the secure
 * store. Server-side revocation per device is plan item B3.
 */
export async function POST() {
  return NextResponse.json({ data: null, message: messages.auth.logoutOk });
}
