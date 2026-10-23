# Auth regression harness — Phase 1

Records what the API answers for authentication and authorization **today** (the
`jose` implementation), so the NextAuth cut-over can be graded against it
instead of hoped about. See `NEXTAUTH-MIGRATION-PLAN.md` §10 for the case list
this implements and §11 for the phase it belongs to.

## Why it has no dependencies

Node 24 ships `fetch` and `node:test`, so the harness adds nothing to
`package.json`. That is deliberate:

- `package.json` and `package-lock.json` currently carry the **in-flight
  Supabase Hybrid Storage work**. Running `npm i -D vitest` would rewrite the
  lockfile and risk that change set.
- The baseline has to be recordable against the app **as it is now**, before any
  auth dependency moves.

If the team later wants vitest + Playwright (blueprint §4b), these files port
over unchanged — `cases.mjs` is plain data and `lib/` is plain functions.

## Files

| File | Role |
|---|---|
| `cases.mjs` | **The contract.** Every case, with the source file each expectation came from. Edit this, not the runner |
| `capture.mjs` | Runs cases against a server, writes `snapshots/baseline.json` |
| `compare.mjs` | The regression gate: diffs a new capture against the baseline, exits non-zero on undeclared drift |
| `verify-identity.mjs` | The 18 cases the baseline cannot express: role defaults, privilege escalation, file-route identity, and revocation (deactivate / delete / promote / demote mid-session). Mutates data — local database only |
| `file-acl.test.mjs` | The 9-module × 4-role document-access matrix as a unit test (`node --import ./tests/auth/lib/alias-hook.mjs --test`) |
| `lib/http.mjs` | Cookie-jar client; `redirect: "manual"` because a 307 to `/login` *is* the behaviour under test |
| `lib/normalise.mjs` | Turns a response into a committable snapshot |
| `lib/preflight.mjs` | Refuses to run mutating tiers against a non-local database |
| `lib/alias-hook.mjs` | Resolves `@/…` and extensionless TS imports so plain Node can import modules out of `src/` |
| `stubs/` | Narrow stand-ins used only by `file-acl.test.mjs` |
| `snapshots/` | The recorded baseline — committed |

### Why the file ACL is a unit test and not an HTTP test

`/api/files/sign` answers a **forbidden** key and an **unsignable** one identically — both `null` — so
the endpoint cannot be used to probe for files. A signed URL for an object that is not in the bucket is
also `null`. An HTTP probe can therefore prove "no URL was handed out", but it cannot distinguish
"denied" from "permitted but absent". An early version of `verify-identity.mjs` assumed it could and
reported two false failures. The matrix is asserted directly instead; HTTP covers the part only HTTP
can show — that the identity and role reach the file routes (`V8`–`V11`).

## Tiers

| Tier | Needs | Safe against |
|---|---|---|
| `anon` | nothing | any database (read-only) |
| `read` | admin + employee sessions | any database (read-only) |
| `write` | fixtures; creates/updates/deletes rows | **local disposable database only** |
| `limit` | trips the login rate limiter | local only; run in a dedicated server process |
| `lifecycle` | a user's `isActive`/`userType` changed mid-session | local only; Phase 5 |

A case **expected to be refused (401/403) is always safe**, whatever its tier:
the proxy or the guard rejects it before any handler runs, so nothing is read or
written. That is why the whole "refused" half of the matrix records without
fixtures.

## Running it

The real `mongo_url` in `.env.local` points at a **shared MongoDB Atlas
cluster**. Never seed or mutate it. Start the server against a local scratch
database instead — variables set in the shell win over `.env` files:

```bash
mongo_url="mongodb://127.0.0.1:27017/windzard_auth_baseline" \
jwt_secret="local-baseline-secret-not-production-abcdef0123456789" \
NEXT_PUBLIC_DASHBOARD_DEMO=false \
npx next dev -p 3100
```

> `next dev` on 16.4.0 stops once to print a security advisory notice. Run the
> same command again to continue (see **Known issue** below).

Seed it — `.env.local` is deliberately *not* loaded, so Atlas is unreachable:

```bash
mongo_url="mongodb://127.0.0.1:27017/windzard_auth_baseline" SEED_CONFIRM=yes node scripts/seed.mjs
```

Capture:

```bash
node tests/auth/capture.mjs \
  --base-url http://127.0.0.1:3100 \
  --tiers anon,read \
  --server-db "mongodb://127.0.0.1:27017/windzard_auth_baseline"
```

`--server-db` must match what the **server** was started with. The runner cannot
discover it over HTTP, and the fallback (`.env.local`) is the Atlas cluster — so
omitting it fails safe by refusing every mutating tier.

Compare a post-migration capture:

```bash
node tests/auth/capture.mjs --base-url http://127.0.0.1:3100 --tiers anon,read \
  --server-db "mongodb://127.0.0.1:27017/windzard_auth_baseline" --out snapshots-nextauth
node tests/auth/compare.mjs \
  --baseline tests/auth/snapshots/baseline.json \
  --candidate tests/auth/snapshots-nextauth/baseline.json
```

## Restart the server before each capture

The login limiter (`src/server/http/rate-limit.ts`) keeps failure counts **in
memory**: 5 per account and 20 per IP, per 15 minutes. A previous run's failures
survive in the server process and will turn later logins into 429s. Restarting
clears it; waiting 15 minutes also works.

**The two HTTP suites share that in-memory window.** `verify-identity.mjs` deliberately burns failure
budget, so running it before a capture leaves `A3` answering 429 instead of 401. Restart the server
between them, or run the capture first. (`verify-identity.mjs` creates a fresh account for each of its
own negative cases, so it is idempotent on its own — it just cannot undo what it did to the shared
limiter.)

This is not theoretical — it invalidated the first capture attempt. Three
guards now exist, all learned from that:

1. Sessions are established **before** any negative case runs.
2. A failed login is attempted **once** per run. (The first version cached
   `null` and checked truthiness, so it retried the login for every matrix row
   and burned the account's 5-failure budget.)
3. Wrong-password cases point at a **reserved** seeded account
   (`vijay.das@windzard.test`), never at the two accounts the matrix depends on.

## What the snapshots do and do not contain

- `message` is kept **byte for byte**, whitespace included. The blueprint's ICPR
  rule freezes response wording, and plan §6.4 explains why NextAuth is likely
  to break it: it collapses credential failures into one generic error, which
  would merge the 401 `"Invalid email or password"` and the 403
  `"User is inactive , please contact admin"`.
- Cookie **attributes** (`httpOnly`, `sameSite`, `path`, `maxAge`, `secure`) are
  kept and compared — blueprint §8.2 pins them. The cookie **name** may change
  (`token` → `authjs.session-token`, plan §6.2), so a rename is reported as
  informational rather than as a failure.
- Session cookie **values are redacted** to a length. They are live bearer
  tokens and snapshots are committed; recording one would publish a working
  session into git history.
- Object ids, dates and `Retry-After` seconds are normalised, or every
  comparison would fail for no reason.

## Declaring intended changes

A migration may change behaviour; it may not change it silently. When a case is
*supposed* to differ, add it to `ALLOWED_DRIFT` in `compare.mjs` with a
blueprint §11 ledger reference. That list then doubles as the record of
everything the migration changed. The known upcoming entries:

| Case | Phase | Change |
|---|---|---|
| `A22` `/api/auth/session` | 3 | 401 → 200/204 once `/api/auth/*` is allowlisted in `src/helpers/access.ts`. Forgetting this kills login entirely (plan R4) |
| `S1`–`S4` freshness | 5 | stale access window shrinks from ≤24h to ≤60s |
| `R1`, `R2` role default | 5 | a user created without `userType` stops being an admin |

## Known issue: Next.js 16.4.0 security advisories

The installed `next@16.4.0` is affected by **two CRITICAL and one HIGH**
advisory, all fixed in **16.4.1** (latest is 16.4.2):

| Advisory | Severity | Applies here? |
|---|---|---|
| GHSA-2464-fhr4-w9xw — unauthenticated RCE in the Image Optimization API via SVG | CRITICAL | **Yes** — `next/image` is used in 8 files and there is no `images` config |
| GHSA-673q-mjm6-r5xr — unauthenticated RCE in `use cache` returning typed arrays | CRITICAL | Unlikely — no `use cache` in `src/`, `cacheComponents` not enabled |
| GHSA-p3m5-59mp-jv5r — DoS in App Router Server Actions | HIGH | Possibly — App Router is in use |

`next dev` prints its own notice about this and recommends
`next upgrade --agent=security`. Blueprint §4b already anticipated it ("then its
patch release after the 14 Oct 2026 security update"). It is **unrelated to the
auth migration** and should be patched on its own branch — `next-auth` itself has
**no** advisories at either candidate version.
