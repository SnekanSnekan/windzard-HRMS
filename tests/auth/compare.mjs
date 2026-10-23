/**
 * The Phase 4 gate: compares a fresh capture against the recorded baseline and
 * exits non-zero on any drift.
 *
 *   node tests/auth/capture.mjs --base-url http://127.0.0.1:3100 --tiers anon --out snapshots-nextauth
 *   node tests/auth/compare.mjs --baseline snapshots/baseline.json --candidate snapshots-nextauth/baseline.json
 *
 * Message strings are compared EXACTLY — whitespace included. That is the ICPR
 * rule from the blueprint, and the thing a NextAuth cut-over most easily breaks
 * (see §6.4 of NEXTAUTH-MIGRATION-PLAN.md: NextAuth collapses credential
 * failures into one generic error, which would merge the 401 and 403 wordings).
 *
 * Expected, intentional changes are declared in ALLOWED_DRIFT below. Anything
 * not declared there is a failure. A migration is allowed to change behaviour;
 * it is not allowed to change it silently.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function arg(name, fallback) {
  const index = process.argv.indexOf(`--${name}`);
  return index > -1 ? process.argv[index + 1] : fallback;
}

const baselinePath = resolve(process.cwd(), arg("baseline", "tests/auth/snapshots/baseline.json"));
const candidatePath = resolve(process.cwd(), arg("candidate", "tests/auth/snapshots-candidate/baseline.json"));

/**
 * Drift that is expected and approved, keyed by `group:id:role`.
 *
 * Phase 3 adds exactly one entry — NextAuth's own session endpoint stops being
 * blocked by the proxy. Phase 5 adds the session-freshness and role-default
 * entries. Each one needs a blueprint §11 ledger reference before it is added
 * here, so this list doubles as the record of what the migration changed.
 */
const ALLOWED_DRIFT = {
  /*
   * Phase 3 — the one intended change in this phase, and the reason case A22
   * exists at all (plan R4).
   *
   * Before: the proxy answered 401 "Please log in to continue", because nothing
   * was mounted at /api/auth and the path was not allowlisted.
   * After:  /api/auth/* is allowlisted in src/helpers/access.ts and the
   *         NextAuth handler is mounted, so GET /api/auth/session answers
   *         200 with a null body.
   *
   * Checked, because "a public endpoint now sets cookies" deserves it: the two
   * cookies are `authjs.csrf-token` and `authjs.callback-url`, both httpOnly,
   * SameSite=Lax, Path=/. NextAuth issues these on first contact. No session
   * token is issued and the body is null — an anonymous caller gains no
   * identity and no access. The protected routes were re-probed by hand at the
   * same time: /api/users, /api/tasks and /api/attendance all still answer 401.
   */
  "authentication:A22:anon": {
    reason: "Phase 3: /api/auth/* allowlisted and the NextAuth handler mounted; 200 + null body, CSRF cookies only, no session granted",
    ledger: "plan §6.7 + §17.2 — blueprint §11 entry still to be written",
  },
};

const read = (path) => {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    console.error(`cannot read ${path}: ${error.message}`);
    process.exit(2);
  }
};

const baseline = read(baselinePath);
const candidate = read(candidatePath);

const key = (r) => `${r.group}:${r.id}:${r.role ?? "-"}`;
const baseByKey = new Map(baseline.records.map((r) => [key(r), r]));
const candByKey = new Map(candidate.records.map((r) => [key(r), r]));

const failures = [];
const allowed = [];

/**
 * Picks the SESSION cookie out of a response's cookies.
 *
 * Not `cookies[0]`. The jose implementation set exactly one cookie, so index 0
 * was the session; NextAuth sets `authjs.callback-url` (and sometimes
 * `authjs.csrf-token`) alongside the session token, and ordering is its
 * business, not ours. Comparing by index made the migration look like it had
 * dropped `Max-Age=86400` when it had not — it was comparing the old session
 * cookie against the new callback-url cookie.
 *
 * Falls back to the first cookie so a response that sets something unexpected
 * is still compared rather than silently ignored.
 */
const SESSION_COOKIE_NAMES = new Set([
  "token", // jose (pre-migration baseline)
  "authjs.session-token",
  "__Secure-authjs.session-token",
]);

function sessionCookie(cookies = []) {
  return cookies.find((c) => SESSION_COOKIE_NAMES.has(c.name)) ?? cookies[0];
}

/**
 * What a cookie's lifetime MEANS, rather than which attribute encoded it.
 *
 * `Max-Age` and `Expires` are interchangeable, and implementations differ: the
 * jose code cleared a cookie with `Max-Age=0`, while NextAuth clears it with an
 * epoch `Expires` (Next's serializer drops `Max-Age` when it is 0). Comparing
 * the raw attribute reported a regression where the behaviour was identical.
 *
 * Derived here rather than at capture time so it also works on baselines
 * recorded before `expires` was captured at all.
 */
function lifetimeOf(cookie) {
  if (!cookie) return "none";
  const cleared = cookie.value === "<cleared>";
  if (cleared && (cookie.maxAge === "0" || cookie.expires === "<past>")) return "cleared";
  if (cleared) return "emptied-but-not-expired"; // lingers in the browser — not the same thing
  if (cookie.maxAge) return `persistent:${cookie.maxAge}s`;
  if (cookie.expires === "<future>") return "persistent:expires";
  return "session-scoped";
}

/** Compares the parts of a snapshot that form the contract. */
function diffObserved(before, after) {
  const diffs = [];

  if (before.status !== after.status) diffs.push(`status ${before.status} → ${after.status}`);

  // exact, including whitespace
  if (before.message !== after.message) {
    diffs.push(`message ${JSON.stringify(before.message)} → ${JSON.stringify(after.message)}`);
  }

  for (const header of new Set([...Object.keys(before.headers), ...Object.keys(after.headers)])) {
    if (before.headers[header] !== after.headers[header]) {
      diffs.push(`header ${header}: ${before.headers[header] ?? "<absent>"} → ${after.headers[header] ?? "<absent>"}`);
    }
  }

  // Cookie NAME is allowed to change (jose `token` → `authjs.session-token`),
  // because plan §6.2 chose a new name deliberately. The security ATTRIBUTES
  // are not allowed to change: those are pinned by blueprint §8.2.
  const beforeCookie = sessionCookie(before.cookies);
  const afterCookie = sessionCookie(after.cookies);
  if (Boolean(beforeCookie) !== Boolean(afterCookie)) {
    diffs.push(`cookie ${beforeCookie ? "issued" : "none"} → ${afterCookie ? "issued" : "none"}`);
  } else if (beforeCookie && afterCookie) {
    // the security attributes are pinned by blueprint §8.2 and compared strictly
    for (const attr of ["httpOnly", "secure", "sameSite", "path"]) {
      if (String(beforeCookie[attr]).toLowerCase() !== String(afterCookie[attr]).toLowerCase()) {
        diffs.push(`cookie.${attr} ${beforeCookie[attr]} → ${afterCookie[attr]}`);
      }
    }
    // lifetime is compared by meaning, not by which attribute carried it
    const beforeLife = lifetimeOf(beforeCookie);
    const afterLife = lifetimeOf(afterCookie);
    if (beforeLife !== afterLife) diffs.push(`cookie lifetime ${beforeLife} → ${afterLife}`);
    if (beforeCookie.name !== afterCookie.name) {
      diffs.push(`~cookie.name ${beforeCookie.name} → ${afterCookie.name} (expected per plan §6.2)`);
    }
  }

  const beforeKeys = Object.keys(before.body ?? {}).sort().join(",");
  const afterKeys = Object.keys(after.body ?? {}).sort().join(",");
  if (beforeKeys !== afterKeys) diffs.push(`body keys [${beforeKeys}] → [${afterKeys}]`);

  return diffs;
}

for (const [k, before] of baseByKey) {
  const after = candByKey.get(k);
  if (!after) {
    failures.push({ key: k, diffs: ["case missing from the candidate capture"] });
    continue;
  }
  const diffs = diffObserved(before.observed, after.observed);
  // a diff prefixed with ~ is informational (declared in the plan), not a failure
  const real = diffs.filter((d) => !d.startsWith("~"));
  if (real.length === 0) continue;

  if (ALLOWED_DRIFT[k]) allowed.push({ key: k, diffs: real, ...ALLOWED_DRIFT[k] });
  else failures.push({ key: k, diffs: real });
}

const added = [...candByKey.keys()].filter((k) => !baseByKey.has(k));

/* ------------------------------------------------------------------ */

console.log(`baseline   ${baseline.meta.caseCount} cases · ${baseline.meta.implementation} · next ${baseline.meta.nextVersion ?? "?"}`);
console.log(`candidate  ${candidate.meta.caseCount} cases · ${candidate.meta.implementation} · next ${candidate.meta.nextVersion ?? "?"}`);

if (added.length) {
  console.log(`\n${added.length} new case(s) in the candidate (not a failure):`);
  for (const k of added) console.log(`  + ${k}`);
}

if (allowed.length) {
  console.log(`\n${allowed.length} approved change(s):`);
  for (const a of allowed) {
    console.log(`  ~ ${a.key}  [${a.ledger ?? "no ledger ref"}] ${a.reason}`);
    for (const d of a.diffs) console.log(`      ${d}`);
  }
}

if (failures.length === 0) {
  console.log(`\nPASS — no undeclared drift across ${baseByKey.size} compared cases.`);
  process.exit(0);
}

console.log(`\nFAIL — ${failures.length} case(s) changed without being declared in ALLOWED_DRIFT:`);
for (const f of failures) {
  console.log(`\n  ${f.key}`);
  for (const d of f.diffs) console.log(`      ${d}`);
}
console.log(`\nEither fix the regression, or add the case to ALLOWED_DRIFT with a blueprint §11 ledger reference.`);
process.exit(1);
