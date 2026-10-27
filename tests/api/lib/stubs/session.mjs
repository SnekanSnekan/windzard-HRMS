/* Stand-in for @/server/auth/session.

   The real module builds a NextAuth instance at module scope and reads a
   cookie, neither of which exists here. What the handlers actually need from it
   is the guard trio and the HttpError class, and `instanceof HttpError` has to
   match: every module under test imports the class through this same specifier,
   so they all share this one definition.

   The session the guards return is whatever the test last set through
   `globalThis.__TEST_SESSION__`, so a case reads as "anonymous", "employee" or
   "admin" at the call site. Messages are copied from src/server/http/messages.ts
   verbatim; a test that asserts on them imports the real catalogue, not these. */

export class HttpError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}

export const isAdminType = (userType) => userType === "employer";

export const readSession = async () => globalThis.__TEST_SESSION__ ?? null;

export async function requireUser() {
  const session = await readSession();
  if (!session) throw new HttpError("Please log in to continue", 401);
  return session;
}

export async function requireAdmin() {
  const session = await requireUser();
  if (!isAdminType(session.userType)) throw new HttpError("You do not have permission to do this", 403);
  return session;
}

/** Called by the user routes after a write; a no-op here. */
export const forgetAccountFreshness = () => {};
