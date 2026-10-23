# Windzard HRMS — Old vs New: Improvements, Bug Reduction & Advantages

| | |
|---|---|
| **Prepared** | 2026-10-23 |
| **Audience** | Technical Lead review |
| **OLD** | commit `12cbf19`, Next.js 14.0.2, 54 `route.js` files, 181 `.js` files under `src/` |
| **NEW** | working tree on branch `backend`, Next.js 16.4.0, 60 `route.ts` files, 341 `.ts`/`.tsx` source files |
| **Evidence base** | [API-COMPARISON-REPORT.md](API-COMPARISON-REPORT.md) · [API-FAILURE-REASONS.md](API-FAILURE-REASONS.md) · [api-comparison.json](api-comparison.json) · the TL Blueprint (`blueprints/2026-10-11-hrms-modernisation/`) · both source trees |
| **Scope of evidence** | API behaviour measured OLD vs NEW on identical seeded data. **No UI, load, penetration or browser testing is covered by these measurements.** |

> **How to read the numbers in this report.** Two different things are counted, and they must not be
> added together or confused:
>
> - **The historical parity measurement** — what the two versions answered when placed side by side:
>   **22 PASS · 30 FAIL · 8 NEW · 2 REMOVED**. This figure is frozen and is never revised. A "FAIL"
>   means only *"OLD and NEW answered differently"*, not *"something is broken"*.
> - **The current disposition** — what, of those differences, is still outstanding today after the
>   TL rulings and the subsequent code fixes.
>
> Every figure below was read from the three parity reports as they stand on 2026-10-23, not assumed.

---

## 1 · Executive Summary

### Why the HRMS was modernized

The original application was built quickly and worked, but three structural problems made it
expensive and risky to keep running:

1. **It had no enforced access control.** A helper named `validateJWT` existed and was referenced by
   40 of the 54 route files, which gives the appearance of protection. It is not protection. The
   helper catches its own errors and returns `undefined`, and the routes call it without `await` and
   without checking what it returns — for example `src/app/api/states/[stateId]/route.js` calls
   `validateJWT(request);` on its own line and then deletes the record regardless. Measured against
   the running old application, anonymous callers could **read and delete real records** on every
   resource tested.
2. **Every route was a copy.** Nine master-data resources repeated the same forty lines, each copy
   carrying its own defects — `params` read synchronously, raw database errors returned to the
   caller, and no input validation anywhere.
3. **The stack was ageing and untyped.** 181 JavaScript files under `src/`, Redux plus Ant Design plus axios, and
   no type checking across a data model of 21 collections.

### Overall improvements

| Area | Outcome |
|---|---|
| Access control | Authentication and authorization are now enforced on every route, and were measured enforcing |
| Code structure | Nine duplicated CRUD implementations replaced by one shared builder used by 38 route files |
| Type safety | 341 TypeScript files; 2 JavaScript files remain (`src/helpers/fileUploadHandling.js`, `src/utils/firebaseConfig.js`) |
| Input validation | Zod schemas on every write path, where the old app had none |
| Error handling | Raw MongoDB error text is no longer returned to callers; the detail is logged server-side |
| Data exposure | Employees now see only their own payslips, letters and internships |
| Capability | 8 endpoints exist only in the new application; 2 old endpoints were dropped |

### Verified API parity results

The two applications were built and run side by side on their own ports, each against its own
throwaway database seeded from one identical 175-document seed, and sent identical requests.

**Historical measurement (frozen):** **22 PASS · 30 FAIL · 8 NEW · 2 REMOVED**, from **10** cross-cutting
causes as recorded at the time of measurement (12 are on the register today, after the two
missing-slug residuals were separated out of D-17). No endpoint failed on its own logic — every FAIL inherited a difference from
shared code.

### Historical measurements vs current dispositions

The 30 differing endpoints have since been ruled on and, where appropriate, fixed. Current
disposition, read from `api-comparison.json` on 2026-10-23:

| Disposition | Endpoints |
|---|---|
| **ACCEPTED** — approved intentional deviations, no action | **24** |
| **RESOLVED in code** — legacy behaviour restored and verified | **4** |
| **OPEN** — still to decide | **1** |
| **PENDING a TL decision** | **1** |
| *Total (unchanged historical FAIL count)* | *30* |

At the level of **causes** rather than endpoints, the 12 recorded deviations now stand as:

| Status | Causes |
|---|---|
| ACCEPTED (6) | D-22, D-23, D-25, D-9, D-empty-ref, D-register-status |
| RESOLVED in code (4) | D-17, D-7.2, D-partial, D-17-residual-a |
| PENDING a decision (1) | D-29 |
| OPEN (1) | D-17-residual-b |

**The headline is not "30 bugs were found."** It is that 30 endpoints answered differently, that
every difference was traced to one of 12 shared causes, that 24 of those endpoint-level differences
were judged to be the new application behaving *better*, and that the four causes worth restoring
were restored and re-measured against the running old application.

---

## 2 · OLD vs NEW Comparison

### 2.1 Framework and technology stack

| | OLD (`12cbf19`) | NEW (branch `backend`) |
|---|---|---|
| Framework | Next.js 14.0.2 | Next.js 16.4.0 |
| React | 18.2.0 | 19.3.0 |
| Language | JavaScript (181 `.js` under `src/`; `jsconfig.json`) | TypeScript (341 `.ts`/`.tsx`; `tsconfig.json`) |
| UI library | Ant Design 5 | Tailwind CSS v4 + Base UI + shadcn components |
| Server state | TanStack Query 5 *(present but alongside Redux)* | TanStack Query 5 |
| Client state | Redux Toolkit + react-redux | Zustand (UI state only) |
| HTTP client | axios | native `fetch` wrapper |
| Validation | none | Zod 4.6.6 |
| Auth tokens | `jsonwebtoken` | `jose` (Web Crypto) |
| Id generation | `uuid` package | built-in `crypto.randomUUID()` |
| Database | Mongoose 7.5.1 | Mongoose 7.5.1 *(unchanged)* |

### 2.2 Architecture and maintainability

**OLD.** One file per route, written out in full each time. `src/app/api/states/route.js` is 64
lines, and eight sibling resources repeat the same shape. A fix applied to one copy did not reach
the other eight.

**NEW.** A single shared CRUD builder, `src/server/crud/resource-route.ts` (374 lines), supplies the
GET/POST/PUT handlers; each resource contributes only a small configuration object naming its model,
schema, messages, populate rules and ownership policy. **38 route files** are built from it. A
correctness fix now lands in one place for every resource at once — which is exactly how D-22, D-23,
D-7.2 and D-partial were each closed with a change to one or two files.

Server concerns are separated into `src/server/auth`, `src/server/crud`, `src/server/http` and
`src/server/services`, rather than being inlined into route files.

### 2.3 UI and user experience

The new front end is a Tailwind v4 and Base UI build replacing Ant Design, with forms on TanStack
Form validated by shared Zod field rules (`src/fields/kinds.ts`). Two user-visible corrections worth
naming, both from the behaviour ledger:

- Letters printed **"Rs.NaN/-"** whenever any one earnings component was missing — which was every
  user in the data, because the old code summed `Number()` of each stored string and one missing
  part poisoned the total. Missing parts now count as zero (`src/features/letters/lib.ts`).
- Missing dates printed as `NaN-NaN-NaN` or `1970-01-01`; they now print `-`.

*These are code-level corrections. No UI or usability testing was performed, and none is claimed.*

### 2.4 API design and validation

| | OLD | NEW |
|---|---|---|
| Request validation | none — the body went straight to Mongoose | Zod schema per resource, before any database call |
| Unknown keys | silently dropped by Mongoose | stripped by Zod |
| Response envelope | `{message, data}` | **identical, preserved deliberately** |
| Message strings | — | carried over byte for byte, typos and double spaces included |

The contract-freeze discipline is visible in the code: the leave-request list still answers
`"All Client Fetched Successfully"`, and deleting a payslip still answers
`"Payslip Request deleted successfully"`, because those are the strings the old API returned.

### 2.5 Authentication and authorization

| | OLD | NEW |
|---|---|---|
| Enforcement | none in practice — see §1 | `requireUser` / `requireAdmin` on every route |
| Measured anonymous `GET /api/users/allusers` | **200, 10 user records** | **401** |
| Measured anonymous `DELETE /api/states/{id}` | **200 — record deleted** | **401** |
| Employee on an admin-only route | allowed | **403** |
| Cookie flags | no `secure`, `sameSite` or `maxAge` | all three set; `httpOnly`, 24-hour `maxAge` |
| Login rate limiting | none | per-IP (20) and per-account (5), 15-minute window |
| Privilege escalation | anonymous `PUT /api/users/register` could set `isAdmin: true` | **401** |

### 2.6 Database access

Both versions use Mongoose 7 against MongoDB. What changed is everything around the query:
ownership filters applied before the query runs, a safe `.select()` projection from `?fields=`,
escaped literal search terms instead of raw user input interpolated into `$regex` (a ReDoS
exposure in the old app), and explicit default sort orders where the old code relied on MongoDB's
natural order.

> **Planned, not implemented.** The Blueprint (§6.4, §10) designs a PostgreSQL adapter and a
> MongoDB → PostgreSQL migration. **The current tree does not contain it** — there is no Prisma
> dependency and the data layer is Mongoose throughout. This report makes no claim about it.

### 2.7 Error handling

**OLD.** A single `catch` per route returning `error.message` with a status of 500 — or, on the
register route, 403 for everything. That text was the raw driver error, naming internal models:
`Cast to ObjectId failed for value "not-an-id" … for model "Holiday"`.

**NEW.** Errors are mapped to a small set of safe messages (`src/server/http/messages.ts`) and the
detail is written to the server log instead. Status codes were made meaningful: 400 for a malformed
id, 404 for a missing record, 401 unauthenticated, 403 forbidden.

### 2.8 Performance-related architectural improvements

Stated as *architectural* changes only. **No benchmarks were run and no performance numbers are
claimed anywhere in this report.**

- Letter forms fetch the one selected employee via `GET /api/users/{id}` instead of downloading the
  entire user list and scanning it client-side.
- `?fields=` lets option pickers request two columns instead of every column.
- Paging is opt-in per request, so list screens can page while option pickers read whole lists.
- Nested `populate` resolves referenced Designation and Work Location names in the same query the
  letter already makes, instead of leaving the letter to fetch or print blanks.

### 2.9 Testing and extensibility

**Extensibility** improved materially: a new resource is a configuration object, not a new copy of a
route; shared Zod helpers make validation consistent; and the 8 new-only endpoints (jobs, job
applications, letter templates and snapshots, public job view, change password) were added on top of
the same builder.

**Testing is a genuine gap and is reported as one.** There is **no automated test suite in the
repository** — no Jest, Vitest, Playwright or Cypress dependency, no test configuration and no
`*.test.*` or `*.spec.*` files. All verification described in this report was performed with
purpose-built comparison harnesses run against isolated builds and throwaway databases, which is
strong evidence for the behaviours they exercised and **no evidence at all for anything they did
not**. Building a committed regression suite remains outstanding.

---

## 3 · Bugs Reduced or Fixed

Verification evidence refers to the parity reports; the measurement figures are those recorded
there. "Verified" below means *measured OLD vs NEW on identical data*, not *proven correct in
production*.

| # | OLD HRMS problem | NEW HRMS behavior | Fix / improvement made | Practical advantage | Verification evidence | Status |
|---|---|---|---|---|---|---|
| 1 | **No enforced authentication.** `validateJWT` swallowed its own errors and the routes ignored its return value; anonymous callers read and deleted real records | Anonymous requests are refused on every route | `requireUser` / `requireAdmin` in `src/server/auth/session.ts`, applied by the shared route builder | Employee, payroll and bank data is no longer world-readable; records cannot be deleted by strangers | Measured live: anonymous `GET /api/users/allusers` OLD **200, 10 records** → NEW **401**; anonymous `DELETE` OLD **200, deleted** → NEW **401** (API-COMPARISON-REPORT §5, §7) | ✅ Verified |
| 2 | **Anonymous privilege escalation.** `PUT /api/users/register` with no cookie could set `userType: "employer"`, `isAdmin: true` | Refused before reaching the handler | Session required on the register route | An outsider can no longer make themselves an administrator | Reproduced on the old side (**200**, account escalated) and blocked on the new side (**401**, row unchanged) — API-COMPARISON-REPORT §5 | ✅ Verified |
| 3 | **Plaintext passwords.** `POST /api/users/allusers` stored and echoed passwords in clear | Endpoint removed | Removed from the API surface | Removes a credential-disclosure path entirely | API-COMPARISON-REPORT §7 item 3 (ledger #4) | ✅ Verified |
| 4 | **Any employee could read everyone's payslips, letters and internships** | Employees see only their own rows | Owner scoping (`owner.field`) applied in the shared builder before the query | Salary, PAN and bank details stay with their owner | Measured: employee `GET /api/payslips` **2 rows (own)** vs admin **10**; letters **1** vs **4**; internships **0** vs **2**; no employee response carried `password`, `accountNumber`, `panNumber`, `aadhaar` or `bankName` | ✅ Verified |
| 5 | **Owner scoping bypass via partial updates** (a risk introduced when partial `PUT` was enabled) | An employee's partial `PUT` on another user's row is refused and the row is unchanged | Ownership is checked before validation and before the update | Partial bodies cannot be used to sidestep row ownership | D-partial verification run: **403**, row verified unchanged; own-row partial `PUT` succeeds with `approvalStatus` still not settable | ✅ Verified |
| 6 | **Raw database errors returned to callers**, naming internal models | Mapped, non-revealing messages; detail logged server-side | `failure()` in the shared builder; `messages.ts` | Internal schema names and driver internals are not disclosed | Malformed-id `DELETE`: OLD returns the raw `Cast to ObjectId … for model "Holiday"`, NEW returns `"Could not delete the record"` | ✅ Verified |
| 7 | **Missing-record handling** — update or delete of a valid but non-existent id answered **200**, as though it had worked | **404 "No record found"** | Shared builder returns 404 when `findByIdAndUpdate` / `findByIdAndDelete` finds nothing | Callers can distinguish "done" from "there was nothing to do"; silent no-ops stop looking like successes | D-22; TL-approved 2026-10-22; re-verified in every later run | ✅ Accepted Improvement |
| 8 | **Malformed ObjectId handling** — a malformed id reached Mongoose and surfaced as **500** with raw `CastError` text | **400** with a safe message | ObjectId format guard before the query | A client error is reported as a client error, and the driver text is not leaked | D-23; TL-approved 2026-10-22 | ✅ Accepted Improvement |
| 9 | **Malformed ObjectId on `PUT /api/users/register`** still answered **500** after D-23, because that route is hand-written | **400 `"An id is required"`** | Format guard added, placed *after* the ownership check so an employee still gets 403 and learns nothing about the id | Consistent behaviour across the whole API for the same bad input | D-register-status; focused run **31 PASS / 0 FAIL**; 404 / 403 / 401 / duplicate-400 all preserved; 0 raw-driver leaks across 15 inspected responses | ✅ Accepted Improvement |
| 10 | **Partial `PUT` compatibility** — a body carrying a subset of fields was rejected (`PUT /api/holidays {_id, reason}` → `"Date is required"`) where the old route accepted it | Partial bodies accepted; omitted fields keep their stored values | `PUT` validates a *partial* of the create schema; `POST` unchanged. A slug guard prevents an omitted name from writing `"undefined"` | Integrations and scripts that patch one field work again, without weakening per-field validation | D-partial; **49/49 OLD vs NEW** on throwaway databases, **33/33** schema tests | ✅ Verified (restored) |
| 11 | **Status slug normalization lost** — the old routes lower-cased `name` and re-derived `slug`; the new app stored what the form sent, so rows written by the two versions diverged | Legacy normalization restored exactly, quirks included | `write.create` / `write.update` hooks on the status resources; slug derived from the *untrimmed* body value, as the legacy route did | Rows created by either version sort and group together; the stats widget's Title-Case counting keeps working | D-17; **10/10** normalisation cases verified; second-pass matrix moved **58 PASS / 27 FAIL → 62 PASS / 23 FAIL**, with exactly the four stored-row cases flipping | ✅ Verified (restored) |
| 12 | **Slug wrongly required on create** — `POST /api/status` demanded a `slug` that the server overwrote a moment later; the old route generated it from the name | A body with a valid name and no slug is accepted and the slug is generated | `statusSchema.slug` made optional; the existing generator already handled it | Slug-less API clients work as they did before; the backend stays authoritative | D-17-residual-a; **45/45 OLD vs NEW**, **32/32** schema tests; stored rows identical on both sides including the `-zz-resa-pad-` replace-before-trim quirk | ✅ Verified (restored) |
| 13 | **Numeric-to-string compatibility lost** — Mongoose used to cast a number onto a String path with `String(n)`; Zod rejected it (`POST /api/clients {pincode: 600001}` → 400) | Numbers are cast to strings exactly as before | A single reusable `legacyNumber` preprocess (`src/lib/zod-legacy.ts`) converting **numbers and nothing else** — deliberately not `z.coerce.string()` | Non-UI clients and replayed recordings that post numbers work again, with `null`, booleans, objects and arrays still rejected | D-7.2; **38/38 OLD vs NEW**, **38/38** schema tests; nine payslip amounts byte-identical on both sides | ✅ Verified (restored) |
| 14 | **Registration validation and error handling** — one `catch` returned **403** for every failure, carrying raw text including `E11000 duplicate key … email_1` | Distinct, safe statuses: 400 / 401 / 403 / 404 | Explicit branches plus the id guard from row 9 | A caller can tell a duplicate email from a missing record from a permission problem | D-register-status; duplicate email → **400 "That email or mobile number is already in use"**, row unchanged | ✅ Accepted Improvement |
| 15 | **Self-registration produced a usable employer account** immediately | Lands deactivated as an employee; login answers 403 until an admin activates it | `isActive: false`, `activeStatus: "inactive"`, `userType: "employee"` on the anonymous branch | A stranger can request an account but not obtain access | D-9; stored row compared on both sides | ✅ Accepted Improvement |
| 16 | **Login revealed whether an email existed** — `"User not found"` vs `"Invalid password"` | One generic `401 "Invalid email or password"` | Generic message plus the rate limiter | Blocks account enumeration | D-29 — **the improvement is in place, but the Blueprint listed the old wording as "Keep", so it needs an explicit yes or a revert** | ⏳ Pending TL decision |
| 17 | **`experienceInName` always returned the constant `"Unknown"`** | Returns the real Experience name; `"Unknown"` only when there genuinely is none | Populated Experience read when building the row | Task lists show real data instead of a placeholder on every row | D-25; on identical data OLD returned `"Unknown"` on all 24 rows, NEW returns Freshers / Information Technology / Operations / Sales / Telecalling; all other fields identical | ✅ Accepted Improvement |
| 18 | **Empty reference crashed the request** — `POST /api/cities {state:""}` returned 500 from a BSON cast failure | Stored as `null`, request succeeds | Empty string normalised to `null` for reference fields | A cleared dropdown no longer produces a server error | D-empty-ref; this is the behaviour §7.2 specifies and the old app never achieved | ✅ Accepted Improvement |
| 19 | **ReDoS exposure** — user input interpolated straight into `$regex` | Escaped literal substring match | `literal()` in `src/features/resources/list-query.ts` | A crafted search term cannot stall the server | API-COMPARISON-REPORT §7 item 5 (ledger #16) | ✅ Verified |
| 20 | **Letters printed `Rs.NaN/-`** whenever any earnings component was missing — true for every user in the data | Missing components count as zero | `totalSalary()` / `letterAmount()` in `src/features/letters/lib.ts` | Offer and relieving letters print a real figure | Source-level fix (ledger #39); no runtime parity case covers printing | ✅ Verified (code) |
| 21 | **Deleting your own account was possible** | Refused with **400 "You cannot delete your own account"** | Explicit guard | Prevents an administrator locking themselves out | API-COMPARISON-REPORT §5 | ✅ Accepted Improvement |

---

## 4 · Security Improvements

### What was improved

| Improvement | Why the old behaviour was unacceptable |
|---|---|
| Authentication enforced on every route | The old guard was decorative: it caught its own errors, returned `undefined`, and was called without `await` or any check of its result. Anonymous reads **and deletes** succeeded against the running old app |
| Authorization split into user vs admin | The old app had no notion of who was allowed to do what |
| Owner scoping on payslips, letters, internships | Any authenticated employee could otherwise read every colleague's salary, PAN and bank details |
| Sensitive fields excluded from employee responses | `password`, `accountNumber`, `panNumber`, `aadhaar`, `bankName` verified absent |
| Plaintext-password endpoint removed | It stored and echoed credentials in clear |
| Cookie hardened (`httpOnly`, `secure`, `sameSite`, 24-hour `maxAge`) | The old cookie had none of these |
| Login rate limiting (per-IP 20, per-account 5, 15-minute window) | There was no limit at all |
| Raw database errors no longer returned | The old text named internal models and index names |
| Search input escaped before `$regex` | Raw interpolation is a ReDoS exposure |
| Self-registration lands deactivated | The old flow produced an immediately usable **employer** account |

### What remains unchanged, and why

- **Mongoose and MongoDB.** The data layer was deliberately not swapped as part of this work.
- **The response envelope and every message string.** Changing them would break clients for no
  security benefit; the contract freeze was followed.
- **`DELETE /{resource}/{malformed id}` still answers 500 on both sides.** The cast error is raised
  inside Mongoose rather than caught by a guard. This is recorded, not hidden, and aligning it is a
  separate decision.

### Why NEW behaviour was retained instead of restoring the insecure OLD behaviour

Several parity FAILs exist precisely *because* the new application refuses to reproduce an old
defect. Where that was the case, the TL ruling kept the new behaviour:

- **D-22 (404 instead of 200)** — answering 200 for an operation that did nothing is a correctness
  problem, not a contract to preserve.
- **D-23 and D-register-status (400 instead of 500, mapped messages)** — a client error reported as
  a server fault, carrying raw driver text, is both wrong and disclosive.
- **D-9 (deactivated sign-up)** — restoring it would hand any visitor an employer account.
- **D-empty-ref (null instead of a crash)** — the old behaviour was a 500.

**D-29 is the one security improvement deliberately left unratified.** The generic login message
blocks account enumeration, but the Blueprint's ledger recorded the old wording as "Keep". The
hardening is in place and has not been reverted; it is held for an explicit decision rather than
quietly adopted.

---

## 5 · Functional Compatibility

### Restored OLD functionality (differences closed by changing the new code)

| Cause | What was restored | Verification |
|---|---|---|
| **D-17** | Status / SaleStatus name lower-casing and slug re-derivation, including the replace-before-trim quirk that turns a padded name into `-like-this-` | 10/10 normalisation cases |
| **D-7.2** | `number → String(n)` casting on String paths | 38/38 OLD vs NEW; 38/38 schema |
| **D-partial** | Partial `PUT` bodies; omitted fields keep their stored values | 49/49 OLD vs NEW; 33/33 schema |
| **D-17-residual-a** | `POST /api/status` accepts a name with no slug and generates it | 45/45 OLD vs NEW; 32/32 schema |

### Intentionally improved NEW behaviour (approved deviations, not defects)

D-22 (404 on a missing id) · D-23 (400 on a malformed id) · D-register-status (the same 400 on the
register route) · D-25 (`experienceInName` carries the real name) · D-9 (sign-up lands deactivated)
· D-empty-ref (empty reference stored as `null`).

Two narrower sub-cases were accepted inside otherwise-restored causes:

- **`PUT /api/status` with no `name` at all** → NEW **200**, OLD **500**. The old route crashed on
  that body (`.replace()` on `undefined`), so there is no legacy success behaviour to reproduce.
- **`POST /api/status` with an explicitly blank slug** → NEW **400**, OLD **200**. Omitting a value
  and sending an empty one are different things, and `PUT` has always refused a blank slug.

### New-only functionality

Eight endpoints exist only in the new application:

`/api/jobs`, `/api/jobs/[jobId]`, `/api/job-applications`, `/api/job-applications/[applicationId]`,
`/api/letter-templates`, `/api/letter-snapshots`, `/api/public/jobs/[publicId]`,
`/api/users/change-password`.

Also new: single-record `GET /api/{resource}/{id}` on payslips, employee letters, internships and
users (the old app answered 405); `employeeLetter.salary` and `internship.stipend` fields, which
have no equivalent on the old models; and a demo mode backed by in-memory mocks.

Two old endpoints were removed: `/api/payslips/CalculatePayslipTotal` and `/api/tasks/admin`.

### Known limitations

- **D-17-residual-b is open.** `POST /api/sales-tasks/status` with no slug answers **400** where the
  old app let Mongoose raise a **500**. Both reject the write; only the status and message differ.
- **D-29 awaits a decision** (see §4).
- **Demo mode is not the real API.** Mocks store the request body verbatim — no Zod validation, no
  name lower-casing, no slug re-derivation. A status created in demo mode keeps the typed casing,
  and a slug-less `POST` succeeds there where the real API would 400. `change-password` has no mock
  at all. Demo mode is a presentation aid, not a behavioural reference.
- **Two JavaScript files remain**: `src/helpers/fileUploadHandling.js`, `src/utils/firebaseConfig.js`.
- `DELETE /api/attendance/{id}` is hand-written and still answers 200 on a missing id on both sides,
  so it does not follow the D-22 ruling. Recorded, not yet aligned.

---

## 6 · Advantages of the NEW HRMS

**For administrators.** Records cannot be read or deleted by people who are not signed in. Task
lists show real Experience names instead of `"Unknown"` on every row. Letters print real figures
instead of `Rs.NaN/-`. An administrator cannot accidentally delete their own account, and a failed
operation now reports that it failed instead of returning 200.

**For employees.** An employee sees their own payslips, letters and internships and no one else's,
and no response carries another person's PAN, Aadhaar or bank details. Self-service password change
exists for the first time.

**For developers.** One CRUD implementation serves 38 route files, so a fix lands everywhere at
once — demonstrated four times over in this work. TypeScript covers the data model. Validation is
declarative and shared. Adding a resource means writing a configuration object.

**For maintainers.** Deviations from the old contract are enumerated, measured and dispositioned
rather than discovered in production. Each fix in this report was re-measured against the running
old application, and the historical measurement is preserved separately from the current status, so
the record of *what changed* survives independently of *what was decided about it*.

**For a future database migration.** The Blueprint designs a repository contract and a PostgreSQL
adapter. The groundwork that exists today is real and useful: validation sits in shared schemas
rather than in route bodies, data access is concentrated in `src/server/crud` and
`src/server/services`, and the Mongoose behaviours the old app depended on — numeric casting, empty
reference handling, slug normalisation — are now documented *and* reproduced by explicit code rather
than relying on driver side effects, which is precisely what a different database would have to be
told to do. **The adapter itself is not built; this is readiness, not a migration.**

---

## 7 · Remaining Risks and Limitations

> **This report does not conclude that the application is production-ready.** The evidence behind it
> is API behaviour comparison on seeded data. That is a narrow slice of what "ready" requires.

| Risk / limitation | Detail |
|---|---|
| **No automated test suite** | No test framework, configuration or test files exist in the repository. Every result here came from purpose-built harnesses run manually against throwaway databases. Nothing prevents a future change from silently undoing these fixes |
| **No UI, browser or end-to-end testing** | Screens, forms, print output and PDF generation were not exercised as part of this verification |
| **No performance or load testing** | §2.8 lists architectural changes only. No benchmark of any kind was run |
| **No penetration or security testing** | §4 describes controls that were *observed to be enforced* on specific requests. That is not a security assessment |
| **Seeded data, not production data** | All comparisons used a 175-document seed. Production data volume, shape and edge cases were not exercised |
| **Two deviations unsettled** | D-17-residual-b (open) and D-29 (pending a decision) |
| **Demo mode diverges from the real API** | See §5. Anything demonstrated in demo mode should not be read as API behaviour |
| **PostgreSQL migration not implemented** | Designed in the Blueprint; absent from the tree |
| **Data migration not covered** | No migration of existing production records was performed or verified |
| **Operational concerns out of scope** | Backups, monitoring, logging retention, secret rotation and deployment configuration were not assessed here |

---

## 8 · Final Conclusion

The modernization achieved what it was for. The old application's defining problem was that it
enforced nothing — a guard that looked like authentication but returned `undefined`, and routes
that ignored it. That was reproduced live: anonymous callers read ten user records and deleted
records on every resource tested. The new application refuses all of it, and was measured refusing
it.

The parity exercise is best read as a success, not a defect list. Thirty endpoints answered
differently; all thirty traced to twelve shared causes; **twenty-four of the thirty endpoint-level
differences were judged to be the new application behaving better** and were approved as intentional
deviations. Of the remaining causes, four were genuine compatibility regressions — slug
normalization, numeric casting, partial updates, and a wrongly required slug — and all four were
restored and re-measured against the running old application, with **38/38**, **49/49**, **45/45**
and **10/10** results on their respective runs. **One cause is open** (D-17-residual-b, a status-code
choice on a path that rejects the write either way) and **one awaits a TL decision** (D-29, the
generic login message).

Structurally the codebase is in a different condition: one shared CRUD implementation behind 38
route files instead of nine divergent copies, TypeScript across the data model, declarative shared
validation, and mapped error responses that no longer disclose internals. Each of the four
restorations above touched one or two files precisely because of that consolidation.

**What this assessment does not establish** is equally important. There is no automated test suite,
so none of these fixes is protected against regression. No UI, performance, load or security testing
was performed. All measurements used a 175-document seed, not production data. The PostgreSQL
migration is designed but not built.

**Assessment for TL review:** the API layer is materially more secure, more consistent and more
maintainable than the version it replaces, and the behavioural differences from the old contract are
enumerated, measured and dispositioned rather than unknown. **The recommended next steps before a
production decision are: settle D-29 and D-17-residual-b; commit a regression suite covering the
four restored behaviours and the authorization rules; and plan UI, performance and security testing,
none of which this work covers.**

---

### References

- [API-COMPARISON-REPORT.md](API-COMPARISON-REPORT.md) — the runtime OLD vs NEW matrix, the
  historical 22/30/8/2 measurement, per-deviation evidence, and the security sections (§5, §7)
- [API-FAILURE-REASONS.md](API-FAILURE-REASONS.md) — why each of the 30 FAILs occurred, grouped by
  cause, with per-endpoint index and resolution sections
- [api-comparison.json](api-comparison.json) — the machine-readable registry: per-endpoint verdicts
  and dispositions, the 12 deviations with their statuses, rulings and resolution evidence
- `blueprints/2026-10-11-hrms-modernisation/` — the TL Blueprint: target stack (§4b), architecture
  (§5), API layer (§7), security must-fixes (§8), behaviour parity ledger (§11), testing (§12) and
  the PostgreSQL plan (§6.4, §10)
- Source: `src/server/crud/resource-route.ts`, `src/server/auth/session.ts`,
  `src/server/http/messages.ts`, `src/lib/zod-legacy.ts`, `src/features/master-data/schemas.ts`
