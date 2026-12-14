/* Minimal stand-in for @/server/auth/session, for the alias hook.

   Modules unit-tested there (src/server/storage/authorize.ts,
   src/server/rbac/guards.ts, …) need the RBAC checks and HttpError from the
   session module, and importing the real one would pull NextAuth and its
   config into a unit test. It is the same stub the route hook uses: the checks
   delegate to the REAL pure helpers in src/lib/rbac/can.ts, and the guards
   return `globalThis.__TEST_SESSION__`. */
export * from "../../api/lib/stubs/session.mjs";
