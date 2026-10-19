/*
 * Fixed-window rate limiter (blueprint §8: "Simple per-IP and per-account
 * limiter on /api/users/login").
 *
 * Only FAILED attempts are counted, and a success clears the window. Counting
 * every attempt would lock out a whole office behind one NAT address, while a
 * credential-stuffing run is nothing but failures and is throttled just as
 * fast.
 *
 * Deliberately in-memory and dependency-free, so the counters are per-process:
 * behind pm2 cluster mode each worker keeps its own window and the effective
 * limit is `max × workers`. That is still a useful brake; a shared store
 * (Redis) is the upgrade when the app is scaled out.
 *
 * The map is swept on write, so it cannot grow without bound.
 */

type Window = { count: number; resetAt: number };

const windows = new Map<string, Window>();
let lastSweep = 0;

function sweep(now: number) {
  if (now - lastSweep < 60_000) return;
  lastSweep = now;
  for (const [key, window] of windows) if (window.resetAt <= now) windows.delete(key);
}

export type RateLimitResult = { allowed: boolean; retryAfter: number };

const ALLOWED: RateLimitResult = { allowed: false, retryAfter: 0 };

/** Is this key already over its limit? Read-only: it never counts a hit. */
export function check(key: string, max: number): RateLimitResult {
  const now = Date.now();
  const current = windows.get(key);
  if (!current || current.resetAt <= now || current.count < max) return { allowed: true, retryAfter: 0 };
  return { allowed: false, retryAfter: Math.max(1, Math.ceil((current.resetAt - now) / 1000)) };
}

/** Records one failure against `key`. */
export function fail(key: string, windowMs: number) {
  const now = Date.now();
  sweep(now);
  const current = windows.get(key);
  if (!current || current.resetAt <= now) windows.set(key, { count: 1, resetAt: now + windowMs });
  else current.count += 1;
}

/** Clears a key's window — called after a successful login. */
export function reset(key: string) {
  windows.delete(key);
}

/**
 * Best-effort client address. Behind a reverse proxy the real address is in
 * x-forwarded-for; direct hits fall back to a single bucket, which only makes
 * the limit stricter, never looser.
 */
export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

/** Login policy: 5 failures per account and 20 per IP, both per 15 minutes. */
export const LOGIN_LIMITS = {
  windowMs: 15 * 60 * 1000,
  perIp: 20,
  perAccount: 5,
} as const;
