import { SignJWT, jwtVerify } from "jose";

import { messages } from "@/server/http/messages";

/*
 * The session token (blueprint §4b: `jose` replaces `jsonwebtoken`).
 *
 * jose signs and verifies through Web Crypto, so the same code runs in the Node
 * and Edge runtimes — `jsonwebtoken` cannot run in Edge at all. The algorithm
 * stays HS256 and the secret is unchanged, so tokens issued by the old code
 * keep working until they expire.
 *
 * Every failure (no cookie, bad signature, expired, wrong algorithm, no secret)
 * reads as "no session". There is no half-valid result.
 */

export const TOKEN_COOKIE = "token";
export const SESSION_SECONDS = 60 * 60 * 24; // §8: maxAge=86400, matching the JWT

export type Session = {
  _id: string;
  userType?: string;
};

/** Admin is `userType === "employer"`, exactly as the UI decides it (§8). */
export const isAdminType = (userType?: string) => userType === "employer";

/** Cookie attributes shared by login (set) and logout (clear) — §8. */
export const cookieOptions = {
  path: "/",
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
} as const;

const secret = () => {
  const value = process.env.jwt_secret;
  return value ? new TextEncoder().encode(value) : null;
};

/** Minimal shape of what we read off a request, so both routes and proxy.ts fit. */
type WithCookies = { cookies: { get(name: string): { value: string } | undefined } };

export async function signSession(user: { _id: unknown; userType?: string }) {
  const key = secret();
  if (!key) throw new Error("jwt_secret is not set");
  return new SignJWT({ userType: user.userType })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(user._id))
    .setIssuedAt()
    .setExpirationTime(`${SESSION_SECONDS}s`)
    .sign(key);
}

export async function readSession(request: WithCookies): Promise<Session | null> {
  const token = request.cookies.get(TOKEN_COOKIE)?.value;
  const key = secret();
  if (!token || !key) return null;
  try {
    const { payload } = await jwtVerify(token, key, { algorithms: ["HS256"] });
    // `sub` is what this code signs; `_id` is what the pre-jose tokens carry
    const id = payload.sub ?? (payload as { _id?: unknown })._id;
    if (!id) return null;
    return { _id: String(id), userType: payload.userType as string | undefined };
  } catch {
    return null;
  }
}

export class HttpError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

/** §8: every route except login, logout and register starts with this. */
export async function requireUser(request: WithCookies): Promise<Session> {
  const session = await readSession(request);
  if (!session) throw new HttpError(messages.errors.unauthenticated, 401);
  return session;
}

/** §8: admin-only operations, mirroring what the UI already hides from employees. */
export async function requireAdmin(request: WithCookies): Promise<Session> {
  const session = await requireUser(request);
  if (!isAdminType(session.userType)) throw new HttpError(messages.errors.forbidden, 403);
  return session;
}
