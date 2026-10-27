/**
 * Loads the QA storage configuration, and ONLY the QA storage configuration.
 *
 * The whole point of this module is what it refuses to read. `.env.local` holds
 * the project the application normally talks to — on this machine the only live
 * Supabase config there is, and possibly production's. If a storage harness
 * could fall back to it, a missing QA variable would silently point the test at
 * the wrong project, which is exactly the accident the preflight exists to
 * prevent.
 *
 * So:
 *   - QA values come from process.env, else from .env.storage-qa.local
 *   - `.env.local` and `.env` are NEVER consulted for a QA value
 *   - the one exception is `nonQaProjectRef()`, which reads the PUBLIC
 *     project reference out of `.env.local` for the sole purpose of proving the
 *     QA project is a different one. It reads no key and returns no secret.
 */

import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

export const QA_ENV_FILE = ".env.storage-qa.local";

/** Files that may hold PRODUCTION settings. Never read for a QA value. */
export const NON_QA_ENV_FILES = [".env.local", ".env"];

/** Parses `KEY=value` lines. Ignores comments and blanks; strips one quote pair. */
function parseEnv(text) {
  const out = new Map();
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq < 1) continue;
    const key = line.slice(0, eq).trim();
    const value = line.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    out.set(key, value);
  }
  return out;
}

/* Keyed by root, so a test pointing at a temporary directory is not answered
   from the repository's own cached file. */
const cache = new Map();

/** The QA file's contents, or an empty map when it does not exist. */
export function qaFile(root = process.cwd()) {
  if (cache.has(root)) return cache.get(root);
  const path = resolve(root, QA_ENV_FILE);
  const parsed = existsSync(path) ? parseEnv(readFileSync(path, "utf8")) : new Map();
  cache.set(root, parsed);
  return parsed;
}

/** For tests that change the file between cases. */
export function resetQaEnvCache() {
  cache.clear();
}

/** A QA value: process.env wins, then the QA file. A non-QA file is never used. */
export function qaEnv(key, root = process.cwd()) {
  if (process.env[key] !== undefined && process.env[key] !== "") return process.env[key];
  const value = qaFile(root).get(key);
  return value === "" ? undefined : value;
}

/** True when the QA file exists at all. */
export const qaFileExists = (root = process.cwd()) => existsSync(resolve(root, QA_ENV_FILE));

/**
 * Exports the QA file into `process.env`, and returns the names it set.
 *
 * A harness needs this because the application's own configuration layer reads
 * `process.env` directly (src/server/storage/config.ts), NOT this module. The
 * preflight validating the QA file therefore proves nothing on its own: unless
 * the same values are the ones `config.ts` goes on to read, the harness is
 * checking one configuration and using another. That divergence is what this
 * closes — so call it immediately after the preflight passes, and never before.
 *
 * Values already present in `process.env` win, so an explicit command-line
 * override stays authoritative and matches what the preflight just read.
 *
 * Only NAMES are returned. A value is never returned, logged or stringified,
 * because one of them is the service-role key.
 */
export function loadQaEnv(root = process.cwd()) {
  const applied = [];
  for (const [key, value] of qaFile(root)) {
    if (process.env[key] !== undefined && process.env[key] !== "") continue;
    if (value === "") continue;
    process.env[key] = value;
    applied.push(key);
  }
  return applied;
}

/**
 * Non-secret keys a non-QA file MAY be read for, and only in same-project mode
 * (see check 2b of storage-preflight.mjs).
 *
 * Every one of these is either shipped to browsers by design or a bucket name
 * that appears in plain text in `src/server/storage/config.ts`. The
 * service-role key is deliberately absent: this module returns no credential,
 * in any mode, so a caller that needs one has to read it itself and be seen
 * doing so.
 */
export const NON_QA_READABLE = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_STORAGE_BUCKET_DOCUMENTS",
  "SUPABASE_STORAGE_BUCKET_ATTACHMENTS",
  "SUPABASE_SIGNED_URL_TTL",
  "STORAGE_DRIVER",
];

/** A non-secret value from `.env.local` / `.env`. Throws for anything else. */
export function nonQaValue(key, root = process.cwd()) {
  if (!NON_QA_READABLE.includes(key)) {
    throw new Error(`nonQaValue: "${key}" is not readable from a non-QA file`);
  }
  for (const file of NON_QA_ENV_FILES) {
    const path = resolve(root, file);
    if (!existsSync(path)) continue;
    const value = parseEnv(readFileSync(path, "utf8")).get(key);
    if (value !== undefined && value !== "") return value;
  }
  return undefined;
}

/** Whether a non-QA file DEFINES a key. Presence only — the value is discarded. */
export function nonQaHasKey(key, root = process.cwd()) {
  for (const file of NON_QA_ENV_FILES) {
    const path = resolve(root, file);
    if (!existsSync(path)) continue;
    const value = parseEnv(readFileSync(path, "utf8")).get(key);
    if (value !== undefined && value !== "") return true;
  }
  return false;
}

/**
 * The PUBLIC project reference configured in `.env.local`, for the
 * differs-from-production check and nothing else.
 *
 * `NEXT_PUBLIC_SUPABASE_URL` is shipped to browsers by design, so it is not a
 * secret. No credential is read from that file, here or anywhere in this module.
 */
export function nonQaProjectRef(root = process.cwd()) {
  for (const file of NON_QA_ENV_FILES) {
    const path = resolve(root, file);
    if (!existsSync(path)) continue;
    const url = parseEnv(readFileSync(path, "utf8")).get("NEXT_PUBLIC_SUPABASE_URL");
    if (!url) continue;
    try {
      const host = new URL(url).hostname;
      return { ref: host.endsWith(".supabase.co") ? host.slice(0, -".supabase.co".length) : host, file };
    } catch {
      return { ref: null, file };
    }
  }
  return { ref: null, file: null };
}
