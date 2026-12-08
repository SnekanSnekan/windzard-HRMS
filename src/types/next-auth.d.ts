import type { DefaultSession } from "next-auth";

/*
 * Module augmentation so the session facade stays type-safe.
 *
 * The app's own `Session` type (src/server/auth/provider.ts) is `{ _id,
 * userType }`, and 33 files depend on that shape. These declarations teach
 * TypeScript that NextAuth's session and token carry the same two values, so
 * src/server/auth/providers/nextauth.ts can map one onto the other without a
 * cast.
 *
 * `_id` rather than `id`: the rest of the app, the URLs and the client-side
 * comparisons all use the Mongo ObjectId string under that name (blueprint D5),
 * and renaming it would mean touching every consumer.
 */

declare module "next-auth" {
  interface Session {
    user: {
      /** Mongo ObjectId string — mirrors `token.sub`. */
      _id: string;
      /** "employer" means admin, exactly as isAdminType decides it. */
      userType?: string;
      /** The admin who opened this account through "Switch user". */
      actorId?: string;
    } & DefaultSession["user"];
  }

  /** What `authorize` returns and the `jwt` callback receives as `user`. */
  interface User {
    userType?: string;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    /** Carried so admin checks need no database read per request. */
    userType?: string;
    /** The admin who opened this account through "Switch user". */
    actorId?: string;
  }
}
