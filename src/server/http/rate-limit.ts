import mongoose from "mongoose";

import { connectDB } from "@/config/dbConfig";

/*
 * Fixed-window rate limiter (blueprint §8: "Simple per-IP and per-account
 * limiter on /api/users/login").
 *
 * Only FAILED attempts are counted, and a success clears the window. Counting
 * every attempt would lock out a whole office behind one NAT address, while a
 * credential-stuffing run is nothing but failures and is throttled just as fast.
 *
 * SHARED STATE, NOT PER PROCESS
 * -----------------------------
 * This used to be an in-memory Map. That is sound behind a single pm2 process,
 * but on Vercel every serverless instance gets its own memory, so the effective
 * ceiling silently became `max × instances` — the limiter would have looked
 * like it worked while giving an attacker as many windows as there were warm
 * lambdas.
 *
 * The counters therefore live in MongoDB, which this app already depends on, so
 * the fix needs no new service and no new credentials. A TTL index lets the
 * server expire old windows instead of this module sweeping them.
 *
 * Each `fail()` is ONE atomic pipeline update: the window is extended-or-started
 * and the counter incremented in a single operation, so concurrent attempts
 * across instances cannot lose a count between a read and a write.
 */

const COLLECTION = "ratelimits";

type Window = { _id: string; count: number; resetAt: Date };

export type RateLimitResult = { allowed: boolean; retryAfter: number };

/** Created once per process; Mongo ignores a repeat of an identical index. */
let indexReady: Promise<void> | null = null;

async function collection() {
  await connectDB();
  const db = mongoose.connection.db;
  if (!db) throw new Error("rate limiter: no database connection");

  const col = db.collection<Window>(COLLECTION);
  indexReady ??= col
    // expireAfterSeconds 0 = remove the document once resetAt is in the past
    .createIndex({ resetAt: 1 }, { expireAfterSeconds: 0 })
    .then(() => undefined)
    .catch((error: unknown) => {
      // an index failure must not break logging in; the window still works,
      // it is only the cleanup that is missing
      console.error("rate limiter: TTL index not created:", error instanceof Error ? error.message : error);
      indexReady = null;
    });

  return col;
}

const secondsUntil = (when: Date, now: number) => Math.max(1, Math.ceil((when.getTime() - now) / 1000));

/**
 * Is `key` still under `max` failures for its current window?
 *
 * Read-only: it never counts an attempt, so calling it twice is free and the
 * login route can re-ask for the remaining window when building a 429.
 */
export async function check(key: string, max: number): Promise<RateLimitResult> {
  const now = Date.now();
  try {
    const col = await collection();
    const current = await col.findOne({ _id: key });
    if (!current || current.resetAt.getTime() <= now || current.count < max) {
      return { allowed: true, retryAfter: 0 };
    }
    return { allowed: false, retryAfter: secondsUntil(current.resetAt, now) };
  } catch (error) {
    /*
     * Fail CLOSED. If the counter cannot be read we do not know how many
     * attempts have been made, and treating that as "allowed" is exactly the
     * silent weakening this rewrite exists to remove. Nothing in this app works
     * without MongoDB — the credential check itself needs it — so a database
     * outage is already a failed login, not a bypass.
     */
    console.error("rate limiter: check failed, refusing:", error instanceof Error ? error.message : error);
    return { allowed: false, retryAfter: 60 };
  }
}

/** Records one failure against `key`, starting a window if there is none. */
export async function fail(key: string, windowMs: number): Promise<void> {
  const now = new Date();
  const fresh = new Date(now.getTime() + windowMs);
  try {
    const col = await collection();
    /*
     * One atomic pipeline update, so two concurrent failures cannot both read
     * "no window" and each write count:1.
     *   window still open → keep resetAt, count + 1
     *   expired / absent  → start a new window at count 1
     */
    await col.updateOne(
      { _id: key },
      [
        {
          $set: {
            resetAt: { $cond: [{ $gt: ["$resetAt", now] }, "$resetAt", fresh] },
            count: { $cond: [{ $gt: ["$resetAt", now] }, { $add: [{ $ifNull: ["$count", 0] }, 1] }, 1] },
          },
        },
      ],
      { upsert: true }
    );
  } catch (error) {
    // a lost count is a real weakening, so it is logged loudly rather than swallowed
    console.error("rate limiter: failure not recorded:", error instanceof Error ? error.message : error);
  }
}

/** Clears the window for `key` — called after a successful sign-in. */
export async function reset(key: string): Promise<void> {
  try {
    const col = await collection();
    await col.deleteOne({ _id: key });
  } catch (error) {
    console.error("rate limiter: reset failed:", error instanceof Error ? error.message : error);
  }
}

/**
 * The caller's address, as the platform reports it.
 *
 * On Vercel `x-forwarded-for` is set by the edge network, and its first entry is
 * the client. Behind nginx it is whatever that proxy forwards. "unknown" groups
 * every address-less caller into one bucket, which throttles them together
 * rather than exempting them.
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
