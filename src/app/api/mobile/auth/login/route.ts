import { NextResponse, type NextRequest } from "next/server";

import {
  InactiveAccountError,
  InvalidCredentialsError,
  InvalidRequestError,
  RateLimitedError,
  authorizeCredentials,
} from "@/server/auth/credentials";
import { issueMobileToken } from "@/server/auth/mobile-token";
import { messages } from "@/server/http/messages";
import { resolveAccess } from "@/server/rbac/resolver";
import { mobileAccess, mobileProfile } from "@/server/services/mobile-session";
import { firstIssue, loginSchema } from "@/features/auth/schemas";

/*
 * POST /api/mobile/auth/login  { email, password }
 *   → { data: { token, user, access }, message }
 *
 * The mobile app's sign-in (MOBILE-APP-PLAN.md B1). The credential check is the
 * web's own — authorizeCredentials: same bcrypt comparison, isActive gate and
 * per-IP / per-account rate limit — so the two entry points cannot drift. The
 * only difference is the output: a bearer token in the body instead of a cookie.
 */
export async function POST(request: NextRequest) {
  const parsed = loginSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ message: firstIssue(parsed.error) }, { status: 400 });

  try {
    const { id } = await authorizeCredentials(parsed.data, request);
    const [user, access] = await Promise.all([mobileProfile(id), resolveAccess(id)]);
    if (!user) return NextResponse.json({ message: messages.auth.loginFailed }, { status: 401 });

    const token = await issueMobileToken(id);
    return NextResponse.json(
      { data: { token, user, access: mobileAccess(access) }, message: messages.auth.loginOk },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    if (error instanceof InvalidCredentialsError) {
      return NextResponse.json({ message: messages.auth.loginFailed }, { status: 401 });
    }
    if (error instanceof InactiveAccountError) {
      return NextResponse.json({ message: messages.auth.inactive }, { status: 403 });
    }
    if (error instanceof RateLimitedError) {
      return NextResponse.json(
        { message: messages.errors.tooManyLogins },
        { status: 429, headers: { "Retry-After": String(Math.max(error.retryAfter, 1)) } }
      );
    }
    if (error instanceof InvalidRequestError) {
      return NextResponse.json({ message: error.issue }, { status: 400 });
    }
    console.error("mobile login failed:", error);
    return NextResponse.json({ message: messages.errors.loginFailed }, { status: 500 });
  }
}
