import { NextResponse } from "next/server";

import { signOut } from "@/auth";
import { SESSION_COOKIE_NAME, useSecureCookies } from "@/auth.config";
import { messages } from "@/server/http/messages";

/*
 * Sign out. Same URL, same 200 and the same "Logout Successfully" message.
 *
 * Still safe to call without a session — that is how the client's session gate
 * recovers from an expired cookie (src/components/LayoutProvider.tsx), so this
 * must stay a 200 and must stay on the public allowlist.
 */
export async function POST() {
  const response = NextResponse.json({ message: messages.auth.logoutOk }, { status: 200 });

  try {
    await signOut({ redirect: false });
  } catch (error) {
    /*
     * Clearing a session that is already gone is not a failure the caller can
     * act on, and a 500 here would strand the client's recovery path:
     * LayoutProvider calls logout precisely when it has just decided the
     * session is invalid.
     */
    console.error("logout failed:", error);
  }

  /*
   * Clear the cookie unconditionally, on top of signOut().
   *
   * signOut() only clears a session it can validate. The caller that needs
   * clearing most is the one holding an EXPIRED or malformed cookie — exactly
   * the case LayoutProvider logs out for — and for that caller signOut() sees
   * no session and sets no clearing header, leaving the dead cookie in the
   * browser to be re-sent on every subsequent request. The previous
   * implementation cleared it unconditionally; the attributes below match the
   * ones it was set with, which is what makes a browser actually drop it.
   */
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: useSecureCookies,
    /*
     * Both, deliberately. `maxAge: 0` is what the previous implementation sent
     * and what the baseline records, but Next's cookie serializer treats 0 as
     * falsy and omits `Max-Age` entirely — leaving an empty-valued cookie that
     * survives until the browser closes instead of being removed. `expires` in
     * the past is not dropped, so the cookie is actually deleted.
     */
    maxAge: 0,
    expires: new Date(0),
  });

  return response;
}
