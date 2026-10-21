import mongoose, { type Mongoose } from "mongoose";

/*
 * One cached connection per process.
 *
 * Every route module calls connectDB() at import time, and `next dev` reloads
 * those modules on each edit. Without a cache that opened a fresh connection on
 * every reload until the pool ran out.
 *
 * Two things the call sites depend on, so they are kept:
 *  - command buffering stays ON (the default): routes call connectDB() without
 *    awaiting it, so queries must queue until the connection is up;
 *  - the returned promise never rejects, because those unawaited calls would
 *    otherwise become unhandled rejections. A failed connect is logged and
 *    cleared, so the next request retries, and the queries themselves fail with
 *    Mongoose's own error, which each route already turns into a 500.
 *
 * The cache lives on globalThis so it survives module reloads in dev.
 */
type ConnectionCache = { conn: Mongoose | null; promise: Promise<Mongoose | null> | null };

declare global {
  // eslint-disable-next-line no-var -- a `var` is what puts the slot on globalThis
  var __wzMongoose: ConnectionCache | undefined;
}

const cache: ConnectionCache = (globalThis.__wzMongoose ??= { conn: null, promise: null });

export function connectDB(): Promise<Mongoose | null> {
  if (cache.conn) return Promise.resolve(cache.conn);

  if (!cache.promise) {
    const url = process.env.mongo_url;
    if (!url) {
      console.error("MongoDB: mongo_url is not set");
      return Promise.resolve(null);
    }
    cache.promise = mongoose
      .connect(url)
      .then((connection) => {
        cache.conn = connection;
        return connection;
      })
      .catch((error: unknown) => {
        cache.promise = null; // let the next request try again
        console.error("MongoDB connection failed:", error instanceof Error ? error.message : error);
        return null;
      });
  }

  return cache.promise;
}
