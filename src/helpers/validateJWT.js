/*
 * Compatibility shim. The session now lives in src/server/auth/session.ts
 * (blueprint §4b: `jose` replaces `jsonwebtoken`, §5: server layer).
 *
 * About 25 not-yet-ported routes still do `import { validateJWT } from
 * "…/helpers/validateJWT"` and call it without awaiting, so `validateJWT` here
 * resolves instead of rejecting: an unawaited rejection would take the process
 * down, and those routes are already gated by proxy.ts before they run. Ported
 * routes import requireUser / requireAdmin from the server layer instead.
 */
export {
  TOKEN_COOKIE,
  SESSION_SECONDS,
  cookieOptions,
  isAdminType,
  readSession,
  requireAdmin,
  requireUser,
  signSession,
  HttpError,
} from "@/server/auth/session";

import { readSession } from "@/server/auth/session";

/** @deprecated use requireUser(); kept for the routes that call it unawaited. */
export async function validateJWT(request) {
  const session = await readSession(request);
  return session?._id ?? null;
}

export default validateJWT;
