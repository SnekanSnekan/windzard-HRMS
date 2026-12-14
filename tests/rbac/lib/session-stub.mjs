/* Stand-in for @/server/auth/session in the RBAC service tests.

   The real module builds a NextAuth instance at module scope. The service needs
   only HttpError (with the RBAC `code` and `details`) and forgetAccountFreshness;
   src/server/rbac/guards.ts imports HttpError too. The class mirrors the real one. */
export class HttpError extends Error {
  constructor(message, status, code, details) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const forgotten = [];
export const forgetAccountFreshness = (id) => forgotten.push(id);
