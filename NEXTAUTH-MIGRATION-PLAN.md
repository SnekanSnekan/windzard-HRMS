# Custom JWT → NextAuth/Auth.js Migration Plan

**Windzard HRMS (NEW app) · Next.js 16.4.0 App Router · prepared 2026-10-23 · branch `backend`**

Status: **MIGRATION COMPLETE (2026-10-23).** NextAuth/Auth.js on `next-auth@5.0.0-beta.32` (exact pin)
is the only authentication path; custom JWT/`jose` authentication is removed, with no dual auth and no
provider switch. Final state, test results and remaining issues: **§18**. Phase history: §15 (baseline),
§16 (facade + Next security patch), §17 (wiring). Decisions: §1, §2.1.
Not committed, not deployed, no live cutover; only a local disposable database was written to.

---

## 1. Blocking finding: the TL blueprint specifies `jose`, not NextAuth

Requirement 3 of the brief says *"Use NextAuth Credentials Provider **unless the TL reference specifies
otherwise**."* The TL reference specifies otherwise.

The written blueprint is `blueprints/2026-10-11-hrms-modernisation/Windzard HRMS  Modernization plan  12-10-26.md`:

| Blueprint location | What it says |
|---|---|
| §4b, Auth row (line 194) | `jose` **6.2.12** — "JWT sign/verify (Web Crypto). It replaces `jsonwebtoken`. Existing `token` cookies keep working (HS256)" |
| §4b, line 213 | Removed-dependency list — NextAuth is not among the packages being added or removed |
| §8.2 | The security fix table prescribes `requireUser()` / `requireAdmin()` guards, `userType === "employer"` for admin, and `secure` / `sameSite=lax` / `maxAge=86400` cookies |
| §5 | Target architecture: "proxy.ts = session check on pages", "auth guard per route" |

`next-auth`, `auth.js` and `authjs` appear **zero times** in the blueprint, its four research documents, or
the three build logs. Searched: `grep -rn -i "nextauth\|auth\.js\|next-auth\|authjs" blueprints/`.

**The current implementation is not a deviation from the blueprint — it is the blueprint, implemented
to the letter.** The code even cites the sections: `src/server/auth/session.ts` is commented
"blueprint §4b: `jose` replaces `jsonwebtoken`", and its cookie and guard behaviour matches §8.2 line by line.

### What this means

This migration replaces a spec-compliant, working implementation with one the written spec does not
mention, for no stated functional gain. Everything NextAuth would be adopted for here — credentials
login, a signed session cookie, role claims, route guards — already exists and is in use.

**It is still entirely reasonable to do it**, and the full plan follows. Common sound reasons: a
standard the whole org is converging on, planned SSO/Google/Microsoft login, MFA, or removing
hand-written crypto from the review surface. The plan below assumes one of those applies.

> **RESOLVED 2026-10-23 — option (a).** The TL has explicitly instructed that NextAuth/Auth.js be used,
> and that this instruction overrides the blueprint's `jose` decision. The blueprint's §4b auth row is
> therefore superseded and should be annotated as such (Phase 8). The §2 waiver is still outstanding.
> The analysis below is kept as the record of why the decision needed making.

**Decision D-AUTH-1 (TL):**
- **(a) Proceed with NextAuth** — execute this plan. Needs the §2 waiver. ← **CHOSEN**
- **(b) Stay on `jose`** — adopt only §9 (the two security fixes, which are independent and worth
  doing either way) and close this plan. Zero migration risk.
- **(c) Proceed, but only once a concrete driver is named** (SSO / MFA / org standard), so the provider
  work is designed in from the start instead of retrofitted.

Recommendation: **(c)**, falling back to (a). If the driver is SSO or MFA, NextAuth pays for itself and
the extra providers belong in scope from Phase 1. If there is no such driver, (b) is the honest answer.

---

## 2. Which NextAuth? Both options break a rule

Checked on the npm registry on 2026-10-23 (`npm view next-auth dist-tags`):

| Tag | Version | Released | App Router fit |
|---|---|---|---|
| `latest` | **4.24.15** | 2026-07-20 | Pages-Router era. Has App Router route handlers and `getServerSession`, but session reads need `authOptions` passed around, and its middleware is `withAuth` from `next-auth/middleware` |
| `beta` | **5.0.0-beta.32** | 2026-07-20 | App Router native: one `auth()` for route handlers, proxy, server components and server actions. **In beta since 2023-10-24 — about 2 years 9 months** |

Peer dependencies — both accept this stack:

- `next-auth@4.24.15`: `next: ^12.2.5 || ^13 || ^14 || ^15 || ^16`, `react: ^17 || ^18 || ^19`
- `next-auth@5.0.0-beta.32`: `next: ^14.0.0-0 || ^15 || ^16.0.0`, `react: ^18.2 || ^19`

The project installs `next@16.4.0`, `react@19.3.0` → both are peer-compatible.

### The conflict

Blueprint §4b **Version policy rule 1**: *"Every dependency uses its latest stable release: the npm
`latest` dist-tag, **never `rc`, `beta`, `canary`, `next` or `alpha`**."*

- Choosing **v5** violates version policy rule 1 and needs an explicit, written TL waiver. It is what
  the Auth.js documentation, examples and community have assumed for two years, and it is the only
  version whose session API fits an App Router + `proxy.ts` app without friction.
- Choosing **v4** obeys the policy but buys a session API designed for `getServerSideProps`, and
  `next-auth/middleware` is built around `middleware.ts` — which Next 16 has renamed (§6.6). More
  glue code, in the layer we least want glue in.

**Decision D-AUTH-2 (TL):** **v5 beta.32, pinned exactly** (recommended), with a written waiver to
version policy rule 1 recorded in the blueprint, *or* v4.24.15 accepting the ergonomic cost.

The rest of this plan is written for **v5 beta.32**. Where v4 would differ materially it is noted.

### 2.1 RESOLVED 2026-10-23 — version policy exception (record of record)

> **Decision:** `next-auth@5.0.0-beta.32`, **pinned exactly** — no `^`, no `~`.
> **Approved by:** Team Lead, 2026-10-23.
> **Status:** this is the authoritative record of the exception. Blueprint §4b should be annotated to
> point here (Phase 8).

**Exception granted to:** blueprint §4b, Version policy **rule 1** — *"Every dependency uses its latest
stable release: the npm `latest` dist-tag, never `rc`, `beta`, `canary`, `next` or `alpha`."*

**Scope of the exception:** `next-auth` only. Every other dependency remains bound by rule 1. The
transitively pinned `@auth/core@0.41.3` is covered by this exception, since beta.32 pins it exactly and
it cannot be chosen independently.

**Why rule 1 cannot be satisfied here:** `next-auth` has no stable release that fits this app. The
`latest` tag is v4.24.15, whose session API predates the App Router and whose middleware entry point
assumes `middleware.ts` — renamed to `proxy.ts` in Next 16 (§6.6). Obeying rule 1 would mean more
custom glue in the one layer where glue is most dangerous.

**Verified on 2026-10-23 (OSV advisory database):** `next-auth@5.0.0-beta.32` → **no advisories**;
`@auth/core@0.41.3` → **no advisories**. Peer ranges accept `next ^16.0.0` and `react ^19.0.0`,
satisfied by this app's 16.4.x / 19.3.0.

**Conditions attached to the exception** (these are what make it safe, and they bind Phases 3–8):

1. **Exact pin, lockfile committed.** `"next-auth": "5.0.0-beta.32"` — no range operator. A floating
   `^5.0.0-beta` can pull a breaking beta without review (R1).
2. **No automatic upgrades.** A bump to another beta, or to v5 final, is a deliberate change: re-run
   the full §10 suite and the §15.3 baseline comparison before accepting it.
3. **Re-check advisories at the start of every phase**, as blueprint §4b rule 2 already requires for
   versions.
4. **The facade stays.** `src/server/auth/session.ts` remains the only module that touches `next-auth`
   (§4.1), so a breaking beta is contained to one file rather than 64 routes.
5. **Revisit on v5 GA.** When `next-auth@latest` reaches 5.x, this exception expires and rule 1 applies
   again — move to the stable release under the normal policy.

---

## 3. Existing authentication architecture (verified in code)

### 3.1 The single chokepoint that makes this migration tractable

Every authenticated code path in the app — all 64 route handlers, the CRUD factory, the proxy, and the
file-access matrix — obtains identity through **four exports of one 90-line module**,
[src/server/auth/session.ts](src/server/auth/session.ts):

```
Session = { _id: string; userType?: string }

signSession(user)        → string   jose SignJWT, HS256, sub=_id, userType claim, 24h
readSession(request)     → Session | null      (never throws; any failure = no session)
requireUser(request)     → Session   throws HttpError(401)
requireAdmin(request)    → Session   throws HttpError(403) unless userType === "employer"
isAdminType(userType)    → boolean   userType === "employer"
```

Nothing else in the codebase verifies a token, reads the cookie, or decides what admin means.
`grep -rn "jwt_secret"` returns exactly two hits, both inside this file.

**Consequence: the migration is a replacement of this module's internals, not a sweep of 64 routes.**

### 3.2 Login, logout, current user

| Concern | Where | Behaviour |
|---|---|---|
| Login | [src/app/api/users/login/route.ts](src/app/api/users/login/route.ts) | per-IP + per-account rate limit (failures only, 429 + `Retry-After`) → zod `loginSchema` → `User.findOne` with an escaped case-insensitive regex → `bcrypt.compare` → `isActive` gate (403) → `signSession` → `token` cookie. One message for unknown-user and wrong-password (no account enumeration) |
| Logout | [src/app/api/users/logout/route.ts](src/app/api/users/logout/route.ts) | sets `token` to `""`, `maxAge: 0`, identical attributes |
| Current user | [src/app/api/users/currentuser/route.ts](src/app/api/users/currentuser/route.ts) | `readSession` → `User.findById().select("-password")` → **re-checks `isActive`**, so a deactivated account loses access at once |
| Password change | [src/app/api/users/change-password/route.ts](src/app/api/users/change-password/route.ts) | `readSession` + current password as proof; also re-checks `isActive` |
| Registration | [src/app/api/users/register/route.ts](src/app/api/users/register/route.ts) | anonymous sign-up forces `userType: "employee"`, `isActive: false` (an admin activates); the admin branch may set the full record |

Response envelope throughout: `{ message }` or `{ data, message }`, with strings frozen byte-for-byte in
[src/server/http/messages.ts](src/server/http/messages.ts) under the blueprint's ICPR rule (including
deliberate typos such as `"All  users fetched successfully"` and `"User is inactive , please contact admin"`).

### 3.3 Cookie and JWT

- Cookie name **`token`**; `httpOnly`, `sameSite: "lax"`, `path: "/"`, `secure` only in production,
  `maxAge: 86400`.
- JWT: **HS256 signed** (not encrypted), secret from `process.env.jwt_secret`, `sub` = user `_id`,
  custom `userType` claim, 24h expiry. `readSession` also accepts a legacy `_id` claim from pre-`jose` tokens.

### 3.4 Authorization — three independent layers

1. **Central API gate** — [src/proxy.ts](src/proxy.ts) (Next 16's renamed `middleware`) runs
   `authorize(method, pathname, session)` on every `/api/*` request *before any handler executes*, and
   handles page redirects for everything else. Note: **Next 16 Proxy defaults to the Node.js runtime and
   the `runtime` option is unavailable** (`node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/proxy.md:253`),
   so database and bcrypt code *can* run there — the usual Edge constraint on NextAuth middleware does not apply here.
2. **Policy table** — [src/helpers/access.ts](src/helpers/access.ts): an explicit `PUBLIC` allowlist
   (login / register / logout, public job postings, anonymous application + résumé upload), then admins
   pass everything, employees get all `GET`/`HEAD` plus writes confined to `EMPLOYEE_WRITE` prefixes and
   deletes to `EMPLOYEE_DELETE`; anything else 403.
3. **Per-route and row-level** — [src/server/crud/resource-route.ts](src/server/crud/resource-route.ts)
   applies `requireUser`/`requireAdmin` per method and enforces `ownerFilter` (employees see only their
   own rows), `sanitize` (strips admin-only fields such as approvals), and forces `owner.field` to the
   session id on employee creates.

### 3.5 Document-level file access

[src/server/storage/authorize.ts](src/server/storage/authorize.ts) decides per storage key, from the
key's own module and owner, and is deliberately stricter than the API rules:

| Module | Read policy |
|---|---|
| `job-applications` (résumés), `user-documents` (PAN / Aadhaar) | admin only |
| `employee-letters`, `payslips` | admin or the owner |
| `user-photos`, `tasks`, `notices`, `events`, `sales-tasks` | any signed-in user |

`canDeleteObject` is admin-only everywhere. `canUploadAs` pins an employee to their own id and blocks
employees from the admin-only document modules. All three take the same `Session` object.

### 3.6 Client integration

- [src/components/LayoutProvider.tsx](src/components/LayoutProvider.tsx) — `SessionGate` fetches
  `GET /api/users/currentuser` once, hydrates the store, and on failure clears the demo session, POSTs
  logout, toasts `"Please Login Again"` and redirects to `/login`.
- [src/features/session/session-store.ts](src/features/session/session-store.ts) — zustand, holds
  `{ user, ready }`. Never persisted: "the cookie and localStorage are the sources of truth".
- [src/features/session/use-logout.ts](src/features/session/use-logout.ts) — POSTs
  `/api/users/logout`, clears the store and the TanStack Query cache, then routes to `/login`. Rethrows
  on failure so the UI never navigates away from a session that is still live.
- `useSessionUser()` in [src/queries/dashboard.ts](src/queries/dashboard.ts) derives
  `isAdmin: user.userType === "employer"` for the UI.
- **Demo mode** — [src/lib/demo.ts](src/lib/demo.ts): `NEXT_PUBLIC_DASHBOARD_DEMO=true` enables a
  frontend-only mode with a `wz_demo` cookie + localStorage, read by the proxy. It carries only a role
  name, is never a credential and never reaches an API. **It must keep working unchanged.**

---

## 4. Proposed architecture (NextAuth v5, Credentials provider)

### 4.1 Design rule

> `src/server/auth/session.ts` keeps its exact public surface and becomes a thin facade over
> `auth()`. Everything downstream — 64 routes, `helpers/access.ts`, `storage/authorize.ts`,
> `resource-route.ts`, the zustand store — is untouched.

This is what makes the migration reviewable, testable and reversible. It also keeps requirements 4, 6,
7 and 10 satisfied by construction rather than by 64 individual edits.

```
Browser
  │  POST /api/users/login   { email, password }        ← unchanged URL + body + response
  ▼
/api/users/login  (kept: rate limit → zod → signIn("credentials", { redirect: false }))
  │
  ▼
NextAuth v5  ── Credentials.authorize()  → Mongoose User.findOne → bcrypt.compare → isActive
  │                                         (the existing logic, moved, not rewritten)
  ├─ jwt callback     → { sub: _id, userType, checkedAt }
  ├─ session callback → shapes Session
  └─ sets cookie `authjs.session-token` (JWE, A256CBC-HS512, from AUTH_SECRET)
  │
  ▼
src/server/auth/session.ts  (FACADE — same 5 exports, same signatures)
  readSession() → auth()  [+ legacy jose fallback during the bridge window]
  │
  ├─► src/proxy.ts            → authorize()        UNCHANGED
  ├─► 64 × route.ts           → requireUser/Admin  UNCHANGED
  ├─► resource-route.ts       → ownerFilter        UNCHANGED
  └─► storage/authorize.ts    → canRead/Upload     UNCHANGED
```

### 4.2 Existing vs proposed, side by side

| Concern | Today | Proposed |
|---|---|---|
| Library | `jose` 6.2.12 | `next-auth` 5.0.0-beta.32 (+ `@auth/core` transitively); `jose` kept for the bridge window only |
| Credential check | login route | `Credentials.authorize()` — the same Mongoose + bcrypt code |
| Session strategy | stateless HS256 JWT | stateless JWE JWT (**forced**: the Credentials provider supports only `strategy: "jwt"`, never database sessions) |
| Token format | HS256 **signed**, readable | **encrypted** (JWE `dir` + HKDF from `AUTH_SECRET`) |
| Cookie | `token` | `authjs.session-token` (`__Secure-` prefixed over https) — see §6.2 |
| Session read | `readSession(request)` | `auth()` behind the same `readSession(request)` signature |
| Admin test | `userType === "employer"` | unchanged — carried as a token claim via the `jwt` callback |
| API gate | `proxy.ts` + `helpers/access.ts` | unchanged |
| File ACL | `storage/authorize.ts` | unchanged |
| Login API | `POST /api/users/login` → `{ message }` | unchanged URL, body, status codes and message strings |
| NextAuth's own endpoints | — | `/api/auth/*` added (`session`, `csrf`, `providers`, `callback/credentials`) |
| Client session source | `GET /api/users/currentuser` → zustand | **unchanged** (deliberately not `SessionProvider` — see §4.3) |
| Mongoose / Atlas | Mongoose 7.5.1 models | unchanged, no adapter — Credentials + JWT needs none |
| Password hashes | bcryptjs, cost 10 | unchanged, verified in place |

### 4.3 Deliberately *not* adopted

| NextAuth feature | Why not |
|---|---|
| `SessionProvider` / `useSession()` | Would replace the zustand store and change the client contract. The store also backs demo mode. `/api/users/currentuser` additionally re-checks `isActive` against the database, which a NextAuth session read does not. Keeping it satisfies requirements 5, 7 and 9 at once |
| `@auth/mongodb-adapter` | Only for database sessions / OAuth account linking. The Credentials provider cannot use database sessions. Adding it would mean new collections — out of scope, and requirement 1 says keep the Mongoose models |
| `export { auth as proxy }` | Our proxy also runs `authorize()` for `/api/*` and demo-mode page redirects. We keep our own `proxy` function and call `auth()` inside it |
| NextAuth's built-in `/api/auth/signin` page | `/login` already exists, with demo accounts and the OTP/forgot-password flow. Set `pages.signIn: "/login"` |

---

## 5. Exact files to create, modify and retire

### 5.1 Create (8)

| File | Purpose |
|---|---|
| `src/auth.config.ts` | Database-free NextAuth config: `pages`, `callbacks.jwt`, `callbacks.session`, `callbacks.authorized`, cookie options, `trustHost`. Split out so the proxy never imports Mongoose (latency, not Edge — see §3.4) |
| `src/auth.ts` | `NextAuth({ ...authConfig, providers: [Credentials({ authorize })], session: { strategy: "jwt", maxAge: 86400 } })`; exports `{ handlers, auth, signIn, signOut }` |
| `src/app/api/auth/[...nextauth]/route.ts` | `export const { GET, POST } = handlers` |
| `src/server/auth/credentials.ts` | The `authorize()` body: Mongoose lookup + bcrypt + `isActive`, throwing typed errors (`InactiveAccountError`, `InvalidCredentialsError`) so §6.4 can map them to the frozen messages |
| `src/server/auth/legacy-jose.ts` | Read-only verifier for existing HS256 `token` cookies — the bridge (§6.1). **Retired in Phase 8** |
| `src/types/next-auth.d.ts` | Module augmentation putting `_id` and `userType` on `Session`/`JWT` so the facade stays type-safe |
| `scripts/audit-usertype.mjs` | **Read-only** audit: counts users whose `userType` is missing, null or unexpected (§9.1). Prints a report, writes nothing |
| `tests/auth/**` | The regression suite in §10 |

### 5.2 Modify (9)

| File | Change | Risk |
|---|---|---|
| [src/server/auth/session.ts](src/server/auth/session.ts) | Internals replaced; **all five exports and their signatures preserved**. `readSession` calls `auth()`, falling back to `legacy-jose` during the bridge. `signSession` kept only for rollback, behind the flag | **High** — the whole migration lands here. Also where rollback lives |
| [src/app/api/users/login/route.ts](src/app/api/users/login/route.ts) | Rate limit + zod stay; `signSession` + `cookies.set` replaced by `signIn("credentials", { redirect: false })`; typed errors mapped to the existing messages and status codes | **High** — §6.4 |
| [src/app/api/users/logout/route.ts](src/app/api/users/logout/route.ts) | `signOut({ redirect: false })`; also clears the legacy `token` cookie for the bridge window | Medium |
| [src/app/api/users/currentuser/route.ts](src/app/api/users/currentuser/route.ts) | `readSession` → facade (no textual change if the facade keeps the signature); `isActive` re-check retained | Low |
| [src/proxy.ts](src/proxy.ts) | Session read via the facade. `authorize()`, the matcher, demo-mode and redirect logic **unchanged** | Medium — a mistake here opens every API |
| [src/models/User.ts](src/models/User.ts) | `userType` default `"employer"` → `"employee"`, `required: true`, `enum: ["employer", "employee"]` (§9.1) | Medium — affects creation paths |
| [src/app/api/users/register/route.ts](src/app/api/users/register/route.ts) | Admin branch: whitelist `userType` instead of spreading the body (§9.1) | Medium |
| `package.json` | §7 | Low |
| `.env` / `.env.local` / `.env.example` | §8 — **by the TL, not in code** | Low |

**Explicitly unchanged** (and asserted by tests): all 64 `route.ts` files, `src/helpers/access.ts`,
`src/server/storage/authorize.ts`, `src/server/crud/*`, `src/features/session/*`,
`src/components/LayoutProvider.tsx`, `src/lib/demo.ts`, `src/server/http/messages.ts`.

### 5.3 Retire (Phase 8 only, after one clean release)

| What | When |
|---|---|
| `signSession()` and the `jose` import in `session.ts` | after the bridge window closes |
| `src/server/auth/legacy-jose.ts` | same |
| `jose` dependency | same — **not before**, or every live session breaks on deploy |
| `jwt_secret` env var | same (rotate, then delete) |

---

## 6. Compatibility concerns (the ones that will actually bite)

### 6.1 Existing session cookies cannot be read by NextAuth → forced logout

NextAuth v5 **encrypts** its JWT (JWE, `A256CBC-HS512`, `dir`, key derived from `AUTH_SECRET` by HKDF).
The current token is an **HS256-signed** JWT. They are not interchangeable in either direction, even
with the same secret. On deploy, every signed-in user's `token` cookie becomes unreadable.

Requirement 2 is satisfied regardless — **no user record or password hash is touched; this is about
live sessions only.** Two ways to handle it:

- **(a) Bridge (recommended).** `readSession` tries `auth()` first, then `legacy-jose` on the old
  `token` cookie. Old sessions keep working until they expire (≤24h); every new login mints a NextAuth
  cookie. The legacy path is read-only and cannot issue a session. Delete it in Phase 8.
- **(b) Clean break.** Deploy in a maintenance window; everyone re-logs in. Simpler, and defensible for
  an internal HRMS — but it logs out whoever is mid-form.

### 6.2 Cookie name

NextAuth's default is `authjs.session-token`, `__Secure-authjs.session-token` over https. It *can* be
overridden to `token` via `cookies.sessionToken.name`, but then the old jose cookie and the new
NextAuth cookie share one name and the bridge cannot tell them apart.

**Recommendation: keep NextAuth's default name and let the bridge read the old `token` cookie
separately.** Clean separation, and logout can clear both. Nothing in the client reads the cookie by
name (it is `httpOnly`), so no frontend change. Grep confirms `TOKEN_COOKIE` is referenced only inside
`session.ts`, the login route and the logout route.

### 6.3 `requireUser(request)` keeps its parameter but stops using it

`auth()` reads cookies from the async request context (`next/headers`), not from a passed-in object.
The `request` argument becomes unused. **Keep it in the signature anyway** — removing it means editing
64 routes and `resource-route.ts` for zero benefit. Document it with a comment.

Verify in the Phase 1 spike that `auth()` resolves correctly in all contexts this app uses it from:
route handlers, `proxy.ts`, and the CRUD factory (called from route handlers).
`storage/authorize.ts` takes the session as an argument and is unaffected.

### 6.4 Message and status-code fidelity (ICPR)

The blueprint freezes response strings byte-for-byte. NextAuth collapses a failed `authorize()` into a
generic `CredentialsSignin` error, which would lose the distinction between:

- `401` `"Invalid email or password"` (unknown user **or** wrong password — deliberately one message)
- `403` `"User is inactive , please contact admin"` (note the space before the comma)

**Approach:** `authorize()` throws `CredentialsSignin` subclasses carrying a `code`; the login route
catches, maps `code` → exact message + status, and re-uses the existing `messages` catalogue. One
bcrypt pass, no double verification. This mapping is the single most test-worthy piece of the migration
(§10.2).

### 6.5 CSRF

NextAuth's HTTP credentials callback expects a CSRF token. Calling `signIn()` **server-side from our own
route handler** skips that round trip, so no CSRF plumbing reaches the client and the login form keeps
its plain `fetch`. Confirm in the Phase 1 spike that `signIn(..., { redirect: false })` sets the cookie
when invoked from a route handler in beta.32 — if it does not, fall back to minting the session with
`@auth/core`'s `encode()` and setting the cookie ourselves, which is a documented pattern.

### 6.6 Next 16 naming

Next 16 renamed `middleware` to `proxy`; the file is `src/proxy.ts` with a named `proxy` export.
NextAuth's documented `export { auth as middleware }` does not apply — we call `auth()` inside our own
`proxy` function. Proxy runs on the **Node.js runtime by default** and `runtime` cannot be set, so the
Edge limitations in most NextAuth guides are moot here. The `auth.config.ts` split is kept anyway, to
keep a database connection out of the request-gating path.

### 6.7 Version and config concerns

- `next-auth@5.0.0-beta.32` peers: `next ^16.0.0`, `react ^19.0.0` → satisfied by 16.4.0 / 19.3.0.
- **Pin the exact beta.** A floating `^5.0.0-beta` range can pull a breaking beta. Commit the lockfile.
- `next.config.js` is currently empty — `cacheComponents` is **not** enabled. If it is enabled later,
  per-user session reads follow special rules; read
  `node_modules/next/dist/docs/01-app/02-guides/authentication-with-cache-components.md` before turning it on.
- `/api/auth/*` must be added to the `PUBLIC` allowlist in `helpers/access.ts`, or the proxy will
  401 NextAuth's own endpoints. **Easy to miss, breaks login entirely.**
- Demo mode is unaffected (no API, no credential), but `proxy.ts`'s rule that a real `token` cookie is
  ignored in demo builds must be re-expressed for the new cookie name, or the demo build can
  redirect-loop — the exact bug the current comment in `proxy.ts` documents.

---

## 7. Dependency changes

**Add**

| Package | Version | Note |
|---|---|---|
| `next-auth` | `5.0.0-beta.32` exact | Needs the §2 waiver. Pulls `@auth/core` transitively |

**Keep**

`@supabase/supabase-js`, `bcryptjs` (verifies the existing hashes — requirement 2), `mongoose`,
`zod` (login/register schemas stay), `jose` (**bridge only**, removed in Phase 8).

**Remove — Phase 8 only**

`jose`, once `legacy-jose.ts` is deleted.

No adapter package. No `nodemailer`, `@simplewebauthn/*` — those peers are optional and unused.

Nothing is installed until D-AUTH-1 and D-AUTH-2 are answered.

---

## 8. Environment variable changes

| Variable | Action | Notes |
|---|---|---|
| `AUTH_SECRET` | **add** | ≥32 random bytes (`openssl rand -base64 32`). Encrypts the session JWT. **Must differ from `jwt_secret`** |
| `AUTH_TRUST_HOST` | **add** `true` | Required behind nginx/pm2 (blueprint D11: same host, pm2, port 3003) or host/callback checks fail |
| `AUTH_URL` | add if needed | Only if the app is not at the domain root, or host headers are rewritten |
| `jwt_secret` | **keep, then delete** | Still needed by `legacy-jose.ts` for the bridge window. Rotate at the start (blueprint §8.1 already asks for this), delete in Phase 8 |
| `NEXT_PUBLIC_DASHBOARD_DEMO` | unchanged | Demo mode is untouched |
| `mongo_url` | unchanged | Requirement 1 |

### Where the secret goes (requirement 8), corrected in Phase 1

Verified on 2026-10-23:

| Fact | Consequence |
|---|---|
| `.env` **is** tracked by git (`.gitignore` does not untrack an already-tracked file) | a secret added to it *would* be committed |
| `.env` is **0 bytes — it holds no variables at all** | nothing is leaking today |
| `.env.local` holds every real secret (`mongo_url`, `jwt_secret`, Supabase keys) and is **untracked** | this is the correct home for `AUTH_SECRET` |

So requirement 8 — "never place `AUTH_SECRET` in the tracked `.env` file" — is satisfied simply by
putting it in **`.env.local`**, alongside the secrets already there. No repo surgery is needed first.

An earlier draft of this plan called `git rm --cached .env` a blocking precondition. That overstated
it: the tracked file is empty, so it is tidy-up, not a block. Worth doing (it removes the foot-gun of
someone later editing the tracked file by habit), but it does not gate Phase 2.

---

## 9. Security fixes folded into this migration

These two are **independent of NextAuth** and worth doing under option (b) as well.

### 9.1 Requirement 8 — missing `userType` defaults to admin

[src/models/User.ts:6-10](src/models/User.ts#L6-L10):

```js
userType: {
  type: String,
  //required: true,        ← commented out
  default: "employer",     ← "employer" IS admin (isAdminType)
},
```

Any `User.create()` that omits `userType` produces an **administrator**. The blueprint already decided
this (D9: *"Today every self-registered account becomes an admin"*; §8.2: *"Self-registration creates
admins"*).

Current exposure is partly mitigated — `register` forces `userType: "employee"` for anonymous sign-up
and lands the account `isActive: false` — but the **admin-create branch spreads the request body**, so an
admin-authenticated call omitting `userType` silently creates another admin, and any future
`User.create()` inherits the unsafe default.

Fix, in three code-only steps:
1. `default: "employee"`, `required: true`, `enum: ["employer", "employee"]`. **Existing documents are
   unaffected** — a Mongoose default applies only on creation, and stored records already carry a literal value.
2. `register` admin branch: whitelist `userType` (and `isAdmin`, `isActive`, `role`) explicitly rather
   than spreading `rest`.
3. Run `scripts/audit-usertype.mjs` (**read-only**) to count records with a missing, null or unexpected
   `userType`. If any exist, a separate, approved, backed-up data fix follows — **not in this plan**,
   because the "do not modify MongoDB" constraint stands.

Note the asymmetry worth keeping: the server reads `isAdminType(undefined) === false`, so a document
with no `userType` is *not* an admin server-side. The danger is purely in the creation default.

### 9.2 Requirement 9 — inactive or deleted accounts must lose access

Today a 24h token stays valid at the proxy and in every route guard; only `/api/users/currentuser` and
`/api/users/change-password` re-check the database. A user deactivated at 09:00 keeps API access until
their token expires. NextAuth's JWT strategy is stateless in exactly the same way, so this does **not**
improve for free.

Proposed, in the `jwt` callback (which runs on every `auth()` call):

- Stamp `checkedAt` into the token. If it is older than **60 seconds**, re-read
  `User.findById(sub).select("isActive userType")`:
  - missing or `!isActive` → return `null`, invalidating the session;
  - also refresh `userType`, so a role change takes effect within 60s instead of 24h.
- Worst case: one indexed read per user per minute.
- Keep the existing 401 `"Session is no longer valid"` wording.

Optional hardening for later (not Phase 1): a `sessionVersion` integer on `User`, bumped on
deactivation or password change, compared on every read — gives immediate global revocation.

This is a deliberate **behaviour change** (stricter). It needs TL sign-off because it adds a database
read to the hot path, and it should be recorded as a new blueprint §11 ledger entry.

---

## 10. Regression test plan

No automated test infrastructure exists today (`package.json` has no test script; blueprint §4b
specifies vitest + Playwright + testcontainers). **Phase 1 therefore stands up vitest + Playwright
first.** Migrating auth without a suite is the single largest risk in this plan.

### 10.1 Golden baseline — capture *before* any change

Record, against the current `jose` build, for both an admin and an employee: status code, every
response header (`Set-Cookie` attributes included) and the exact response body for

`POST /api/users/login` (valid / wrong password / unknown email / inactive account / malformed body /
rate-limited), `POST /api/users/logout`, `GET /api/users/currentuser` (valid / no cookie / expired /
deactivated-after-issue), `POST /api/users/change-password`, `POST` + `PUT /api/users/register`.

Every later phase is graded against these recordings, byte for byte.

### 10.2 Authentication

| # | Case | Expected |
|---|---|---|
| A1 | Valid admin login | 200, `"Login successful"`, session cookie `httpOnly` + `SameSite=Lax` + `Max-Age=86400`, `secure` in production |
| A2 | Valid employee login | 200; token carries `userType: "employee"` |
| A3 | Wrong password | 401 `"Invalid email or password"` |
| A4 | Unknown email | 401 **identical body to A3** (no enumeration) |
| A5 | Inactive account, correct password | 403 `"User is inactive , please contact admin"` — exact spacing |
| A6 | Mixed-case email of a pre-lowercase account | 200 (case-insensitive regex preserved) |
| A7 | Email containing regex metacharacters | no ReDoS, no injection (`escapeRegex` retained) |
| A8 | Rate limit: N failures from one IP | 429 + `Retry-After`, `"Too many login attempts. Please try again later."` |
| A9 | Rate limit per account from distinct IPs | 429 |
| A10 | Successful login after failures | counters reset |
| A11 | A5 (inactive) repeated | does **not** increment the failure counter |
| A12 | Logout | 200 `"Logout Successfully"`; cookie cleared; **and** legacy `token` cleared |
| A13 | Tampered session cookie | 401, treated as no session |
| A14 | Expired session | 401 |
| A15 | `AUTH_SECRET` unset | fails closed at startup / first use, never "no session = allowed" |
| A16 | **Bridge:** old jose `token` cookie | still accepted while the bridge is live |
| A17 | **Bridge:** old cookie + new cookie both present | the new one wins, deterministically |
| A18 | After Phase 8 | old jose cookie rejected |
| A19 | `GET /api/auth/session` reachable | not 401 from the proxy (§6.7 allowlist) |
| A20 | Password change | still works; `"Password updated successfully"` |

### 10.3 Authorization — the matrix that must not move

For each of **anonymous / employee / admin** × every row, assert status **and** body:

| Target | Anonymous | Employee | Admin |
|---|---|---|---|
| `GET /api/users` | 401 | 200 | 200 |
| `GET /api/tasks` | 401 | 200, **own rows only** | 200, all rows |
| `POST /api/tasks` | 401 | 200 | 200 |
| `DELETE /api/tasks/:id` | 401 | 403 | 200 |
| `POST /api/leave-requests` | 401 | 200, `owner` forced to self | 200 |
| `PUT /api/leave-requests` (own) | 401 | 200, approval fields stripped | 200, approvals allowed |
| `PUT /api/leave-requests` (someone else's) | 401 | **403** | 200 |
| `DELETE /api/leave-requests/:id` | 401 | 200 (own) | 200 |
| `DELETE /api/departments/:id` | 401 | **403** | 200 |
| `POST /api/departments` | 401 | **403** | 200 |
| `GET /api/users/allusers` | 401 | 200 | 200 |
| `DELETE /api/users/:id` | 401 | 403 | 200 (not self) |
| `PUT /api/users/register` (own) | 401 | 200, **only** `SELF_FIELDS` | 200, full record |
| `PUT /api/users/register` (another id) | 401 | **403** | 200 |
| `GET /api/public/jobs/:publicId` | **200** | 200 | 200 |
| `POST /api/job-applications` | **200** | 200 | 200 |
| `POST /api/files/application-upload` | **200** | 200 | 200 |
| `GET /api/job-applications` | 401 | **403** | 200 |

Plus: an employee's `searchAssignedTo` cannot widen their task list beyond themselves (blueprint §8.2);
an employee `PUT` cannot set `adminFields`; the owner field is forced to self on employee creates.

### 10.4 File access (requirement 10) — per module × role

| Key module | Anonymous read | Employee (not owner) | Employee (owner) | Admin | Delete |
|---|---|---|---|---|---|
| `job-applications` | deny | **deny** | deny | allow | admin only |
| `user-documents` | deny | **deny** | **deny** | allow | admin only |
| `employee-letters` | deny | deny | **allow** | allow | admin only |
| `payslips` | deny | deny | **allow** | allow | admin only |
| `user-photos` | deny | allow | allow | allow | admin only |
| `tasks` / `notices` / `events` / `sales-tasks` | deny | allow | allow | allow | admin only |

Upload: an employee cannot upload as another `ownerId`; an employee cannot upload into
`user-documents`, `employee-letters` or `payslips` at all; an admin may act for another user.
Signed-URL requests authorize each key individually.

### 10.5 Session freshness (requirement 9)

| # | Case | Expected |
|---|---|---|
| S1 | Deactivate a user mid-session | access lost within 60s on **every** route, not just `currentuser` |
| S2 | Delete a user mid-session | same |
| S3 | Promote employee → admin | `userType` refreshes within 60s |
| S4 | Demote admin → employee | admin routes 403 within 60s |
| S5 | Password change | existing sessions behave per the agreed policy (document it either way) |

### 10.6 Client, demo mode and E2E

Demo admin and demo user still sign in with no API call; `wz_demo` + localStorage restore each other;
a leftover real session cookie does not create a redirect loop in a demo build (the bug `proxy.ts`
documents); logout clears store + query cache and rethrows on failure; `useSessionUser().isAdmin`
still drives the sidebar; `/apply/<publicId>` opens for an anonymous visitor **and** for a signed-in
admin; a protected page shows the loader, never a blank screen.

Playwright, both roles: login → dashboard → a module write → logout → protected URL bounces to
`/login`. Plus the PDF/letter paths, since letters read `employee-letters` storage keys.

### 10.7 Gate

Phase 7 does not ship until the §10.1 recordings match byte-for-byte, §10.3 and §10.4 are fully green,
and no route's auth behaviour has changed except the §9 fixes, each recorded as a blueprint §11 ledger entry.

---

## 11. Implementation phases

| Phase | Work | Exit criterion |
|---|---|---|
| **0. Decisions** | TL answers D-AUTH-1 (§1) and D-AUTH-2 (§2); waiver to version policy rule 1 written into the blueprint; agree §9.2 is a wanted behaviour change; `git rm --cached .env` (§8) | Written answers. **No code** |
| **1. Test harness + spike** | vitest + Playwright per blueprint §4b; capture the §10.1 golden recordings; throwaway spike proving (a) `signIn(..., { redirect: false })` sets the cookie from a route handler, (b) `auth()` resolves in `proxy.ts` on the Node runtime, (c) typed `CredentialsSignin` codes survive to the caller | Recordings committed; spike findings written up; spike branch discarded |
| **2. Facade refactor (still `jose`)** | Narrow `session.ts` to the five exports, prove no route reads a cookie directly, add the `AUTH_PROVIDER` flag seam | Full suite green with **zero** behaviour change. Independently shippable |
| **3. NextAuth wiring, flag off** | `auth.config.ts`, `auth.ts`, `credentials.ts`, `[...nextauth]/route.ts`, type augmentation; add `/api/auth/*` to `PUBLIC`; `AUTH_SECRET` + `AUTH_TRUST_HOST` in dev | Both paths coexist; flag off = today's behaviour, bit for bit |
| **4. Cut over behind the flag** | Facade reads `auth()` with the `legacy-jose` bridge; login/logout/currentuser wrappers; §6.4 error mapping | §10.1–10.4 green with the flag **on**; §10.1 bytes identical |
| **5. Security fixes** | §9.1 model + register hardening; §9.2 `jwt`-callback freshness; read-only `userType` audit | §10.5 green; audit report reviewed; ledger entries written |
| **6. Full regression** | Everything in §10, both flag states, both roles, demo mode, E2E, letters/PDF | §10.7 gate met |
| **7. Staged rollout** | Deploy flag **off**; flip on for staging, then production in a low-traffic window; bridge live; watch 401/403/429 rates and login success for 24–48h | Error rates flat vs baseline; no support reports |
| **8. Cleanup** | Remove `legacy-jose.ts`, `signSession`, the flag, the `jose` dependency; rotate and delete `jwt_secret`; mark the blueprint §4b auth row superseded | Suite green without the bridge; `grep -rn "jose\|jwt_secret" src/` clean |

Phases 2 and 3 are independently shippable and reversible, which is what makes the risky part (4) small.

---

## 12. Risks and rollback

### 12.1 Risks

| # | Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|---|
| R1 | **`next-auth` v5 stays in beta**; a later beta breaks us, or v5 final changes APIs | High | Medium | Pin the exact version, commit the lockfile, upgrade only deliberately with the suite green. The facade confines the blast radius to one module |
| R2 | **Live sessions invalidated** on deploy (§6.1) | Certain without the bridge | Medium | Bridge (§6.1a), or a maintenance window |
| R3 | **Proxy misconfiguration opens the API.** `authorize()` is the only gate for the CRUD resources that carry no in-route guard | Low | **Critical** | The §10.3 matrix is a merge gate; never edit `proxy.ts` and `session.ts` in one commit; review the `/api/auth/*` allowlist specifically |
| R4 | `/api/auth/*` not allowlisted → login dead on arrival | Medium | High | Test A19; smoke-test on staging first |
| R5 | **Message drift** breaks the ICPR contract and the frontend's error display | Medium | Medium | §10.1 byte comparison; reuse the `messages` catalogue, never inline a string |
| R6 | §9.2 database read per request degrades latency | Low | Medium | 60s `checkedAt` cache; load-test in Phase 5; `sessionVersion` as the cheaper long-term answer |
| R7 | CSRF plumbing leaks into the client, forcing login-form changes | Medium | Medium | Spike (a) in Phase 1 answers this before any real code is written |
| R8 | Demo-mode redirect loop returns under the new cookie name | Medium | Low | Explicit test; keep the `proxy.ts` comment accurate |
| R9 | **Scope collision** with the in-flight Supabase/Firebase migration (`PROJECT-WIDE-FIREBASE-TO-SUPABASE-MIGRATION-PLAN.md`, untracked `src/server/storage/`, modified `src/helpers/access.ts`) | High | High | The brief says keep them separate. Do not run both in one branch or release. **`src/helpers/access.ts` is already modified on `backend` — settle that first** |
| R10 | No existing test suite; a regression ships unseen | High | High | Phase 1 builds the harness **before** Phase 2 touches anything |
| R11 | `AUTH_SECRET` committed via the tracked `.env` | **Low** (revised) | **Critical** | Put it in the untracked `.env.local` (§8). The tracked `.env` is empty, so this is a foot-gun, not a live leak |
| R12 | The `userType` enum rejects an unexpected stored value on a later save | Low | Medium | Read-only audit in Phase 5 before the enum lands |
| R13 | **`next@16.4.0` has 2 CRITICAL + 1 HIGH advisories**, fixed in 16.4.1 (latest 16.4.2). `next/image` is used in 8 files, so the SVG RCE path is live | **Certain** (present now) | **Critical** | Patch Next on its OWN branch, before or alongside Phase 2 — do not fold it into the auth migration. Unrelated to `next-auth`, which has no advisories. See §15.1 |

### 12.2 Rollback

**Primary — environment flip, no deploy.** `AUTH_PROVIDER=jose|nextauth` selects the implementation
inside `session.ts`; both paths ship together through Phases 4–7. Rollback is one variable plus a pm2
restart. `signSession` and the `jose` verifier stay present until Phase 8, so the old path is whole,
not a stub.

Cost: users who logged in under NextAuth hold a cookie the jose path cannot read, so they re-log in
once. The bridge is one-directional by design (new code reads old cookies; old code cannot read new
ones). Accepted — rollback is rare, re-login is cheap, and the alternative is dual-minting both cookie
formats, which doubles the attack surface for no real gain.

**Secondary — revert the release.** Phases 2 and 3 are behaviour-neutral, so `git revert` of the Phase 4
commit returns to a tested state. Keep Phase 4 as one reviewable commit touching only the files in §5.2.

**Tertiary — abandon.** Before Phase 8, `next-auth` is additive: delete the new files, drop the
dependency, remove the flag. The facade from Phase 2 is a genuine improvement and should be kept either way.

**Rollback triggers** (any one, during the Phase 7 watch): login success rate drops below baseline; 401
or 403 rates rise on routes whose policy did not change; any unauthorized-access report; p95 latency on
authenticated routes up more than 20%; any `/api/auth/*` 5xx.

**Point of no return: Phase 8.** Once `jose` and `jwt_secret` are gone, rollback means a code deploy.
Hold Phase 8 until at least one full release cycle has passed clean.

---

## 13. Requirement coverage

| # | Requirement | Where | How |
|---|---|---|---|
| 1 | Keep MongoDB Atlas + Mongoose | §4.2, §7 | No adapter; `authorize()` uses the existing models; `mongo_url` untouched |
| 2 | Preserve users + bcrypt hashes | §4.2, §6.1 | `bcryptjs` retained, hashes verified in place; zero writes — only live cookies change |
| 3 | Credentials Provider | §1, §4 | Planned — **but the TL reference specifies `jose`; D-AUTH-1 must resolve this** |
| 4 | Preserve Admin/Employee roles + authorization | §3.4, §4.1, §10.3 | `userType` carried as a claim; `isAdminType`, `helpers/access.ts`, `resource-route.ts` all unchanged |
| 5 | Inspect login/logout/currentuser/session/proxy/zustand | §3.2, §3.6, §4.3 | Done; the client stays on `/api/users/currentuser` + zustand, not `SessionProvider` |
| 6 | Identify every affected API route | §3.1, §5.2 | **64 routes depend on auth; 0 need editing** — all reach it through `session.ts`. Only the 3 session-lifecycle routes plus `register` change |
| 7 | Preserve API response contracts | §4.2, §6.4, §10.1 | URLs, bodies, status codes and frozen message strings preserved; `/api/auth/*` added alongside |
| 8 | Fix the `userType` default | §9.1 | `default: "employee"` + `required` + `enum`, register whitelist, read-only audit |
| 9 | Inactive/deleted lose access | §9.2, §10.5 | `jwt`-callback revalidation with a 60s stamp — a deliberate improvement on today's 24h window |
| 10 | Server-side + document-level file ACL | §3.5, §4.1, §10.4 | `storage/authorize.ts` untouched; full module × role matrix tested |
| 11 | Safe migration + rollback | §11, §12 | 9 phases, flag-gated, env-flip rollback, defined triggers |
| 12 | Env vars + compatibility | §6, §8 | `AUTH_SECRET`, `AUTH_TRUST_HOST`; beta-pinning, cookie format, CSRF, proxy naming, Node runtime, Cache Components, tracked `.env` |

---

## 14. What is needed to start

1. **D-AUTH-1** (§1) — proceed with NextAuth, or stay on `jose`? If proceeding, what is the driver?
2. **D-AUTH-2** (§2) — v5 beta.32 with a written waiver, or v4.24.15?
3. Sign-off that §9.2 (stricter session freshness) is wanted.
4. `git rm --cached .env` before any new secret exists (§8).
5. Confirmation that the uncommitted `src/helpers/access.ts` change on `backend` and the Supabase work
   are settled first (R9).

Phase 1 is complete (§15). Phase 2 starts on approval.

---

## 15. Phase 1 results (executed 2026-10-23)

Scope delivered: regression harness + recorded baseline, version/security verification, and the
smallest-safe-approach decision. **No** NextAuth install, no auth code replaced, no production data
touched, no commit.

### 15.1 Version and security status (requirement 1 of the Phase 1 brief)

Re-verified against the npm registry and the OSV advisory database on 2026-10-23:

| Package | Version | Advisories |
|---|---|---|
| `next-auth` (beta) | 5.0.0-beta.32 | **none** |
| `next-auth` (latest) | 4.24.15 | **none** |
| `@auth/core` (pinned by beta.32) | 0.41.3 | **none** |
| `next` **(installed)** | **16.4.0** | **3 — two CRITICAL, one HIGH** |

`next-auth` is clean at both candidate versions, and beta.32 is still the `beta` tag (33 v5 betas
published; beta.1 was 2023-10-24, beta.32 on 2026-07-20 — no v5 final).

The installed **`next@16.4.0` is vulnerable** (latest is 16.4.2, all three fixed in **16.4.1**):

- `GHSA-2464-fhr4-w9xw` **CRITICAL** — unauthenticated RCE in the Image Optimization API via SVG.
  **Applies:** `next/image` is used in 8 files and `next.config.js` sets no `images` policy.
- `GHSA-673q-mjm6-r5xr` **CRITICAL** — unauthenticated RCE in `use cache` returning typed arrays.
  Unlikely to apply: no `use cache` in `src/`, `cacheComponents` not enabled.
- `GHSA-p3m5-59mp-jv5r` **HIGH** — DoS in App Router Server Actions.

`next dev` independently refuses to start once per invocation to print this and recommends
`next upgrade --agent=security`. Blueprint §4b anticipated exactly this ("then its patch release after
the 14 Oct 2026 security update"). **This is unrelated to the auth migration and should be patched on
its own branch** — see R13.

### 15.2 Smallest safe migration approach (requirement 2)

Confirmed by code inspection, not assumption: all 64 route handlers, the CRUD factory, the proxy and
the file-ACL matrix reach identity through the five exports of `src/server/auth/session.ts`, and
`grep -rn "jwt_secret"` has exactly two hits, both in that file.

**Smallest safe approach = replace that module's internals only** (§4.1), keeping every signature.
`requireUser(request)` keeps its now-unused parameter rather than editing 64 call sites (§6.3). Nine
files change in total (§5.2); `helpers/access.ts`, `storage/authorize.ts`, `resource-route.ts` and the
Zustand store are not among them — which is how requirements 3, 4 and 7 of the Phase 1 brief are met
structurally rather than by inspection of 64 diffs.

### 15.3 Baseline recorded

Harness: `tests/auth/` — see its README. **Zero new dependencies** (Node 24's built-in `fetch`;
`node:test`-compatible), chosen specifically so `package.json` / `package-lock.json` stay untouched and
the in-flight Supabase Hybrid Storage work is preserved byte-for-byte (requirement 7).

Captured against the current `jose` build on a **local disposable database**
(`mongodb://127.0.0.1:27017/windzard_auth_baseline`), seeded with `.env.local` deliberately not loaded
so the shared Atlas cluster was unreachable:

| | |
|---|---|
| responses recorded | **63** |
| declared expectations matched | **63 / 63** |
| status distribution | 401 × 26, 200 × 27, 403 × 7, 400 × 3 |
| recorded but pending fixtures | 14 (listed in `snapshots/skipped.json`) |

Verified in the recording: the login cookie carries `httpOnly`, `sameSite=lax`, `maxAge=86400`,
`path=/` (`secure=false` only because `NODE_ENV=development`) — the blueprint §8.2 contract; logout
clears it with `maxAge=0`; `currentuser` never returns `password`; all seven employee refusals answer
`403 "You do not have permission to do this"`; and `A22` confirms `/api/auth/session` currently 401s
from the proxy, which is the §6.7 allowlist trap (R4) now pinned by a test.

Cookie **values are redacted to a length** — they are live bearer tokens and the snapshots are
committed.

### 15.4 The gate was proved, not just written

`compare.mjs` was validated both ways:

- self-comparison → **PASS** across all 63 cases;
- a candidate mutated with three realistic NextAuth regressions → **FAIL**, correctly reporting
  the ICPR wording drift (`"Invalid email or password"` → `"Invalid credentials"`), the security
  attribute drift (`sameSite lax → strict`) and the privilege escalation
  (`GET /api/job-applications` employee `403 → 200`) — while correctly treating the *planned* cookie
  rename (`token` → `authjs.session-token`, §6.2) as informational rather than a failure.

### 15.5 Not yet covered — Phase 2+ work

| Gap | Needs |
|---|---|
| `write` tier (mutating 200-expecting cases) | seeded fixture ids; the refusal half (401/403) is already captured, since those never reach a handler |
| `limit` tier (A10, A11, A13) | an isolated server process — the limiter is in-memory, 5/account and 20/IP per 15 min |
| `lifecycle` tier (A12, S1–S5) | the ability to change a user's `isActive`/`userType` mid-session; this is the requirement-6 work in §9.2 |
| Expired-token case (A19) | a fixture token minted with `jwt_secret` |
| Inactive-login case (A5) | a deactivated fixture user |
| File-ACL matrix (§10.4) as unit tests | `@/` path-alias resolution — currently exercised over HTTP via the signing route instead |

### 15.6 Harness defects found and fixed during Phase 1

Worth recording, because each would have produced a *silently wrong* baseline:

1. A failed login was cached as `null` and checked for truthiness, so it was retried for **every**
   matrix row, burning the account's 5-failure budget and turning the whole authenticated matrix into
   "no session" rather than a visible error.
2. Negative login cases pointed at `admin@demo.com`, poisoning the account the matrix depends on. They
   now use a reserved seeded account (`vijay.das@windzard.test`).
3. The safety preflight reported the database from `.env.local` rather than the one the server was
   actually started with. It now takes `--server-db`, and the fallback is the Atlas URL — so omitting
   it **fails safe** by refusing every mutating tier.

The first capture attempt was invalidated by (1) and (2) and was re-run from a restarted server.

---

## 16. Phase 2 results (executed 2026-10-23)

Delivered: the Next.js security patch, the facade refactor behind a provider seam, the approved
dependency pinned, and the baseline re-verified after each step. **Nothing is wired to NextAuth yet** —
`AUTH_PROVIDER` defaults to `jose` and the `nextauth` provider does not exist. No commit, no deploy, no
production data touched.

### 16.1 Next.js security patch — done

`next` **16.4.0 → 16.4.2** (`npm install next@16.4.2`).

| Check | Result |
|---|---|
| Installed version | 16.4.2 |
| OSV advisories for `next@16.4.2` | **0 — all three cleared** (GHSA-2464-fhr4-w9xw, GHSA-673q-mjm6-r5xr, GHSA-p3m5-59mp-jv5r) |
| `next dev` security notice | gone — the server now starts on the first invocation |
| Supabase Hybrid Storage work | **intact** — 41 `@supabase` lockfile entries before and after, `@supabase/supabase-js@2.118.0` still installed, `package.json` entry unchanged |
| Baseline after patching | **63 / 63 PASS**, no drift |

`package.json` diff is two lines: the pre-existing `@supabase/supabase-js` entry (not ours) and
`"next": "^16.4.0"` → `"^16.4.2"`. R13 is closed.

### 16.2 Dependency pinned as approved

```json
"next-auth": "5.0.0-beta.32"
```

Installed with `--save-exact`: **no `^`, no `~`**, per §2.1 condition 1. Resolved versions:
`next-auth@5.0.0-beta.32`, `@auth/core@0.41.3` (pinned transitively), against `next@16.4.2` and
`react@19.3.0` — **no peer conflicts**. Both are advisory-clean (re-verified post-install).

The package is **installed but unreferenced**: nothing in `src/` imports it yet. That is deliberate —
it keeps Phase 2's "zero behaviour change" exit criterion true and verifiable (§16.4).

### 16.3 The facade refactor

| File | Change |
|---|---|
| `src/server/auth/provider.ts` | **new** — the seam: `Session` and `WithCookies` types, the `SessionProvider` contract, the registry, and the `AUTH_PROVIDER` switch |
| `src/server/auth/providers/jose.ts` | **new** — today's `jose` implementation, moved verbatim (HS256, `jwt_secret`, `sub` + `userType`, 24h, legacy `_id` fallback). This is the rollback target |
| `src/server/auth/session.ts` | **rewritten as a facade** — all 10 exports preserved, crypto delegated to the provider |

All **10** exported symbols keep their names, signatures and behaviour, across **33** importing files:
`HttpError` (23 uses), `requireUser` (19), `isAdminType` (12), `requireAdmin` (9), `Session` (6),
`readSession` (4), `cookieOptions` (2), `TOKEN_COOKIE` (2), `signSession` (1), `SESSION_SECONDS` (1).
No route handler, `helpers/access.ts`, `storage/authorize.ts`, `crud/resource-route.ts`, service or
Zustand store was edited.

Two deliberate design points:

- `TOKEN_COOKIE` and `SESSION_SECONDS` are now **re-exported from the active provider** rather than
  redefined, so the login and logout routes follow the provider when the cookie name changes in
  Phase 4 (§6.2) instead of hardcoding `token`.
- `cookieOptions` stays **provider-independent**. Those attributes are the blueprint §8.2 security
  contract, and the baseline asserts them on every login and logout response; they must not vary by
  provider.

`signSession` was **not** generalised to cover NextAuth's cookie-issuing flow. Phase 4 adds that
sibling member when the second implementation exists — inventing the abstraction now is how the wrong
one gets locked in.

### 16.4 Verification

`npx tsc --noEmit` → **clean**.

Baseline re-captured and compared after every step, each against the Phase 1 recording:

| Step | Result |
|---|---|
| After the Next 16.4.2 patch | **63 / 63 PASS**, no drift |
| After the facade refactor | **63 / 63 PASS**, no drift |
| After installing `next-auth` | **63 / 63 PASS**, no drift |

Same distribution throughout: 401 × 26, 200 × 27, 403 × 7, 400 × 3. Phase 2's exit criterion — *full
suite green with zero behaviour change* — is met, and independently shippable.

**The rollback seam was tested, not assumed.** With `AUTH_PROVIDER=nextauth` set before that provider
exists, `GET /api/users` answers **500**: no silent fallback to `jose`, and no silent "everyone is
logged out". Next loads route modules lazily, so this is a first-use throw rather than a startup exit —
but the proxy imports the facade too, so no authenticated request is served at all. Loud and
fail-closed.

### 16.5 Requirement check for this phase

| Requirement | Status |
|---|---|
| Preserve existing users | **untouched** — no user document read or written outside the local scratch database |
| Preserve bcrypt hashes | **untouched** — `bcryptjs` not modified; the facade does not touch password handling |
| Preserve Admin/Employee roles | **unchanged** — `isAdminType` is still `userType === "employer"`, asserted by the 7 recorded 403s |
| Preserve API contracts | **verified** — 63/63 byte-for-byte, messages included |
| Preserve Supabase changes | **verified** — see §16.1 |
| `AUTH_SECRET` in `.env.local` only | **not yet created** — Phase 3 needs it; it goes in the untracked `.env.local` (§8). The tracked `.env` is still 0 bytes |

### 16.6 Phase 3 is next and needs approval

Phase 3 wires NextAuth with the flag still defaulting to `jose`: `auth.config.ts`, `auth.ts`,
`server/auth/credentials.ts`, `app/api/auth/[...nextauth]/route.ts`, the `next-auth.d.ts` augmentation,
a `nextauth` entry in the provider registry, `/api/auth/*` added to the `PUBLIC` allowlist in
`helpers/access.ts`, and `AUTH_SECRET` + `AUTH_TRUST_HOST` in `.env.local`.

Note for Phase 3: `helpers/access.ts` has **uncommitted changes from the Supabase work** (R9). That
edit and this one both touch the allowlist, so settle the Supabase change first or the two will
conflict.

---

## 17. Phase 3 results (executed 2026-10-23)

NextAuth is wired and reachable but **not authoritative**: `AUTH_PROVIDER=jose`, so the session facade
still reads the jose cookie and ignores anything NextAuth issues. No commit, no deploy, no production
or shared Atlas data touched.

### 17.1 Files created

| File | Role |
|---|---|
| `src/auth.config.ts` | Shared, **database-free** config: `trustHost`, `pages.signIn: "/login"`, `session.strategy: "jwt"` + `maxAge` 86400, explicit cookie attributes, and the `jwt`/`session` callbacks that carry `userType` and project `_id` |
| `src/auth.ts` | Full instance (`handlers`, `auth`, `signIn`, `signOut`) with the Credentials provider. The only instance that can reach Mongoose/bcrypt |
| `src/server/auth/credentials.ts` | `authorizeCredentials` — the existing login logic moved, not rewritten, plus typed `CredentialsSignin` subclasses and the rate limiter |
| `src/app/api/auth/[...nextauth]/route.ts` | `export const { GET, POST } = handlers` |
| `src/types/next-auth.d.ts` | Module augmentation putting `_id` and `userType` on `Session`/`User`/`JWT` |
| `src/server/auth/providers/nextauth.ts` | The read-path provider, built from `authConfig` **only** |

Modified: `src/server/auth/provider.ts` (registry entry) and `src/helpers/access.ts` (allowlist, §17.3).

**Why two NextAuth instances.** Reading a session verifies the JWT and runs the callbacks; it never
needs the provider's `authorize`. If the facade imported `src/auth.ts`, Mongoose and bcryptjs would be
pulled into every module that reads a session — including `proxy.ts`, which runs on every request. So
`providers/nextauth.ts` builds its own instance from the config alone. Both read the same cookie with
the same `AUTH_SECRET`, so they agree on what a valid session is. This is NextAuth's documented split.

### 17.2 Verification

| Check | Result |
|---|---|
| `npx tsc --noEmit` | **clean** |
| `npx next build` | **compiled successfully in 8.3s**, no errors or warnings; `/api/auth/[...nextauth]` registered as a dynamic route; Proxy built |
| 63 regression tests | **PASS** — 62 byte-identical, **1 declared change** (§17.4) |
| Protected routes still protected | `/api/users`, `/api/tasks`, `/api/attendance` → 401 anonymous; the 7 employee-403 rows unchanged |
| `.env.local` untracked, `.env` still 0 bytes | **confirmed** — git reports no env file as changed |

### 17.3 The `access.ts` allowlist change — additive only

The working-tree diff was inspected before editing. The Supabase Hybrid Storage change adds exactly
two things, **both preserved verbatim**:

1. `{ method: "POST", path: "/api/files/application-upload" }` in `PUBLIC`, with its comment;
2. `"/api/files"` appended to `EMPLOYEE_WRITE`, with its expanded comment.

Added, in its own commented block at the end of `PUBLIC`:

```ts
{ method: "GET",  path: "/api/auth", prefix: true },
{ method: "POST", path: "/api/auth", prefix: true },
```

Only GET and POST — all NextAuth uses. PUT/PATCH/DELETE under `/api/auth` stay gated. Nothing else in
the app lives under `/api/auth`, so this grants reachability to the NextAuth handler and nothing more.
No existing line was reordered, reworded or removed.

### 17.4 The one approved behaviour change

`A22` — `GET /api/auth/session`: **401 → 200**, declared in `ALLOWED_DRIFT` in `tests/auth/compare.mjs`.
This is the case written in Phase 1 precisely to catch R4 (forgetting the allowlist kills login), and
its expectation was always going to flip here.

Checked rather than assumed, because "a public endpoint now sets cookies" deserves it: the response
body is `null` and the two cookies are `authjs.csrf-token` and `authjs.callback-url` — both `httpOnly`,
`SameSite=Lax`, `Path=/`. **No session token is issued and no identity is granted.** NextAuth sets
these on first contact so the credentials callback has a CSRF token.

A blueprint §11 ledger entry still needs writing for this; the `ALLOWED_DRIFT` entry currently
references this section.

### 17.5 Two Phase 4 unknowns closed early

**The rate limiter reaches NextAuth's own endpoint.** Allowlisting `/api/auth/*` makes
`callback/credentials` publicly reachable, which without a limiter would be an unthrottled
credential-testing oracle beside the throttled `/api/users/login`. The limiter therefore lives in
`authorizeCredentials`, the chokepoint both paths share. Verified over HTTP against the real endpoint
with a valid CSRF token: attempts 1–5 returned `invalid_credentials`, attempts 6–7 returned
`rate_limited` — exactly `LOGIN_LIMITS.perAccount = 5`.

**Typed error codes survive to the caller.** The same probe shows `code=invalid_credentials` and
`code=rate_limited` arriving at the caller. This was Phase 1 spike item (c) and the main §6.4 risk —
NextAuth collapsing credential failures into one generic error would have merged the 401 "Invalid email
or password" and the 403 "User is inactive , please contact admin" that ICPR freezes separately. The
mechanism works, so Phase 4 can map codes to the exact frozen messages and statuses.

In Phase 4, `/api/users/login`'s own limiter check is removed so a single failure is counted once.
Until then the route keeps its check and the one in `authorizeCredentials` is never reached by the
route's traffic.

### 17.6 Fail-closed behaviour verified

With `AUTH_PROVIDER=nextauth` forced on (Phase 3 has no issue path yet):

| Probe | Result |
|---|---|
| anonymous `GET /api/users` | **401** `"Please log in to continue"` — the NextAuth read path returns null and fails closed. Not 500, not a bypass |
| `POST /api/users/login` | **500** `"Login failed. Please try again."` — `signSession` throws by design; no session issued, no raw error text leaked |

So a premature flip of the flag degrades to "nobody can sign in", never to "anyone gets in".

### 17.7 Blockers before Phase 4

1. **R9 — `src/helpers/access.ts` now carries two uncommitted changes**: the Supabase one and this
   allowlist block. Both are in the working tree, unseparated. Land the Supabase change first, or the
   two will have to be untangled by hand at commit time. **This is the one real blocker.**
2. **`signSession` has no NextAuth implementation.** Phase 4 must give `SessionProvider` a sibling
   member for the cookie-issuing flow and wire `/api/users/login` to
   `signIn("credentials", { redirect: false })`. Confirm that `signIn` sets the cookie when called from
   a route handler in beta.32; the fallback is `@auth/core`'s `encode()`.
3. **The legacy-jose bridge is not written** (§6.1). Without it, the Phase 4 flip logs every signed-in
   user out. It is read-only and deletable in Phase 8.
4. **Double-counted rate-limit failures** until the login route's own check is removed (§17.5).
5. **Phase 5 will break the database-free `auth.config.ts`.** The §9.2 freshness re-check belongs in
   the `jwt` callback, which lives in that file — and a database read there would land in `proxy.ts`'s
   import graph, the exact thing the two-instance split avoids. Decide in Phase 4 whether the
   freshness check goes in the `jwt` callback, in the facade's `requireUser`, or behind a
   `sessionVersion` claim. **Do not let this get decided by accident.**
6. **Demo mode** still needs its `proxy.ts` rule re-expressed for the new cookie name before the flip
   (§6.7), or the demo build can redirect-loop.

---

## 18. Migration complete (2026-10-23) — Phases 4–8

Custom JWT authentication is **removed**. NextAuth is the only authentication path. No dual auth, no
`AUTH_PROVIDER` switch. Not committed, not deployed; only the local disposable database was written to.

### 18.1 Final state

| Concern | Implementation |
|---|---|
| Library | `next-auth@5.0.0-beta.32` (exact pin) + `@auth/core@0.41.3` |
| Session | NextAuth JWE JWT, cookie `authjs.session-token` (`__Secure-` prefixed in production), `httpOnly`, `SameSite=lax`, `Path=/`, `Max-Age=86400`, `secure` in production |
| Credential check | `src/server/auth/credentials.ts` — the original lookup, bcrypt compare and `isActive` gate, moved not rewritten. Shared by `/api/users/login` and `/api/auth/callback/credentials` |
| `requireUser` / `requireAdmin` | `src/server/auth/session.ts`, on `auth()` |
| Login / logout | Same URLs and contracts; `signIn`/`signOut` underneath |
| File authorization | `src/server/storage/authorize.ts` unchanged, now fed the NextAuth-derived `Session` |
| `jose` | **removed** from `package.json` and `src/` |

### 18.2 Removed

`src/server/auth/providers/jose.ts`, `src/server/auth/providers/nextauth.ts`,
`src/server/auth/provider.ts` (the switch), the `jose` dependency, the `AUTH_PROVIDER` variable, and
the `signSession` / `TOKEN_COOKIE` / `cookieOptions` / `SESSION_SECONDS` exports with their two call
sites. `grep -rn "from \"jose\"\|jwt_secret\|AUTH_PROVIDER" src` is clean.

`jwt_secret` is still in `.env.local` but no longer read by any code — safe to delete when the TL
chooses to rotate.

### 18.3 Requirements 6 — the two security fixes

**Unsafe admin default.** `src/models/User.ts` `userType` is now `required`, `enum: ["employer",
"employee"]`, default **`"employee"`**. The admin-create and admin-update branches of
`/api/users/register` pin `userType`/`isAdmin` to a known value instead of spreading the body, because
`findByIdAndUpdate` does not run schema validators. Existing documents are untouched — a Mongoose
default applies only on creation.

**Inactive / deleted users.** Every session read now confirms the account against the database, cached
60s per user (`FRESHNESS_MS`), replacing a ≤24h stale window that only two routes closed. `userType` is
re-read too, so role changes apply without re-login. Deactivating, deleting or re-roling a user through
the API drops that user's cache entry immediately (`forgetAccountFreshness`), so an admin revoking
access sees it take effect at once rather than within the window. The check **fails closed**: if the
account state cannot be confirmed, the session does not count.

### 18.4 Test results

| Suite | Result |
|---|---|
| `npx tsc --noEmit` | **clean** |
| `npx next build` | **compiled successfully in 13.0s**, no errors or warnings |
| 63-case HTTP regression | **PASS** — 62 byte-identical, 1 declared (`A22`, §17.4) |
| `verify-identity.mjs` | **18 / 18 PASS** (idempotent — verified on a second consecutive run) |
| `file-acl.test.mjs` | **15 / 15 PASS** — 9 modules × 4 roles, plus delete and upload rules |

Notable passes: inactive account → 403 with the exact frozen wording; deactivate / delete mid-session →
401 on every route; demote → 403 and promote → 200 without re-login; employee cannot escalate itself
through `PUT /api/users/register`; admin-created user without `userType` is an employee and is refused
by admin-only routes; 6th failed login → 429 with `Retry-After: 900`.

### 18.5 Defects found and fixed during this phase

1. **Logout stopped removing the cookie.** `signOut()` only clears a session it can validate, so the
   caller that most needs clearing — the one holding an expired cookie, which is exactly why
   `LayoutProvider` calls logout — kept its dead cookie. The route now clears unconditionally. Next's
   cookie serializer also drops `Max-Age` when it is `0`, which left an empty-valued cookie surviving
   until browser close; an explicit past `expires` is sent alongside.
2. **The comparator compared the wrong cookie.** It took `cookies[0]`, which was the only cookie under
   jose but is `authjs.callback-url` under NextAuth — reporting a lost `Max-Age=86400` that had not
   been lost. It now selects the session cookie by name and compares lifetime by **meaning**
   (`cleared` / `persistent:86400s`) rather than by which attribute encoded it.
3. **Two false failures in `verify-identity.mjs`** from assuming an HTTP probe could tell "denied" from
   "permitted but absent" at `/api/files/sign`. It cannot — see the note in `tests/auth/README.md`.
   The matrix moved to a unit test; the HTTP cases now assert what HTTP can actually show.
4. **A vacuous assertion.** The `Retry-After` check ran against a fresh request that was never rate
   limited, so it passed on a 401. It now asserts against the actual 429.
5. **A non-idempotent negative case.** `V1` used the shared probe account, so a second run inside the
   limiter's 15-minute window answered 429. Each negative case now creates its own account.

### 18.6 Remaining issues

| # | Issue | Severity |
|---|---|---|
| 1 | **All existing sessions are invalidated.** NextAuth's JWE cookie cannot be read by the old code and vice versa, and the TL directed that legacy cookie handling be removed, so no bridge was built. Everyone signs in once after deploy. | Expected, needs a comms note |
| 2 | **`src/helpers/access.ts` carries two uncommitted changes** — the Supabase one and the `/api/auth/*` allowlist. Still unseparated, as instructed. | Blocker at commit time |
| 3 | **Demo mode untested end to end.** The `proxy.ts` logic is cookie-name agnostic (it calls `readSession`), and its comments were updated, but no demo build was exercised. | Test before release |
| 4 | **A session read now costs a database read** (≤1 per user per minute), including in `proxy.ts`. Lazily imported, but it is a real change to the hot path. Worth a load test; `sessionVersion` is the cheaper long-term answer (§9.2). | Perf, unmeasured |
| 5 | **`write`-tier rows are left behind.** `verify-identity.mjs` creates users per run and does not clean up. Harmless on a disposable database; do not point it at anything else. | Housekeeping |
| 6 | **Blueprint annotations outstanding** — §4b's auth row still names `jose`, and the `A22` drift and the two §9 behaviour changes need §11 ledger entries. | Documentation |
| 7 | **`jwt_secret` still present** in `.env.local`, unused. Rotate and delete. | Housekeeping |
