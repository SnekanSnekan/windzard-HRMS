import { handlers } from "@/auth";

/*
 * NextAuth's own endpoints: /api/auth/session, /csrf, /providers, /signin,
 * /signout and /callback/credentials.
 *
 * These are allowlisted in src/helpers/access.ts (GET and POST only) because
 * they are the sign-in path and cannot sit behind the session gate. The
 * credential check they reach is rate limited in src/server/auth/credentials.ts
 * at the same per-IP and per-account policy as /api/users/login.
 *
 * This is now the only way a session is issued. /api/users/login keeps its own
 * URL and response contract but signs in through the same Credentials provider
 * (src/auth.ts), so both paths share one credential check.
 */
export const { GET, POST } = handlers;
