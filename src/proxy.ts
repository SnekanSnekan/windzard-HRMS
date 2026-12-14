import { NextResponse, type NextRequest } from "next/server";

import { authorize } from "./helpers/access";
import { readSession } from "@/server/auth/session";
import { DEMO_COOKIE, isDemoMode, isDemoRole } from "./lib/demo";

/*
 * Next.js 16 `proxy` (the renamed `middleware`). It only decides where a page
 * request goes (the real checks stay in the page gate, LayoutProvider), and it is
 * the server-side gate for every /api route (src/helpers/access.ts).
 *
 * The one rule that keeps the redirects from looping: the proxy and the page gate
 * must agree on what a "session" is.
 *  - Frontend-only demo mode (default): only a valid `wz_demo` cookie counts. A
 *    leftover real NextAuth session cookie is ignored. Counting it sent /login to
 *    /dashboard while the page gate (which has no demo session) sent it straight
 *    back to /login, forever.
 *  - Real backend mode (NEXT_PUBLIC_DASHBOARD_DEMO=false): a session counts only
 *    when NextAuth verifies the cookie here (src/server/auth/session.ts), so an
 *    expired cookie is no session and a signed-in visitor can safely be sent off
 *    the auth pages. `readSession` also confirms the account is still active, so
 *    a deactivated user is redirected like a stranger rather than shown a shell.
 */
/*
 * Demo mode in a production build is almost certainly an accident.
 *
 * It cannot expose real data — the /api/ branch below runs first and accepts
 * only a NextAuth session, so the visitor-writable `wz_demo` cookie grants
 * nothing on the API in any mode — but it would serve the mock-data app, with
 * its "Demo Admin" sign-in, to the public. NEXT_PUBLIC_DASHBOARD_DEMO is
 * inlined at BUILD time, so this cannot be corrected by changing an
 * environment variable afterwards: the build has to be redone. Hence a loud
 * line in the platform log, once per instance.
 */
if (isDemoMode && process.env.NODE_ENV === "production") {
  console.error(
    "NEXT_PUBLIC_DASHBOARD_DEMO=true in a PRODUCTION build: demo sign-in is enabled and mock data is being served. " +
      "Rebuild with the flag unset. The API is unaffected — it accepts only NextAuth sessions."
  );
}

const publicRoutes = ["/", "/login", "/register", "/forgot-password"];
const authPages = ["/login", "/register", "/forgot-password"];
/*
 * Public page trees. /apply/<publicId> is the candidate's application form:
 * it is reached from a shared link, by someone who has no account and must
 * not be bounced to /login. It is also the only page a signed-in admin can
 * open without the gate redirecting them, so previewing a posting works.
 */
const publicPrefixes = ["/apply"];

const isPublicPath = (pathname: string) =>
  publicRoutes.includes(pathname) || publicPrefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // The API is always authenticated and role-checked here, in every mode. The demo
  // cookie is never a credential: a demo session never calls the API.
  if (pathname.startsWith("/api/")) {
    const session = await readSession(request);
    const denied = authorize(request.method, pathname, session);
    /*
     * RBAC blueprint §9.5 shape, with the top-level `message` every existing
     * client reads kept beside it. X-Permissions-Version tells the browser
     * when to refetch /api/me/permissions (§10).
     */
    const response = denied
      ? NextResponse.json(
          { message: denied.message, error: { code: denied.code, message: denied.message, details: denied.details ?? {} } },
          { status: denied.status }
        )
      : NextResponse.next();
    if (session) response.headers.set("X-Permissions-Version", String(session.access.version));
    return response;
  }

  // only in a demo build: the cookie is visitor-writable, so outside one it is
  // not a session and must not open a protected page
  const demoSession = isDemoMode && isDemoRole(request.cookies.get(DEMO_COOKIE)?.value);
  // a session only counts when NextAuth verifies the cookie AND the account is
  // still active (an expired cookie, or a deactivated user, is no session)
  const realToken = !isDemoMode && (await readSession(request)) !== null;
  const hasSession = demoSession || realToken;

  // no session on a protected page: go to the login page
  if (!hasSession && !isPublicPath(pathname)) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // already signed in and asking for an auth page: go to the dashboard
  if (hasSession && authPages.includes(pathname)) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return NextResponse.next();
}

export const config = {
  // the API (gated above), and every page except Next internals and static files
  matcher: ["/api/:path*", "/((?!api|_next|favicon.ico|brand|uploads|assets|.*\\..*).*)"],
};
