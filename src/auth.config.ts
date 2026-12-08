import type { NextAuthConfig } from "next-auth";

/*
 * Shared NextAuth configuration — deliberately free of any database or bcrypt
 * import (migration plan §5.1).
 *
 * Two NextAuth instances are built from this file:
 *
 *   src/auth.ts                            full instance, adds the Credentials
 *                                          provider. Used by the route handler
 *                                          and (Phase 4) by /api/users/login.
 *   src/server/auth/providers/nextauth.ts  read-only instance, config only.
 *                                          Used by the session facade, which
 *                                          proxy.ts imports on every request.
 *
 * Reading a session only needs the secret and the callbacks, never the
 * provider's `authorize`, so the read path must not drag Mongoose and bcryptjs
 * into the request-gating path. That is the whole reason this file exists
 * separately.
 */

/**
 * `secure` only in production — the same rule as `cookieOptions` in
 * src/server/auth/session.ts, which the Phase 1 baseline asserts on every login
 * and logout response.
 */
export const useSecureCookies = process.env.NODE_ENV === "production";

/**
 * The session cookie's name.
 *
 * Plan §6.2: NextAuth keeps its own default name rather than reusing `token`,
 * so the Phase 4 bridge can tell an old jose cookie from a new NextAuth one and
 * logout can clear both. NextAuth adds the `__Secure-` prefix itself whenever
 * secure cookies are on, so the prefix is reproduced here to keep this constant
 * and the real cookie in step.
 */
export const SESSION_COOKIE_NAME = `${useSecureCookies ? "__Secure-" : ""}authjs.session-token`;

/** §8: maxAge=86400, matching the JWT. Same value the jose provider uses. */
export const SESSION_SECONDS = 60 * 60 * 24;

export const authConfig = {
  /*
   * Behind nginx/pm2 on the app's own host (blueprint D11), so the forwarded
   * host has to be trusted or every callback-URL check fails. AUTH_TRUST_HOST
   * in .env.local does the same thing; both are set so neither alone is a
   * single point of failure.
   */
  trustHost: true,

  /** /login already exists, with the demo accounts and the forgot-password flow. */
  pages: {
    signIn: "/login",
  },

  /*
   * The Credentials provider cannot use database sessions — NextAuth only
   * supports `jwt` with it — so this is not a preference, it is the only
   * option. It also means no adapter and no new collections, which is what
   * keeps requirement 1 (keep the Mongoose models) satisfied.
   */
  session: {
    strategy: "jwt",
    maxAge: SESSION_SECONDS,
  },

  /*
   * Pinned explicitly rather than left to NextAuth's defaults, because these
   * attributes are the blueprint §8.2 security contract and the Phase 1
   * baseline compares them byte for byte on every session-issuing response.
   */
  useSecureCookies,
  cookies: {
    sessionToken: {
      name: SESSION_COOKIE_NAME,
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: useSecureCookies,
        maxAge: SESSION_SECONDS,
      },
    },
  },

  callbacks: {
    /**
     * Carries `userType` into the token so `isAdminType` keeps working without
     * a database read on every request — the same thing the jose provider does
     * with its custom claim.
     *
     * `user` is only present on the sign-in call; afterwards the token is read
     * back as-is. Phase 5 (plan §9.2) adds the freshness re-check here, which
     * is the point at which this callback stops being database-free — see the
     * note in §16.6 of the plan.
     */
    jwt({ token, user }) {
      if (user) {
        token.sub = String((user as { id?: unknown }).id ?? token.sub);
        token.userType = (user as { userType?: string }).userType;
      }
      return token;
    },

    /**
     * Projects the token onto the session object the facade reads.
     *
     * `_id` is named to match the rest of the app: 33 files and every route
     * handler expect `Session._id`, and the Mongo ObjectId string is what URLs
     * and client-side comparisons already use (blueprint D5).
     */
    session({ session, token }) {
      if (token.sub) {
        session.user = {
          ...session.user,
          _id: token.sub,
          userType: token.userType as string | undefined,
          // set only by the admin "Switch user" menu (src/app/api/users/accounts)
          actorId: token.actorId as string | undefined,
        };
      }
      return session;
    },
  },

  // providers are added per instance: the full one in src/auth.ts, none here
  providers: [],
} satisfies NextAuthConfig;
