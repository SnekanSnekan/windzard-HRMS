import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import * as schema from "./schema";

/*
 * One cached Drizzle client per process, the Postgres twin of
 * src/config/dbConfig.ts.
 *
 *  - cached on globalThis so `next dev` module reloads do not open a new pool
 *    on every edit;
 *  - a SMALL pool: each warm serverless instance opens its own, and N × a big
 *    pool exhausts the database's connection limit;
 *  - `prepare: false` because DATABASE_URL is meant to be a transaction-mode
 *    pooler (Supabase port 6543 / PgBouncer), which cannot keep named
 *    prepared statements across transactions;
 *  - created lazily: importing this file never connects, so the Mongo-only
 *    mode and the offline tests never need a database.
 */
export type Db = PostgresJsDatabase<typeof schema>;

declare global {
  // eslint-disable-next-line no-var -- a `var` is what puts the slot on globalThis
  var __wzPg: Db | undefined;
}

export function pg(): Db {
  if (globalThis.__wzPg) return globalThis.__wzPg;

  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");

  const client = postgres(url, {
    max: 5,
    prepare: false,
    idle_timeout: 20,
    connect_timeout: 10,
  });
  globalThis.__wzPg = drizzle(client, { schema });
  return globalThis.__wzPg;
}
