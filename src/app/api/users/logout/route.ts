import { NextResponse } from "next/server";
import { TOKEN_COOKIE, cookieOptions } from "@/server/auth/session";
import { messages } from "@/server/http/messages";

export async function POST() {
  const response = NextResponse.json({ message: messages.auth.logoutOk }, { status: 200 });
  // same attributes as login, so the browser really drops the cookie
  response.cookies.set(TOKEN_COOKIE, "", { ...cookieOptions, maxAge: 0 });
  return response;
}
