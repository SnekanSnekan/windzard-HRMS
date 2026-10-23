/**
 * Refuses to run a mutating tier against anything that is not a local,
 * disposable database.
 *
 * The project's real `mongo_url` in .env.local points at a shared MongoDB Atlas
 * cluster. Seeding or mutating that is out of the question, so every tier above
 * `anon`/`read` has to prove the target is local before the runner will touch it.
 *
 * Credentials are never printed — only the host, and only after masking.
 */

import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "0.0.0.0", "mongodb", "host.docker.internal"]);

/** Reads a key from .env.local, then .env, without loading them into process.env. */
export function readEnvFile(key, root = process.cwd()) {
  for (const file of [".env.local", ".env"]) {
    const path = resolve(root, file);
    if (!existsSync(path)) continue;
    const line = readFileSync(path, "utf8")
      .split(/\r?\n/)
      .find((l) => l.trimStart().startsWith(`${key}=`));
    if (!line) continue;
    return line.slice(line.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "");
  }
  return undefined;
}

/** `mongodb+srv://user:pw@host/db` → `host` (no credentials, no database). */
export function mongoHost(url) {
  if (!url) return null;
  const withoutScheme = url.replace(/^mongodb(\+srv)?:\/\//, "");
  const afterCreds = withoutScheme.includes("@") ? withoutScheme.slice(withoutScheme.indexOf("@") + 1) : withoutScheme;
  return afterCreds.split(/[/?]/)[0].split(",")[0].replace(/:\d+$/, "");
}

export function isLocalMongo(url) {
  const host = mongoHost(url);
  return host !== null && LOCAL_HOSTS.has(host);
}

/**
 * @param {object} options
 * @param {string[]} options.tiers tiers the runner was asked to execute
 * @param {string} [options.mongoUrl] defaults to the env the SERVER will use
 * @throws when a mutating tier would hit a non-local database
 */
export function assertSafeForTiers({ tiers, mongoUrl = process.env.mongo_url ?? readEnvFile("mongo_url") }) {
  const mutating = tiers.filter((t) => t === "write" || t === "limit" || t === "lifecycle");
  if (mutating.length === 0) {
    return { safe: true, reason: "read-only tiers only", host: mongoHost(mongoUrl) };
  }

  if (!isLocalMongo(mongoUrl)) {
    throw new Error(
      [
        `Refusing to run the ${mutating.join(", ")} tier against a non-local database.`,
        ``,
        `  target host : ${mongoHost(mongoUrl) ?? "<unset>"}`,
        `  allowed     : ${[...LOCAL_HOSTS].join(", ")}`,
        ``,
        `These tiers create, update and delete rows. Point the SERVER at a local`,
        `disposable database and restart it, for example:`,
        ``,
        `  mongo_url=mongodb://127.0.0.1:27017/windzard_auth_baseline \\`,
        `  jwt_secret=local-baseline-secret-not-a-real-one \\`,
        `  NEXT_PUBLIC_DASHBOARD_DEMO=false \\`,
        `  npx next dev -p 3100`,
        ``,
        `then seed it:  SEED_CONFIRM=yes mongo_url=mongodb://127.0.0.1:27017/windzard_auth_baseline npm run seed`,
      ].join("\n")
    );
  }

  return { safe: true, reason: "local database", host: mongoHost(mongoUrl) };
}

/**
 * A case is non-mutating when it is EXPECTED to be refused: a 401 comes from the
 * proxy and a 403 from the guard, both before any handler — so nothing is read
 * or written. This is what lets the whole "refused" half of the matrix be
 * recorded against any database, with no fixtures and no cleanup.
 */
export function isRefusalCase(expectedStatus) {
  return expectedStatus === 401 || expectedStatus === 403;
}
