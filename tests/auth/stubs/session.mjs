/* Minimal stand-in for @/server/auth/session.

   src/server/storage/authorize.ts needs exactly one thing from the session
   module — `isAdminType` — and importing the real one would pull NextAuth and
   its config into a unit test about the file-access matrix. The definition is
   copied verbatim; if it ever diverges, the 63-case HTTP baseline and the
   verify-identity revocation checks cover the real wiring. */
export const isAdminType = (userType) => userType === "employer";
