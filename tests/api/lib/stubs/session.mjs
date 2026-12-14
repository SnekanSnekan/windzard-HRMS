/* Stand-in for @/server/auth/session.

   The real module builds a NextAuth instance at module scope and reads a
   cookie, neither of which exists here. What the handlers actually need from it
   is the guards, the RBAC checks and the HttpError class, and `instanceof
   HttpError` has to match: every module under test imports the class through
   this same specifier, so they all share this one definition.

   The session the guards return is whatever the test last set through
   `globalThis.__TEST_SESSION__` (see tests/api/lib/sessions.mjs), so a case
   reads as "anonymous", "employee", "admin" or a custom role at the call site.
   The permission check itself is the REAL one (src/lib/rbac/can.ts), so these
   tests exercise the exact rule production applies. Messages are copied from
   src/server/http/messages.ts verbatim. */

import { can as canAccess, canAny as canAnyAccess, splitPerm } from "../../../../src/lib/rbac/can.ts";
import { ACTION_LABELS, getModule } from "../../../../src/lib/rbac/catalogue.ts";

export class HttpError extends Error {
  constructor(message, status, code, details) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

/** LEGACY; no longer decides authorization anywhere on the server. */
export const isAdminType = (userType) => userType === "employer";

export const readSession = async () => globalThis.__TEST_SESSION__ ?? null;

export async function requireUser() {
  const session = await readSession();
  if (!session) throw new HttpError("Please log in to continue", 401);
  return session;
}

export const can = (session, module, action) => canAccess(session?.access, module, action);
export const canAny = (session, perms) => canAnyAccess(session?.access, perms);
export const isSuperAdmin = (session) => Boolean(session?.access?.superAdmin);

export function forbidden(module, action) {
  const label = ACTION_LABELS[action]?.toLowerCase() ?? action;
  const name = getModule(module)?.name ?? module;
  return new HttpError(`You don't have permission to ${label} ${name}.`, 403, "FORBIDDEN", { module, action });
}

export async function requirePermission(_request, module, action) {
  const session = await requireUser();
  if (!can(session, module, action)) throw forbidden(module, action);
  return session;
}

export async function requireAnyPermission(_request, perms) {
  const session = await requireUser();
  if (!canAny(session, perms)) throw forbidden(...splitPerm(perms[0]));
  return session;
}

/** LEGACY guard: super admin only. */
export async function requireAdmin() {
  const session = await requireUser();
  if (!isSuperAdmin(session)) throw new HttpError("You do not have permission to do this", 403, "FORBIDDEN");
  return session;
}

/** Called by the user routes after a write; a no-op here. */
export const forgetAccountFreshness = () => {};
