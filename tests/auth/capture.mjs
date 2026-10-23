/**
 * Records the authentication/authorization baseline.
 *
 *   node tests/auth/capture.mjs --base-url http://127.0.0.1:3100 --tiers anon
 *   node tests/auth/capture.mjs --base-url http://127.0.0.1:3100 --tiers anon,read,write
 *
 * Run this against the CURRENT jose build first. The snapshots it writes are
 * the contract the NextAuth cut-over is graded against (compare.mjs).
 *
 * Safety: tiers `write`, `limit` and `lifecycle` refuse to run unless the
 * server's database is local (lib/preflight.mjs). Cases expected to be REFUSED
 * (401/403) are always safe — the request never reaches a handler — so they run
 * in any tier without writing anything.
 */

import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

import { Client, anonymous } from "./lib/http.mjs";
import { snapshot, stableStringify } from "./lib/normalise.mjs";
import { assertSafeForTiers, isRefusalCase, mongoHost, readEnvFile } from "./lib/preflight.mjs";
import { authCases, authzMatrix, FIXTURE_ACCOUNTS } from "./cases.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(HERE, "..", "..");

function arg(name, fallback) {
  const index = process.argv.indexOf(`--${name}`);
  return index > -1 ? process.argv[index + 1] : fallback;
}

const baseUrl = arg("base-url", "http://127.0.0.1:3100");
const tiers = arg("tiers", "anon").split(",").map((t) => t.trim()).filter(Boolean);
const outDir = resolve(HERE, arg("out", "snapshots"));

/* ------------------------------------------------------------------ */

console.log(`Baseline capture`);
console.log(`  target     ${baseUrl}`);
console.log(`  tiers      ${tiers.join(", ")}`);

/*
 * The database the SERVER is using — which is not necessarily what .env.local
 * says, because the server is normally started with mongo_url overridden on the
 * command line. The runner cannot discover it over HTTP, so it must be told.
 * Falling back to .env.local fails SAFE: that value is the shared Atlas
 * cluster, so a mutating tier is refused unless the local override is stated.
 */
const serverDb = arg("server-db", process.env.BASELINE_SERVER_MONGO_URL);
const safety = assertSafeForTiers({ tiers, ...(serverDb ? { mongoUrl: serverDb } : {}) });
console.log(`  database   ${safety.host ?? "<unknown>"} (${safety.reason}, from ${serverDb ? "--server-db" : ".env.local — pass --server-db if the server overrides it"})`);

// Fail fast with a clear message rather than 60 confusing connection errors.
try {
  const probe = await fetch(`${baseUrl}/api/users/currentuser`, { redirect: "manual" });
  console.log(`  server     up (probe → ${probe.status})`);
} catch (error) {
  console.error(`\nCannot reach ${baseUrl} — is the dev server running?\n  ${error.message}`);
  process.exit(2);
}

const records = [];
const skipped = [];

/*
 * Sessions are established BEFORE any negative case runs.
 *
 * The login limiter (src/server/http/rate-limit.ts) counts failures per account
 * and per IP in a 15-minute in-memory window. Running wrong-password cases
 * first burns those buckets, and every later login then answers 429 — which
 * silently turns the whole authorization matrix into "no session" instead of a
 * visible failure. Order matters, and it is the reason this is a loop over a
 * fixed list rather than per-case logins.
 *
 * The limiter lives in the server process, so a capture should start from a
 * freshly restarted server (or wait out the 15-minute window).
 */
const sessions = new Map(); // role → Client | null (null = attempted and failed)

async function sessionFor(role) {
  if (role === "anon") return anonymous(baseUrl, "203.0.113.20");
  // `has`, not a truthy check: a cached null must NOT trigger a retry, or one
  // failed login is re-attempted once per matrix row and trips the limiter
  if (sessions.has(role)) return sessions.get(role);

  const account = FIXTURE_ACCOUNTS[role];
  if (!account) {
    sessions.set(role, null);
    return null;
  }
  const client = new Client(baseUrl, { ip: "203.0.113.30" });
  const login = await client.login(account.email, account.password);
  const ok = login.status === 200;
  sessions.set(role, ok ? client : null);
  if (!ok) console.warn(`\n  ! could not sign in as ${role} (${account.email}) → ${login.status} ${JSON.stringify(login.json?.message ?? "")}`);
  return sessions.get(role);
}

for (const role of ["admin", "employee"]) {
  if (tiers.includes("read") || tiers.includes("write")) await sessionFor(role);
}

/** Each negative case gets its own IP bucket, so they cannot starve each other. */
let probeIp = 0;
const nextProbeIp = () => `198.51.100.${(probeIp++ % 250) + 1}`;

function record(group, id, title, response, meta = {}) {
  records.push({ group, id, title, ...meta, observed: snapshot(response) });
}

/* ------------------------------------------------------------------ *
 * Authentication cases
 * ------------------------------------------------------------------ */

for (const testCase of authCases) {
  const wantsTier = testCase.tier;
  const refusalOnly = typeof testCase.expect?.status === "number" && isRefusalCase(testCase.expect.status);

  if (!tiers.includes(wantsTier) && !(refusalOnly && tiers.includes("anon"))) {
    skipped.push({ id: testCase.id, title: testCase.title, tier: wantsTier, reason: `tier "${wantsTier}" not selected` });
    continue;
  }
  if (!testCase.request) {
    skipped.push({ id: testCase.id, title: testCase.title, tier: wantsTier, reason: "declarative only — needs a fixture harness (Phase 5)" });
    continue;
  }
  if (testCase.repeat) {
    skipped.push({ id: testCase.id, title: testCase.title, tier: wantsTier, reason: "rate-limit tier: run via capture-ratelimit.mjs in an isolated server process" });
    continue;
  }
  if (typeof testCase.cookie?.token === "string" && testCase.cookie.token.startsWith("<")) {
    skipped.push({ id: testCase.id, title: testCase.title, tier: wantsTier, reason: "needs a minted fixture token (tests/auth/fixtures)" });
    continue;
  }

  // A case needing a session reuses the pooled one established above, so this
  // loop never performs an extra login that could consume a limiter bucket.
  let client;
  if (testCase.role === "admin" || testCase.role === "employee") {
    const pooled = await sessionFor(testCase.role);
    if (!pooled) {
      skipped.push({ id: testCase.id, title: testCase.title, tier: wantsTier, reason: `no ${testCase.role} session (seed the local database first)` });
      continue;
    }
    // a fresh client sharing the pooled cookie jar, so a case that clears the
    // session (logout) cannot invalidate the pool for later cases
    client = new Client(baseUrl, { ip: "203.0.113.30" });
    client.setCookies([...pooled.jar.entries()]);
  } else {
    client = anonymous(baseUrl, nextProbeIp());
  }

  if (testCase.cookie) client.setCookies(Object.entries(testCase.cookie));

  const body = testCase.request.bodyFrom
    ? (() => {
        const account = FIXTURE_ACCOUNTS[testCase.request.bodyFrom];
        return account ? { email: account.email, password: account.password } : undefined;
      })()
    : testCase.request.body;

  if (testCase.request.bodyFrom && !body) {
    skipped.push({ id: testCase.id, title: testCase.title, tier: wantsTier, reason: `no fixture account "${testCase.request.bodyFrom}"` });
    continue;
  }

  const response = await client.request(testCase.request.method, testCase.request.path, { body });
  record("authentication", testCase.id, testCase.title, response, { role: testCase.role, tier: wantsTier });
  process.stdout.write(".");
}

/* ------------------------------------------------------------------ *
 * Authorization matrix
 * ------------------------------------------------------------------ */

for (const row of authzMatrix) {
  if (row.path.includes("{{")) {
    // An unresolved fixture id would be sent literally and produce a
    // meaningless 400. Recorded as pending rather than silently dropped.
    skipped.push({ id: `${row.method} ${row.path}`, title: "authorization row", tier: row.tier, reason: "needs a seeded fixture id" });
    continue;
  }

  for (const role of ["anon", "employee", "admin"]) {
    const expected = row[role];
    const refusal = isRefusalCase(expected);

    // run it when its tier is selected, OR when it is a pure refusal (no write)
    if (!tiers.includes(row.tier) && !refusal) continue;
    if (!refusal && row.tier === "write" && !tiers.includes("write")) continue;

    const client = await sessionFor(role);
    if (!client) {
      skipped.push({ id: `${row.method} ${row.path} [${role}]`, title: "authorization row", tier: row.tier, reason: `no ${role} session` });
      continue;
    }

    const needsBody = row.method === "POST" || row.method === "PUT";
    const response = await client.request(row.method, row.path, needsBody ? { body: {} } : {});
    record("authorization", `${row.method} ${row.path}`, row.extra ?? "", response, { role, tier: row.tier, expected });
    process.stdout.write(".");
  }
}

/* ------------------------------------------------------------------ */

mkdirSync(outDir, { recursive: true });

const meta = {
  capturedAt: new Date().toISOString(),
  baseUrl,
  tiers,
  databaseHost: safety.host ?? null,
  implementation: "jose (pre-NextAuth baseline)",
  nextVersion: JSON.parse(readFileSync(resolve(REPO, "node_modules/next/package.json"), "utf8")).version,
  caseCount: records.length,
  skippedCount: skipped.length,
};

writeFileSync(resolve(outDir, "baseline.json"), stableStringify({ meta, records }) + "\n");
writeFileSync(resolve(outDir, "skipped.json"), stableStringify(skipped) + "\n");

console.log(`\n\nrecorded ${records.length} responses → ${resolve(outDir, "baseline.json")}`);
console.log(`skipped  ${skipped.length} → ${resolve(outDir, "skipped.json")}`);

// A quick human-readable summary of what was observed, so Phase 1 can be read
// without opening the JSON.
const byStatus = records.reduce((acc, r) => {
  const key = `${r.group}:${r.observed.status}`;
  acc[key] = (acc[key] ?? 0) + 1;
  return acc;
}, {});
console.log(`\nobserved status distribution:`);
for (const [key, count] of Object.entries(byStatus).sort()) console.log(`  ${key.padEnd(26)} ${count}`);

// Surface mismatches against the declared expectations immediately — this is
// what makes the capture useful as a check, not just a recording.
const mismatches = records.filter((r) => typeof r.expected === "number" && r.observed.status !== r.expected);
if (mismatches.length) {
  console.log(`\n${mismatches.length} case(s) did NOT match the declared expectation:`);
  for (const m of mismatches) console.log(`  [${m.role}] ${m.id}  expected ${m.expected}, got ${m.observed.status}  ${m.observed.message ?? ""}`);
} else {
  console.log(`\nall cases with a declared expectation matched.`);
}
