import { NextResponse, type NextRequest } from "next/server";

import { DEMO_COOKIE, isDemoMode, isDemoRole } from "./lib/demo";

/*
 * Next.js 16 `proxy` (the renamed `middleware`). It only decides where a page
 * request goes; the real checks stay in the page gate (LayoutProvider).
 *
 * The one rule that keeps the redirects from looping: the proxy and the page gate
 * must agree on what a "session" is.
 *  - Frontend-only demo mode (default): only a valid `wz_demo` cookie counts. A
 *    leftover real-login `token` cookie is ignored. Counting it sent /login to
 *    /dashboard while the page gate (which has no demo session) sent it straight
 *    back to /login, forever.
 *  - Real backend mode (NEXT_PUBLIC_DASHBOARD_DEMO=false): a `token` cookie also
 *    counts as a session for protected pages, but it never redirects a visitor
 *    away from the auth pages, because an expired token cannot be told from a
 *    valid one here.
 */
const publicRoutes = ["/", "/login", "/register", "/forgot-password"];
const authPages = ["/login", "/register", "/forgot-password"];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const demoSession = isDemoRole(request.cookies.get(DEMO_COOKIE)?.value);
  const realToken = !isDemoMode && Boolean(request.cookies.get("token")?.value);
  const hasSession = demoSession || realToken;

  // no session on a protected page: go to the login page
  if (!hasSession && !publicRoutes.includes(pathname)) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // a demo session on an auth page: go to the dashboard
  if (demoSession && authPages.includes(pathname)) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return NextResponse.next();
}

export const config = {
  // every page; skip the API (untouched), Next internals and static files
  matcher: ["/((?!api|_next|favicon.ico|brand|uploads|assets|.*\\..*).*)"],
};
