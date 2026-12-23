import { decode, encode } from "next-auth/jwt";

/*
 * Bearer tokens for the HRMS mobile app (MOBILE-APP-PLAN.md §7, B1/B2).
 *
 * A phone app cannot carry the web's httpOnly session cookie, so the mobile
 * login hands out the same kind of token NextAuth already uses — an encrypted
 * JWT (JWE) keyed by AUTH_SECRET — and the app sends it as
 * `Authorization: Bearer <token>`.
 *
 * The SALT is different from the cookie's (which is the cookie name), so the
 * two key derivations never meet: a web session cookie is not accepted as a
 * bearer token, and a mobile token is not accepted as a cookie.
 *
 * The token holds only the user id. Everything else — is the account still
 * active, what may it do — is re-read by the session facade on every request,
 * exactly as for a cookie session (src/server/auth/session.ts), so
 * deactivating a user locks their phone out within the same 60 s window.
 *
 * Not built yet (plan B3): per-device revocation. Until then a token lives for
 * MOBILE_TOKEN_SECONDS unless the account is deactivated or AUTH_SECRET rotates.
 */

const SALT = "wz-hrms.mobile-token.v1";

/** 30 days: a phone should not ask for the password every morning. */
export const MOBILE_TOKEN_SECONDS = 60 * 60 * 24 * 30;

function secret(): string {
  const value = process.env.AUTH_SECRET;
  if (!value) throw new Error("AUTH_SECRET is not set");
  return value;
}

export async function issueMobileToken(userId: string): Promise<string> {
  return encode({ salt: SALT, secret: secret(), maxAge: MOBILE_TOKEN_SECONDS, token: { sub: userId, kind: "mobile" } });
}

/** The user id inside a valid, unexpired mobile token, or null. Never throws. */
export async function verifyMobileToken(token: string): Promise<string | null> {
  try {
    const payload = await decode({ salt: SALT, secret: secret(), token });
    if (!payload || payload.kind !== "mobile" || typeof payload.sub !== "string" || !payload.sub) return null;
    return payload.sub;
  } catch {
    return null;
  }
}

/** `Authorization: Bearer <token>` → the token, or null when there is no bearer header. */
export function bearerFrom(header: string | null | undefined): string | null {
  const match = /^Bearer\s+(\S+)\s*$/i.exec(header ?? "");
  return match ? match[1] : null;
}
