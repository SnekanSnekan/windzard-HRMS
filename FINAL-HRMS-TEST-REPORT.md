# Windzard HRMS — Final End-to-End Regression and Security Verification

**Subject:** NEW Windzard HRMS (branch `backend`, Next.js 16.4.0, React 19, MongoDB / Mongoose 7)
**Baseline for comparison:** OLD HRMS at commit `12cbf19` (Next.js 14.0.2)
**Date of this run:** 2026-10-23
**Scope:** test and report only — no application code, schema, configuration or parity report was modified.

---

## 1. How to read this report

Every row carries one of three labels. **No module is marked PASS unless it was actually exercised.**

| Label | Meaning |
|---|---|
| **Runtime-tested** | Driven against a running production build of the NEW app over HTTP, with the stored MongoDB rows read back and compared. |
| **Static-reviewed** | Read in the source. Behaviour is argued from the code, not observed. |
| **Not tested** | Neither of the above. Listed in §10 so the gaps are explicit. |

### Test environment

| Item | Value |
|---|---|
| Build | Isolated sandbox copy of the tree, own `npm install`, own `next build` (exit 0) |
| Server | `next start` on port 3271 — separate from any other session's server |
| Database | `wz_final_new`, created for this run, seeded from `scripts/seed.mjs` (175 documents, 22 collections) |
| Accounts | Seeded `admin@demo.com` / `employee@demo.com`, plus throwaway accounts created per run |
| Node | v24.18.0 |
| Isolation | `.env.local` in the sandbox was **overwritten** with throwaway values, never read. The repo's own `.next` was never touched. |
| Cleanup | All test rows removed with the database; `wz_final_new` dropped; sandbox deleted; server stopped |
| Dev database | `windzard-hrms-dev` verified **unchanged at 27 collections / 206 documents**, 0 test rows present |

### Headline result

| Section | Rows executed | Passing | Real defects |
|---|---:|---:|---:|
| 1. Authentication & security | 32 | 32 | 0 |
| 2. User management | 32 | 32 | 0 |
| 3. Functional modules | 284 | 284 | 0 |
| 4. API regression / parity | 49 | 49 | 0 |
| 6. Security review | 22 | 22 | 0 |
| **Total** | **419** | **419** | **0** |

Nine further rows were run to re-confirm cases where my first expectation was wrong (§8). **No functional regression and no security defect was found at runtime.** The findings in §7 come from static review, build output and observed behaviour that is correct but worth acting on.

---

## 2. Authentication and security — runtime-tested

32 of 32 passing.

| # | Case | Expected | Observed | Result |
|---|---|---|---|---|
| 1.1–1.2 | Admin and employee login | 200 + signed cookie | 200 "Login successful" | PASS |
| 1.3 | Wrong password | 401, generic | 401 "Invalid email or password" | PASS |
| 1.4 | Unknown email | identical message | identical — no account enumeration | PASS |
| 1.5–1.6 | Empty body / malformed email | 400, named field | 400 "Email is required" / "Enter a valid email address" | PASS |
| 1.7 | `{ $ne: null }` as email and password | 400, never a match | 400 — Zod refuses the object | PASS |
| 1.8 | Logout | clears the cookie | 200, `token` cleared with Max-Age 0 | PASS |
| 1.9 | Expired token | 401 | 401 | PASS |
| 1.10 | Token signed with another secret | 401 | 401 | PASS |
| 1.11 | `alg:"none"` unsigned token | 401 | 401 | PASS |
| 1.12 | Garbage token | 401 | 401 | PASS |
| 1.13 | Protected API, no session | 401 | 401 "Please log in to continue" | PASS |
| 1.14 | Protected page, no session | redirect | 307 → `/login` | PASS |
| 1.15 | Public page, no session | 200 | 200 | PASS |
| 1.16 | Re-login after logout | 200 | 200 | PASS |
| 1.17–1.23 | Employee writing admin-only resources (departments ×3, payslips, notices, jobs, status) | 403 | 403 "You do not have permission to do this" on all 7 | PASS |
| 1.24–1.27 | Employee writing their own resources (read, leave request, payslip request, task) | allowed | 200 on all 4 | PASS |
| 1.28–1.30 | `allusers`, `currentuser`, `users` responses | no hash, no `password` key | neither present in any of the three | PASS |
| 1.31 | Malformed-id error body | no driver text, no stack | no `CastError`, no `ObjectId`, no stack frame | PASS |
| 1.32 | Secret leakage | absent | `jwt_secret` never echoed | PASS |

**Authorization is enforced in the proxy** (`src/proxy.ts` → `src/helpers/access.ts`) before any route runs, and again by row-level scoping inside the routes. Both layers were exercised.

---

## 3. User management — runtime-tested

32 of 32 passing.

| # | Case | Observed | Result |
|---|---|---|---|
| 2.1–2.4 | Anonymous sign-up (D-9) | 200 "Account created. An admin will activate it…"; row is `employee` / `isActive:false` / `activeStatus:"inactive"`; password bcrypt-hashed; login then 403 "User is inactive , please contact admin" | PASS |
| 2.5 | Sign-up sending `isAdmin:true`, `userType:"employer"`, `isActive:true` | all three ignored — stored as employee, inactive, not admin | PASS |
| 2.6–2.7 | Duplicate email / weak password on sign-up | 400 "User already exists" / 400 "Use at least 8 characters" | PASS |
| 2.8–2.10 | Admin creates a user | 200, active, hashed, can sign in | PASS |
| 2.11–2.12 | Employee self-update of an allowed field | 200, stored | PASS |
| 2.13 | Employee self-update sending `isAdmin`, `userType`, `role`, `grossSalaryPerMonth`, `password` | all five dropped — only `SELF_FIELDS` are applied; the password hash is untouched | PASS |
| 2.14–2.15 | Employee updating another user | 403; target unchanged | PASS |
| 2.16 | Malformed `_id` on PUT (D-register-status) | 400 "An id is required" | PASS |
| 2.17 | Valid but unknown `_id` | 404 "No user found" | PASS |
| 2.18–2.19 | Duplicate email on update | 400; no `E11000` or "duplicate key" in the body | PASS |
| 2.20 | Anonymous PUT | 401 | PASS |
| 2.21–2.23 | Admin password reset | 200, bcrypt-hashed, hash hidden in the response, the user can sign in with it | PASS |
| 2.24 | Change password with the wrong current password | 400 "Current password is incorrect"; hash unchanged | PASS |
| 2.25 | New password identical to current | 400 "New password must be different from the current one" | PASS |
| 2.26 | Weak new password | 400 "Use at least 8 characters" | PASS |
| 2.27–2.29 | Correct current password | 200 "Password updated successfully"; hash changed, still bcrypt, plaintext absent; body is `{ message }` only | PASS |
| 2.30 | **Old password after the change** | 401 "Invalid email or password" | PASS |
| 2.31 | **New password after the change** | 200 "Login successful" | PASS |
| 2.32 | Change password with no session | 401 | PASS |

Identity on `POST /api/users/change-password` comes from `session._id` alone — the request body carries no user selector, so changing someone else's password is structurally impossible rather than merely checked.

---

## 4. Functional modules — runtime-tested (API) + static-reviewed (UI)

284 of 284 API rows passing. Every module below had its list, create, partial update, read-back, delete, unknown-id and malformed-id paths driven against the database, and the stored rows were read back directly.

| Module | API | UI states | Notes |
|---|---|---|---|
| Dashboard | **Runtime-tested** — all 7 source endpoints answer 200 for both roles | Static-reviewed | `currentuser`, `taskStats`, `todayattendance`, notices, events, holidays, leave requests |
| Employees / users | **Runtime-tested** | Static-reviewed | list carries no hash and no `password` key; readable by employees (directory) |
| Attendance | **Runtime-tested** | Static-reviewed | office-in opens the day; a second one is 409 "You have already punched Office In for today"; owner comes from the session; `user` is not accepted on PUT, so a record cannot be moved to another person; an employee's list shows only their own rows |
| Leave management | **Runtime-tested** | Static-reviewed | owner-scoped list, create, partial update, delete; `approvalStatus` / `approvedBy` / `approvalRemarks` are admin-only and are stripped from an employee's body |
| Holidays | **Runtime-tested** | Static-reviewed | partial PUT preserves the untouched field (D-partial) |
| Departments, Designations, States, Cities, Experiences, Status, Sales-task status, Clients | **Runtime-tested** | Static-reviewed | full CRUD; legacy message strings reproduced byte for byte, including `"Deptartment created successfully"` and the two-space `"All  users fetched successfully"` |
| Tasks | **Runtime-tested** | Static-reviewed | bulk upload (one task per file), partial PUT, by-id read, stats, tracker, employee-tasks, legacy `searchName`-style filters, paging, owner pinning, cross-user update refused with 403 |
| Sales tasks | **Runtime-tested** | Static-reviewed | CRUD plus the legacy owner-list `[id]` segment |
| Salary and payroll | **Runtime-tested (CRUD and scoping only)** | Static-reviewed | payslips and payslip requests: create, update, delete, and read scoping. **The payroll arithmetic itself was not tested** — see §10 |
| Notices | **Runtime-tested** | Static-reviewed | CRUD; `files` preserved on a partial edit |
| Internship | **Runtime-tested** | Static-reviewed | CRUD including `stipend` casting |
| Joining and completion letters | **Runtime-tested (data layer)** | Static-reviewed | employee letters and internships CRUD; snapshots freeze the paragraph text against a template version. **The rendered PDF output was not tested** |
| Letter templates | **Runtime-tested** | Static-reviewed | save bumps the version and keeps the previous one; history returns both; a body-driven letter with no paragraphs is 400; an unknown key is 400; employees may read but not save |
| Recruitment (jobs / applications) | **Runtime-tested** | Static-reviewed | public posting readable without a session; a candidate may apply anonymously; the applicant's own `status` is ignored and forced to "Applied"; a non-PDF/DOC resume is refused; a closed posting stops accepting applications and is no longer public |

### Response and state shape

- **Envelope** — `{ data, message }` confirmed on states, tasks, holidays, notices, payslips, jobs and attendance (runtime).
- **Empty state** — a search with no match returns `200` with `[]`, not an error (runtime).
- **Bad paging** — `?page=abc&limit=-5` returns 200 rather than a 500 (runtime).
- **Loading / empty states (static-reviewed)** — the shared `src/ui/data-table.tsx` renders skeleton rows while `isLoading`, a "No records yet." empty state, and a separate "No matching records." state when a filter is active. 35 screens pass a loading flag and 29 handle an error flag.
- **Error surfacing (static-reviewed)** — `src/lib/http.ts` throws a typed `ApiError`, toasts the server message, and on a 401 clears the session and redirects to `/login` exactly once.

---

## 5. API regression against the parity register — runtime-tested

49 of 49 passing, on a freshly seeded database, compared against the OLD behaviour recorded in `api-comparison.json`.

| Deviation | Register status | Re-verified behaviour | Result |
|---|---|---|---|
| **D-17** | RESOLVED | `POST /api/status` lower-cases the name and derives the slug from the **raw** name; the replace-before-trim quirk reproduces `"  ZZF D17 Pad  "` → slug `-zzf-d17-pad-`; a run of spaces collapses in the slug but not in the name; `PUT` re-derives the slug and still does **not** lower-case the name (ledger #17); `sales-tasks/status` lower-cases the name and keeps the slug as sent | PASS (5/5) |
| **D-17-residual-a** | RESOLVED | `POST /api/status` with a name and no slug → 200 with the slug generated; an explicitly blank or whitespace-only slug keeps the **accepted** NEW 400; `PUT` with a blank slug is still 400 | PASS (4/4) |
| **D-17-residual-b** | **OPEN** | `POST /api/sales-tasks/status` with no slug is still NEW 400 "Slug is required" where OLD answered 500; nothing is stored on either side | PASS — unchanged, still open (2/2) |
| **D-7.2** | RESOLVED | numbers on String paths store `String(n)`: client `pincode` 600042 → `"600042"`, payslip `netEarnings` 54321 → `"54321"`; `null` and objects are still refused (not `z.coerce.string`); the NEW-only `employeeLetter.salary` and `internship.stipend` cast, and the shared `internship.registerNumber` control casts too | PASS (6/6) |
| **D-partial** | RESOLVED | `PUT /api/holidays {_id, reason}` keeps the date and vice versa; `PUT /api/status {_id, name}` re-derives the slug and keeps description and department; a PUT without a name leaves the slug alone (no literal `"undefined"`); a field that **is** sent is still validated; POST still requires everything it always required | PASS (9/9) |
| **D-partial (accepted sub-case)** | ACCEPTED | a status PUT with no name answers 200 where OLD crashed with 500 | PASS |
| **D-22** | ACCEPTED | DELETE and PUT with a valid but unknown id answer 404 "No record found" across states, holidays, notices and status | PASS (5/5) |
| **D-23** | ACCEPTED | PUT with a malformed id → 400 "An id is required"; DELETE with a malformed id stays 500 on **both** sides; neither body exposes `CastError` or `Cast to ObjectId` | PASS (4/4) |
| **D-25** | ACCEPTED | `experienceInName` is populated with real names — Telecalling, Operations, Sales, Freshers, Information Technology — not only "Unknown" | PASS (2/2) |
| **D-empty-ref** | ACCEPTED | `POST /api/cities {name, state:""}` → 200, stores `null`; a malformed reference is still 400 | PASS (2/2) |
| **D-register-status** | ACCEPTED | malformed `_id` → **400** (was 500); unknown user → 404 "No user found"; unauthenticated → 401; an employee aiming at another id is refused 403 **before** the id is judged; no raw MongoDB text | PASS (5/5) |
| **D-9** | ACCEPTED | anonymous sign-up lands deactivated with the pending message and cannot sign in | PASS (2/2) |
| **D-29** | **PENDING TL DECISION** | wrong password and unknown email return the *same* 401 "Invalid email or password"; a missing password returns 400 "Password is required" instead of the old bcrypt crash text | PASS — unchanged, still pending (3/3) |

**Comparison with the latest parity reports:** every recorded resolution and every accepted deviation reproduces exactly as documented. Nothing in the register has drifted.

---

## 6. Security review — runtime-tested

22 of 22 passing.

| # | Case | Observed | Result |
|---|---|---|---|
| 6.1–6.2 | Leave request created by an employee | `requestedBy` is taken from the session, not the body | PASS |
| 6.3 | Employee B sends employee A's id as `requestedBy` | ignored — the row belongs to B | PASS |
| 6.4–6.5 | List scoping | an employee sees only their own rows; an admin sees both | PASS |
| 6.6 | Employee reads another's record by id | refused | PASS |
| 6.7–6.8 | Employee updates another's record | refused; the row is unchanged | PASS |
| 6.9–6.10 | Employee deletes another's record | refused; the row still exists | PASS |
| 6.11 | Employee approves their own leave | `approvalStatus`, `approvedBy` and `approvalRemarks` are stripped; the row keeps its model defaults | PASS |
| 6.12 | Admin approves it | applied | PASS |
| 6.13–6.15 | Payslip read scoping | another employee does not see it; the owner does | PASS |
| 6.16 | Login brute force | after 5 failures the 6th through 20th attempts return **429** with `Retry-After`; a correct admin login from the same IP still succeeds, because only failures are counted and a success resets the key | PASS |
| 6.17–6.18 | Operator object / over-length name | 400 both | PASS |
| 6.19 | Mass assignment — `isAdmin`, a chosen `_id`, prototype keys | all stripped; the server assigned its own `_id` | PASS |
| 6.20 | Malformed JSON | 400 | PASS |
| 6.21 | `<script>` payload in a field | stored verbatim and returned as `application/json`, never as HTML | PASS |
| 6.22 | 2 KB email on login (ReDoS probe) | answered in **14 ms** — `escapeRegex` neutralises the pattern | PASS |

### Password handling

- bcrypt with salt rounds 10 on sign-up, admin reset and self-service change — verified against the stored rows.
- No endpoint returned a hash: `allusers`, `currentuser`, `users`, the admin-reset response and the change-password response were all checked for `$2` and for a `password` key.
- Change-password answers with `{ message }` and nothing else.

---

## 7. Findings

### Critical — none
### High — none

### Medium

| # | Finding | Evidence | Recommended fix |
|---|---|---|---|
| M1 | **Next.js reports a known security vulnerability in the installed version.** The production build refuses on its first invocation with `SecurityFatalError: Your version of Next.js is affected by a known security vulnerability`, then continues on retry. | Build output, this run and the previous one. `package.json` pins `next: ^16.4.0`. | Run `next upgrade --agent=security` in a branch, review the diff, re-run this suite. Not done here: dependency upgrades are out of scope for a test-only task. |
| M2 | **No automated test suite exists in the repository.** No test framework, no test configuration, no test files. Everything in this report was produced by ad-hoc harnesses that are not committed. | Repository inspection. | Commit a runner (Vitest) and port these 419 checks. Without it, the next change has nothing to catch a regression. |
| M3 | **`POST /api/users/change-password` is not rate limited** while login is. Twelve consecutive wrong-current-password attempts produced zero 429s. | Runtime-tested in the Change Password verification run against the same build. | Reuse `check` / `fail` from `src/server/http/rate-limit.ts`, keyed on `session._id`. |
| M4 | **Atlas credentials exposed in git history still need rotating.** Carried forward from earlier work; not re-verified in this run. | Prior finding. | Rotate the credentials and invalidate the old ones. |

### Low

| # | Finding | Evidence | Recommended fix |
|---|---|---|---|
| L1 | **Deprecated Mongoose option.** `rawResult: true` triggers `DeprecationWarning: The 'rawResult' option for Mongoose queries is deprecated.` | Server log during the attendance tests; `src/app/api/attendance/route.ts:120`. | Replace with `includeResultMetadata: true`. |
| L2 | **No route-level error or not-found pages.** There is no `error.tsx`, `global-error.tsx`, `not-found.tsx` or `loading.tsx` anywhere under `src/app`. An unhandled render error shows Next's default page and a bad URL shows the default 404, neither of them branded. | Repository inspection (static). | Add a `global-error.tsx` and a `not-found.tsx` at the app root at minimum. |
| L3 | **The admin password reset applies no strength rules.** `PUT /api/users/register` accepted a one-character password, while `change-password` demands 8+ characters with four character classes. | Runtime-tested in the Change Password verification run (same build). | Apply `passwordSchema` on the admin branch so both paths agree. |
| L4 | **bcrypt's 72-byte limit is not handled.** An 82-character password was accepted and logging in with only its first 72 bytes succeeded. | Runtime-tested in the Change Password verification run. | Cap the password at 72 bytes server-side, or pre-hash. Standard bcrypt behaviour, but currently silent. |
| L5 | **A UI error message is matched by its English text.** `change-password.tsx` places the inline "Current password is incorrect" by comparing `error.message` to a hardcoded string; a reword or a translation silently degrades it to a generic toast. | Static-reviewed. | Compare an error code, or import `messages.auth.wrongCurrentPassword`. |

### Functional regressions — none found

All 284 module rows and all 49 parity rows behave as the register and the legacy contract describe.

---

## 8. Cases where the expectation, not the code, was wrong

Recorded in full so the numbers above can be audited. In each case the application behaved correctly and the test was corrected and re-run.

| Case | My first expectation | Actual behaviour | Why the app is right |
|---|---|---|---|
| `GET /api/leave-requests/<id>`, `payslip-requests/<id>`, `sales-tasks/<id>` | returns that one record | returns the **list of rows for that USER id** | A deliberately preserved legacy segment quirk, documented in each route file. |
| `GET /api/states/<id>` and the other master-data segments | returns the record | **405** | Those segment routes export `DELETE` only, exactly as the old app did. |
| `POST /api/tasks` | creates one task from the body fields | creates **one task per uploaded file** and ignores the candidate fields; envelope is `{ message, newlyCreatedTasks }` | It is the legacy bulk upload; details are filled in afterwards by `PUT`. |
| `GET /api/tasks?q=` | filters | ignored | Tasks use the legacy named filters (`searchName`, `searchEmail`, `searchStatus`, …), not the shared `q`. |
| `GET /api/tasks/employee-tasks` | 200 | **405** | The route exports `POST` only. |
| Second `POST /api/attendance` for a seeded user | 200 | **409** | The seed had already punched that user in; 409 with a clear message is the guard working. |
| Employee `POST /api/tasks` without `files` | 200 | **400** | A file is what creates a task. With a file it returns 200 and pins the task to the employee. |
| Employee self-approving leave | fields become `undefined` | fields keep their **model defaults** (`"inprocessing"`, `"nil"`) | The admin fields were stripped; the defaults are what the model sets. |
| Section 4 re-run on an already-mutated database | 49/49 | 47/49 | Two fixtures were reused from the first run. The authoritative figure is the clean run against the freshly seeded database: **49/49**. |

---

## 9. Known accepted deviations — unchanged and confirmed

| Deviation | Ruling | Confirmed this run |
|---|---|---|
| D-22 — unknown id answers 404, not 200 | TL-approved | Yes |
| D-23 — malformed id on PUT answers 400, not 500 | TL-approved | Yes |
| D-25 — `experienceInName` carries the real Experience name | Accepted | Yes |
| D-9 — anonymous sign-up lands deactivated | Accepted security improvement | Yes |
| D-empty-ref — an empty reference stores `null` instead of crashing | Accepted | Yes |
| D-register-status — 404 / 400 statuses on `PUT /api/users/register` | TL-approved | Yes |
| D-partial — a status PUT with no name answers 200 where OLD crashed | Accepted | Yes |
| D-17-residual-a — an explicitly blank slug keeps the NEW 400 | Accepted | Yes |
| Change password leaves existing sessions valid | Accepted by the TL; **not** reported as a defect | Observed and left unflagged |

**Still outstanding in the register:** D-17-residual-b is **OPEN** (`POST /api/sales-tasks/status` with no slug: OLD 500, NEW 400) and D-29 is **PENDING a TL decision** (the login message no longer distinguishes "user not found" from "wrong password"). Both behave exactly as recorded.

---

## 10. Not tested

Listed so nothing here is mistaken for a pass.

| Area | Why |
|---|---|
| Browser rendering of every screen | API + static review was the agreed depth; no headless browser pass was run |
| Client-side runtime errors in the browser console | Same |
| Demo mode at runtime (`NEXT_PUBLIC_DASHBOARD_DEMO=true`) | The build under test ran against a real database. The in-memory mocks store request bodies verbatim with no validation and no slug normalisation, so demo mode is **not** a behavioural reference |
| **Payroll arithmetic** — gross, LOP, PF, ESI, TDS, net | Only the payslip CRUD and read scoping were exercised |
| Rendered PDF / printed letter output | The data layer and snapshots were tested, not the rendering |
| File uploads to Cloudinary / Firebase | External services; the API only ever receives a URL |
| Email delivery and OTP | The OTP flow is simulated and is used only in demo mode |
| Load, concurrency and performance | Out of scope; no benchmark is claimed anywhere in this report |
| Mobile and responsive layout | Not exercised |
| Production deployment configuration, HTTPS, the `secure` cookie flag in production | `NODE_ENV=production` sets it; not observed on a real deployment |
| Attendance timezone behaviour across DST and business-zone edges | Only same-day punches were exercised |
| Accessibility in practice | ARIA attributes were read in the source, not tested with a screen reader |

---

## 11. Production readiness

**Assessment: ready for a staged release once M1 and M4 are closed; not ready for an unattended production cutover until M2 exists.**

What the evidence supports:

- **Security posture is sound and was exercised, not assumed.** Authentication, authorization, session handling, owner scoping, mass assignment, operator injection, brute force and response safety were all driven at runtime and all behaved correctly. This is the largest single change from the old system, where `validateJWT` was decorative — it caught its own errors, returned `undefined`, and routes called it without `await` or checking the result.
- **API contracts are stable.** 49 parity checks reproduce every recorded resolution and accepted deviation with no drift.
- **The build is clean.** `tsc --noEmit` reports 0 errors and `next build` exits 0.

What holds it back:

- **M1** — the toolchain itself reports a known vulnerability. That has to be resolved before a production deployment, and this suite re-run afterwards.
- **M4** — credentials in git history remain valid until rotated.
- **M2** — with no committed test suite, this report is a snapshot of one build on one afternoon. It gives no protection against the next change.

Nothing found in this run blocks a release on functional grounds.

---

## 12. Action items

| Priority | Item | Owner decision needed |
|---|---|---|
| 1 | Resolve the Next.js security advisory (`next upgrade --agent=security`), then re-run this suite | Approve the dependency change |
| 2 | Rotate the Atlas credentials exposed in git history | — |
| 3 | Commit an automated test suite and port these 419 checks | Approve the scope |
| 4 | Rate-limit `POST /api/users/change-password` | Approve the fix |
| 5 | Apply `passwordSchema` to the admin password reset path | Approve the fix |
| 6 | Replace `rawResult: true` with `includeResultMetadata: true` in the attendance route | Approve the fix |
| 7 | Add `global-error.tsx` and `not-found.tsx` | Approve the scope |
| 8 | Cap passwords at 72 bytes, or pre-hash, for bcrypt | Approve the fix |
| 9 | Match the change-password error by code rather than by English text | Approve the fix |
| 10 | **Decide D-29** — keep the generic login message (current behaviour) or restore the old distinct messages | TL decision |
| 11 | **Decide D-17-residual-b** — accept the NEW 400 on `POST /api/sales-tasks/status` with no slug, or align it with `/api/status` | TL decision |

No fix in this list has been implemented. All of them are waiting on approval.

---

*Produced by test and inspection only. No application code, schema, configuration, parity report or database outside the disposable `wz_final_new` was modified, and no commit, push or deployment was made.*
