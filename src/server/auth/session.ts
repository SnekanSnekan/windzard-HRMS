import NextAuth from "next-auth";
import { headers } from "next/headers";

import { authConfig } from "@/auth.config";
import { isAccountLive } from "@/server/auth/account-state";
import { messages } from "@/server/http/messages";
import { can as canAccess, canAny as canAnyAccess, splitPerm, type Perm } from "@/lib/rbac/can";
import { getModule, ACTION_LABELS, type Action } from "@/lib/rbac/catalogue";
import { resolveAccess, type Access } from "@/server/rbac/resolver";
import { bearerFrom, verifyMobileToken } from "@/server/auth/mobile-token";

/*
 * The session facade — the one module the rest of the app asks "who is calling?".
 *
 * 33 files import from here (all 64 route handlers reach it directly or through
 * src/server/crud/resource-route.ts), and nothing else in the codebase verifies
 * a session, reads the session cookie, or decides what "admin" means. That is
 * what kept the migration to NextAuth confined to this file.
 *
 * Identity now comes from NextAuth (`auth()`), from the session cookie
 * described in src/auth.config.ts. The previous `jose` implementation, the
 * legacy `token` cookie and the AUTH_PROVIDER switch are gone.
 *
 * This instance is built from `authConfig` ALONE, with no providers. Reading a
 * session verifies the JWT and runs the callbacks; it never needs the
 * Credentials provider's `authorize`. Importing src/auth.ts here would pull
 * bcryptjs and the whole sign-in machinery into every module that reads a
 * session — including proxy.ts, which runs on every request.
 */

const { auth } = NextAuth(authConfig);

/** Who is calling. The only identity shape the rest of the app knows about. */
export type Session = {
  _id: string;
  userType?: string;
  /** Set when an admin opened this account through "Switch user": that admin's id. */
  actorId?: string;
  /**
   * Effective RBAC permissions (src/server/rbac/resolver.ts). THE input to every
   * authorization decision; `userType` is legacy and no longer decides access.
   */
  access: Access;
};

/**
 * Anything we can be handed as "the request".
 *
 * `auth()` reads cookies from the async request context (`next/headers`), not
 * from a passed-in object. The argument is read only for the mobile app's
 * `Authorization: Bearer` header (falling back to `next/headers` when a caller
 * passes nothing).
 */
type RequestLike = unknown;

/**
 * LEGACY. `userType === "employer"` is kept in step with holding the Admin role
 * for old data and the UI, but authorization never reads it any more: use
 * can()/requirePermission() below.
 */
export const isAdminType = (userType?: string) => userType === "employer";

export class HttpError extends Error {
  status: number;
  /** RBAC error code (blueprint §7), e.g. FORBIDDEN, ESCALATION. */
  code?: string;
  details?: Record<string, unknown>;
  constructor(message: string, status: number, code?: string, details?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

/* ------------------------------------------------------------------ *
 * Account freshness
 * ------------------------------------------------------------------ */

/**
 * How long a verified account state is trusted before it is re-read.
 *
 * A NextAuth JWT session is stateless, exactly as the jose one was: deactivate
 * a user and their token stays cryptographically valid until it expires. Before
 * this check, only /api/users/currentuser and /api/users/change-password
 * re-read the database, so a deactivated or deleted user kept full API access
 * for up to 24 hours.
 *
 * Every session read now confirms the account against the database, cached for
 * this window. The cost is at most one indexed read per user per minute; the
 * exposure drops from ≤24h to ≤60s, on every route rather than two of them.
 */
const FRESHNESS_MS = 60_000;

/** Bound on the cache, so a burst of distinct ids cannot grow it without limit. */
const FRESHNESS_MAX_ENTRIES = 5_000;

type Freshness = { checkedAt: number; live: boolean; userType?: string };

const freshness = new Map<string, Freshness>();

function remember(id: string, entry: Freshness) {
  // cheapest useful eviction: drop the oldest insertion when the cap is hit.
  // Map preserves insertion order, so the first key is the oldest.
  if (freshness.size >= FRESHNESS_MAX_ENTRIES) {
    const oldest = freshness.keys().next().value;
    if (oldest !== undefined) freshness.delete(oldest);
  }
  freshness.set(id, entry);
}

/**
 * Is this account still allowed in, and what is its current role?
 *
 * `userType` is re-read rather than trusted from the token, so promoting or
 * demoting a user takes effect within FRESHNESS_MS instead of at their next
 * sign-in.
 *
 * The database and model are imported lazily. A static import would put
 * Mongoose into the import graph of every module that reads a session — most
 * importantly proxy.ts — which is the thing src/auth.config.ts exists to avoid.
 */
async function verifyAccountLive(id: string): Promise<Freshness> {
  const cached = freshness.get(id);
  const now = Date.now();
  if (cached && now - cached.checkedAt < FRESHNESS_MS) return cached;

  try {
    const [{ connectDB }, { default: User }] = await Promise.all([
      import("@/config/dbConfig"),
      import("@/models/User"),
    ]);
    await connectDB();

    const account = await User.findById(id).select("isActive userType").lean<{ isActive?: unknown; userType?: string } | null>();

    /*
     * A deleted account and a deactivated one are both "not allowed in".
     *
     * This was `Boolean(account?.isActive)`, which also refused an account
     * whose document simply has no `isActive` key — a legacy row written
     * before the field existed. `.lean()` applies no schema default, so such a
     * user signed in (the sign-in read is hydrated, so the default DID apply
     * there) and was then refused on every subsequent request.
     * isAccountLive() makes the two reads agree. An explicit false, in any of
     * the forms Mongoose casts to false, is still refused.
     */
    const entry: Freshness = {
      checkedAt: now,
      live: isAccountLive(account),
      userType: account?.userType,
    };
    remember(id, entry);
    return entry;
  } catch {
    /*
     * Fail CLOSED. If the account state cannot be confirmed, the session does
     * not count. The alternative — trusting the token when the database is
     * unreachable — would let a deactivated user back in during exactly the
     * incident where that matters least and costs most. Nothing in this app
     * works without the database anyway, so a blip is a mass 401, not a
     * silently degraded authorization model.
     *
     * Not cached: a transient failure must not pin the account to "not live"
     * for the rest of the window.
     */
    return { checkedAt: now, live: false };
  }
}

/** Drops a user's cached account state, so the next read hits the database. */
export function forgetAccountFreshness(id: string) {
  freshness.delete(id);
}

/* ------------------------------------------------------------------ *
 * The three things the app actually calls
 * ------------------------------------------------------------------ */

/**
 * Reads the session, or null. Never throws, never half-succeeds.
 *
 * Every failure — no cookie, bad signature, expired, wrong secret, deactivated
 * account, deleted account — reads as "no session". Callers depend on that:
 * a throw inside a route guard would surface as a 500 where the contract says
 * 401.
 */
export async function readSession(request?: RequestLike): Promise<Session | null> {
  let id: string | undefined;
  let actorId: string | undefined;
  try {
    /*
     * The mobile app (MOBILE-APP-PLAN.md B2) sends `Authorization: Bearer`.
     * When that header is present it is the ONLY credential considered: a bad
     * bearer is no session, it never falls back to a cookie. Everything after
     * this — account freshness, RBAC — is shared with the cookie path.
     */
    const bearer = bearerFrom(await authorizationHeader(request));
    if (bearer) {
      id = (await verifyMobileToken(bearer)) ?? undefined;
      if (!id) return null;
    } else {
      const session = await auth();
      id = session?.user?._id ? String(session.user._id) : undefined;
      actorId = session?.user?.actorId;
    }
  } catch {
    return null;
  }
  if (!id) return null;

  const account = await verifyAccountLive(id);
  if (!account.live) return null;

  let access: Access;
  try {
    access = await resolveAccess(id);
    // a switched session lives only as long as the user behind it may still switch
    if (actorId) {
      const actor = await verifyAccountLive(actorId);
      if (!actor.live || !canAccess(await resolveAccess(actorId), "AD-USR", "edit")) return null;
      return { _id: id, userType: account.userType, actorId, access };
    }
  } catch {
    // fail CLOSED, exactly like verifyAccountLive: unknown permissions are no session
    return null;
  }

  return { _id: id, userType: account.userType, access };
}

/** The Authorization header from the passed request, else from the request context. */
async function authorizationHeader(request?: RequestLike): Promise<string | null> {
  const fromRequest = (request as { headers?: { get?: (name: string) => string | null } } | undefined)?.headers;
  if (typeof fromRequest?.get === "function") return fromRequest.get("authorization");
  try {
    return (await headers()).get("authorization");
  } catch {
    return null; // outside a request (scripts, tests): no bearer
  }
}

/** §8: every route except login, logout and register starts with this. */
export async function requireUser(request?: RequestLike): Promise<Session> {
  const session = await readSession(request);
  if (!session) throw new HttpError(messages.errors.unauthenticated, 401);
  return session;
}

/* ------------------------------------------------------------------ *
 * RBAC guards (blueprint §9). The only permission checks in the server.
 * ------------------------------------------------------------------ */

/** Does this session hold (module, action)? */
export const can = (session: Session | null | undefined, module: string, action: Action | string) =>
  canAccess(session?.access, module, action);

/** Does this session hold at least one of `perms` ("LV-REQ:approve" …)? */
export const canAny = (session: Session | null | undefined, perms: readonly (Perm | string)[]) =>
  canAnyAccess(session?.access, perms);

/** Super admin: every action on every module. */
export const isSuperAdmin = (session: Session | null | undefined) => Boolean(session?.access?.superAdmin);

/** "You don't have permission to approve Leave requests (all)." */
export function forbidden(module: string, action: string): HttpError {
  const label = ACTION_LABELS[action as Action]?.toLowerCase() ?? action;
  const name = getModule(module)?.name ?? module;
  return new HttpError(`You don't have permission to ${label} ${name}.`, 403, "FORBIDDEN", { module, action });
}

/** Signed in AND holds (module, action), or throws 401 / 403. */
export async function requirePermission(request: RequestLike, module: string, action: Action | string): Promise<Session> {
  const session = await requireUser(request);
  if (!can(session, module, action)) throw forbidden(module, action);
  return session;
}

/** Signed in AND holds at least one of `perms`, or throws 401 / 403 (naming the first). */
export async function requireAnyPermission(request: RequestLike, perms: readonly (Perm | string)[]): Promise<Session> {
  const session = await requireUser(request);
  if (!canAny(session, perms)) throw forbidden(...splitPerm(perms[0]));
  return session;
}

/**
 * LEGACY guard: now means "super admin". Every route has moved to
 * requirePermission(); kept so a straggler fails closed instead of open.
 */
export async function requireAdmin(request?: RequestLike): Promise<Session> {
  const session = await requireUser(request);
  if (!isSuperAdmin(session)) throw new HttpError(messages.errors.forbidden, 403, "FORBIDDEN");
  return session;
}
