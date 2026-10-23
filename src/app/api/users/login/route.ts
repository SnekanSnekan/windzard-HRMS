import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { signIn } from "@/auth";
import { messages } from "@/server/http/messages";
import { LOGIN_LIMITS, check, clientIp } from "@/server/http/rate-limit";
import { firstIssue, loginSchema } from "@/features/auth/schemas";

/*
 * Sign in. Same URL, same request body, same response envelope and the same
 * message strings as before — only the mechanism underneath changed, from a
 * hand-signed jose cookie to NextAuth's `signIn`.
 *
 * The credential check itself lives in src/server/auth/credentials.ts, which is
 * also what NextAuth's own /api/auth/callback/credentials endpoint reaches. One
 * chokepoint, so the bcrypt comparison, the `isActive` gate and the rate limit
 * cannot drift apart between the two entry points.
 *
 * ERROR MAPPING (migration plan §6.4)
 * NextAuth reports a failed `authorize` as a CredentialsSignin, which on its own
 * would collapse the 401 and the 403 into one generic answer. `authorize`
 * therefore throws subclasses carrying a `code`, and this route maps each code
 * back to the exact status and message the API has always returned. The strings
 * come from the catalogue; nothing here invents wording.
 */

const tooMany = (retryAfter: number) =>
  NextResponse.json(
    { message: messages.errors.tooManyLogins },
    { status: 429, headers: { "Retry-After": String(retryAfter) } }
  );

/**
 * Digs the `code` out of whatever NextAuth threw.
 *
 * `signIn` wraps a provider error, and the depth of that wrapping is an
 * implementation detail of a beta release — so this walks `cause`/`err` rather
 * than assuming a shape. The error object is also returned, because
 * RateLimitedError carries `retryAfter` on it.
 */
function signInFailure(error: unknown): { code?: string; error?: Record<string, unknown> } {
  const seen = new Set<unknown>();
  let current: unknown = error;
  for (let depth = 0; depth < 6 && current && typeof current === "object"; depth += 1) {
    if (seen.has(current)) break;
    seen.add(current);
    const candidate = current as Record<string, unknown>;
    if (typeof candidate.code === "string" && candidate.code !== "credentials") {
      return { code: candidate.code, error: candidate };
    }
    current = candidate.cause ?? (candidate as { err?: unknown }).err;
  }
  return {};
}

export async function POST(request: NextRequest) {
  let email = "";
  try {
    /*
     * Validated here as well as in `authorize`, so a malformed body keeps
     * answering with this route's own field message ("Enter a valid email
     * address") instead of a generic sign-in failure. The baseline records
     * those 400s.
     */
    const parsed = loginSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json({ message: firstIssue(parsed.error) }, { status: 400 });
    }
    email = parsed.data.email;

    /*
     * `redirect: false` keeps this an API call: NextAuth sets the session
     * cookie on the response and returns, instead of answering with a 302 to
     * its own sign-in page.
     */
    await signIn("credentials", { ...parsed.data, redirect: false });

    return NextResponse.json({ message: messages.auth.loginOk });
  } catch (error) {
    const { code, error: thrown } = signInFailure(error);

    switch (code) {
      case "invalid_credentials":
        // one message for "no such user" and "wrong password" (§8: no enumeration)
        return NextResponse.json({ message: messages.auth.loginFailed }, { status: 401 });

      case "inactive_account":
        return NextResponse.json({ message: messages.auth.inactive }, { status: 403 });

      case "rate_limited": {
        /*
         * `retryAfter` travels on the thrown error, but custom properties
         * surviving NextAuth's wrapping is not something to rely on in a beta.
         * The limiter is read-only here (`check` does not count a failure), so
         * re-asking it for the remaining window is a safe fallback.
         */
        const carried = typeof thrown?.retryAfter === "number" ? thrown.retryAfter : 0;
        if (carried > 0) return tooMany(carried);
        const [account, ip] = await Promise.all([
          check(`login:user:${email.toLowerCase()}`, LOGIN_LIMITS.perAccount),
          check(`login:ip:${clientIp(request)}`, LOGIN_LIMITS.perIp),
        ]);
        return tooMany(Math.max(account.retryAfter, ip.retryAfter, 1));
      }

      case "invalid_request":
        return NextResponse.json(
          { message: typeof thrown?.issue === "string" ? thrown.issue : messages.errors.loginFailed },
          { status: 400 }
        );

      default:
        console.error("login failed:", error);
        return NextResponse.json({ message: messages.errors.loginFailed }, { status: 500 });
    }
  }
}
