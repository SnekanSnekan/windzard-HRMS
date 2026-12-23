import { defineConfig } from "drizzle-kit";

/*
 * drizzle-kit (migrations only — the app uses src/server/db/postgres.ts).
 *
 * Migrations run over a DIRECT connection when one is given: a
 * transaction-mode pooler (DATABASE_URL) cannot run DDL reliably.
 * The npm scripts load .env / .env.local before this file is read.
 */
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/server/db/schema/index.ts",
  out: "./drizzle",
  dbCredentials: { url: process.env.DIRECT_DATABASE_URL || process.env.DATABASE_URL || "" },
  strict: true,
  verbose: true,
});
