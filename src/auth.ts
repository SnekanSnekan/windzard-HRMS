import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";

import { authConfig } from "./auth.config";
import { logAuthError } from "./server/auth/auth-logger";
import { authorizeCredentials } from "./server/auth/credentials";

/*
 * The full NextAuth instance — the only one with the Credentials provider, and
 * therefore the only one that can reach Mongoose and bcrypt.
 *
 * Used by:
 *   src/app/api/auth/[...nextauth]/route.ts   serves /api/auth/*
 *   src/app/api/users/login/route.ts          Phase 4, via signIn()
 *
 * NOT used by the session facade: reading a session needs no provider, so
 * src/server/auth/providers/nextauth.ts builds a config-only instance instead
 * and keeps the database out of proxy.ts (see src/auth.config.ts).
 *
 * AUTH_SECRET (in .env.local, never the tracked .env) encrypts the session JWT.
 * NextAuth reads it from the environment; it is deliberately not referenced
 * here, so the value cannot leak into a log line or a stack trace.
 */

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  /*
   * Only `error` is replaced; `warn` and `debug` keep Auth.js's own (setLogger
   * merges, and `debug` stays off while `debug` is unset). It is on this
   * instance rather than in auth.config.ts because this is the only one with
   * an `authorize` to refuse anything — the read-only session instance keeps
   * the default logger, so a genuinely broken session cookie is still loud.
   */
  logger: { error: logAuthError },
  providers: [
    Credentials({
      /*
       * Named `credentials` (the default id). /api/users/login will call
       * signIn("credentials", …) in Phase 4.
       *
       * The field declarations are what NextAuth's own sign-in page would
       * render. This app uses its own /login form, so they exist only to
       * describe the shape to NextAuth.
       */
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      authorize: (credentials, request) => authorizeCredentials(credentials, request),
    }),
  ],
});
