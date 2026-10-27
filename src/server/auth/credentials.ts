import { CredentialsSignin } from "next-auth";
import bcrypt from "bcryptjs";

import { connectDB } from "@/config/dbConfig";
import User from "@/models/User";
import { escapeRegex } from "@/server/auth/email";
import { LOGIN_LIMITS, check, clientIp, fail, reset } from "@/server/http/rate-limit";
import { loginSchema } from "@/features/auth/schemas";

/*
 * Credential verification for the NextAuth Credentials provider.
 *
 * This is the existing /api/users/login logic, moved rather than rewritten:
 * the same zod schema, the same escaped case-insensitive lookup, the same
 * bcrypt comparison against the stored hash, the same `isActive` gate, and the
 * same per-IP / per-account rate limit. Requirement: existing users and bcrypt
 * hashes keep working untouched (cost-10 hashes are verified in place).
 *
 * WHY THE RATE LIMIT IS HERE, not only in the route
 * -------------------------------------------------
 * Phase 3 makes /api/auth/* publicly reachable (src/helpers/access.ts), which
 * includes NextAuth's own `callback/credentials`. That endpoint accepts
 * email+password, so without a limiter it would be an unthrottled
 * credential-testing oracle sitting next to the throttled /api/users/login —
 * a regression even though NextAuth is not yet the active provider.
 *
 * Putting the limiter in `authorize` covers both entry points through one
 * in-memory store (same module, same keys). In Phase 4, when /api/users/login
 * delegates here via signIn(), the route's own duplicate check is removed so a
 * single failure is counted once. Until then the route keeps its check and this
 * one is simply never reached by the route's traffic.
 *
 * ERROR MAPPING (plan §6.4)
 * -------------------------
 * NextAuth collapses a `null` return into one generic CredentialsSignin, which
 * would merge the 401 "Invalid email or password" and the 403 "User is
 * inactive , please contact admin" that the ICPR rule freezes separately. So
 * this never returns null — it throws a subclass carrying a `code`, and the
 * caller maps that code to the exact message and status. The message strings
 * themselves stay in src/server/http/messages.ts; nothing here invents wording.
 */

/** Unknown email AND wrong password both land here — one code, no enumeration. */
export class InvalidCredentialsError extends CredentialsSignin {
  code = "invalid_credentials";
}

/** Correct password, but the account is switched off. */
export class InactiveAccountError extends CredentialsSignin {
  code = "inactive_account";
}

/** The body failed validation before any lookup happened. */
export class InvalidRequestError extends CredentialsSignin {
  code = "invalid_request";
  constructor(public issue: string) {
    super();
  }
}

/** Too many failures for this IP or this account. */
export class RateLimitedError extends CredentialsSignin {
  code = "rate_limited";
  constructor(public retryAfter: number) {
    super();
  }
}

/*
 * `escapeRegex` now lives in ./email.ts, which is also what the registration
 * routes use for their duplicate check. Two copies of a regex escape in the
 * same auth folder — one of them guarding sign-in — is a drift hazard, so
 * there is one definition. The behaviour here is unchanged.
 */

/**
 * The Credentials provider's `authorize`.
 *
 * @param credentials raw credentials from the sign-in call
 * @param request used only for the client IP; NextAuth v5 passes it through
 * @returns the user shape NextAuth puts into the `jwt` callback
 * @throws CredentialsSignin subclasses above — never returns null
 */
export async function authorizeCredentials(
  credentials: Partial<Record<string, unknown>>,
  request: Request
) {
  const parsed = loginSchema.safeParse(credentials);
  if (!parsed.success) {
    throw new InvalidRequestError(parsed.error.issues[0]?.message ?? "Invalid request");
  }
  const { email, password } = parsed.data;

  // only failures are counted, so a shared office IP is never locked out (§8)
  const ipKey = `login:ip:${clientIp(request)}`;
  const blockedIp = await check(ipKey, LOGIN_LIMITS.perIp);
  if (!blockedIp.allowed) throw new RateLimitedError(blockedIp.retryAfter);

  const accountKey = `login:user:${email.toLowerCase()}`;
  const blockedAccount = await check(accountKey, LOGIN_LIMITS.perAccount);
  if (!blockedAccount.allowed) throw new RateLimitedError(blockedAccount.retryAfter);

  /*
   * Awaited, not fire-and-forget. The counters live in MongoDB now, and a
   * serverless instance can be frozen the moment the response is sent — an
   * unawaited write could simply never land, which would mean failures going
   * uncounted exactly under load.
   */
  const countFailure = () => Promise.all([fail(ipKey, LOGIN_LIMITS.windowMs), fail(accountKey, LOGIN_LIMITS.windowMs)]);

  await connectDB();

  // case-insensitive exact match: accounts created before emails were lower-cased still sign in
  const user = await User.findOne({ email: new RegExp(`^${escapeRegex(email)}$`, "i") });

  // one error for "no such user" and "wrong password" so accounts cannot be enumerated
  const validPassword = user ? await bcrypt.compare(password, user.password) : false;
  if (!user || !validPassword) {
    await countFailure();
    throw new InvalidCredentialsError();
  }

  if (!user.isActive) {
    // a correct password for a disabled account: not a guess, so it is not counted
    throw new InactiveAccountError();
  }

  await Promise.all([reset(accountKey), reset(ipKey)]);

  /*
   * `id` is what NextAuth requires and what becomes `token.sub`; `userType` is
   * carried so the jwt callback can put it on the token. Nothing else is
   * returned — no password hash, no profile fields. The full user document is
   * still served only by /api/users/currentuser, which re-reads it and
   * re-checks isActive.
   */
  return {
    id: String(user._id),
    userType: user.userType as string | undefined,
  };
}
