# Windzard HRMS — OLD vs NEW API JSON contract comparison

| | |
|---|---|
| **Generated** | 2026-10-26 |
| **OLD (behavioural reference)** | commit `12cbf19` "Initial commit", Next.js 14.0.2, **54** `route.js` files, **102** endpoint+method pairs |
| **NEW (under test)** | working tree on branch `backend`, Next.js 16.4.2, **67** `route.ts` files, **127** endpoint+method pairs |
| **Method** | both trees **built and run live, side by side** — OLD on `:3301`, NEW on `:3302` — against two clone-identical disposable databases |
| **Runtime comparisons** | **269** (223 matrix cases + 29 write round trips + 17 gap cases) |
| **Coverage** | **102 of 102** OLD endpoint+method pairs exercised at runtime · **0 unverified** |
| **Identical after normalisation** | **89 / 269** |
| **Result** | **2 accidental breaking changes, neither with a consumer in the new tree** — [P2](#p2--populate-field-removed-accidental) and [V4](#v4--put-apitaskstracker-rejects-a-partial-body-accidental). 1 latent OLD bug fixed ([F1](#f1--put-now-returns-the-updated-document)). Everything else traces to 17 deliberate causes |
| **Verdicts** | **23 MATCH · 33 COMPATIBLE CHANGE · 74 BREAKING CHANGE (72 intentional, 2 accidental) · 0 UNVERIFIED**, over 130 distinct endpoint+methods ([§10](#10--verdict-summary)) |
| **Machine-readable** | [api-contract-comparison-2026-10-26.json](api-contract-comparison-2026-10-26.json) — all 269 recorded comparisons |

Nothing was committed, pushed or deployed. No production or shared database was touched —
see [§8](#8--what-was-touched).

---

## 1 · How the comparison was run

1. The OLD tree was exported from `12cbf19` into an isolated directory with its own
   `node_modules` (next 14.0.2) and its own `.env` holding only `mongo_url` and `jwt_secret`,
   then `next build` + `next start -p 3301`.
2. The NEW tree was rebuilt from the working tree and started with `next start -p 3302`, with
   `mongo_url` overridden in the shell. Next's env loader does not overwrite an existing
   `process.env` key, and this was **verified rather than assumed**: `GET /api/tasks` reported
   `total: 24`, the disposable database's count, not the development database's 25.
3. `scripts/seed.mjs` seeded `wz_cmp_new` (175 documents / 23 collections), which was then cloned
   document-for-document into `wz_cmp_old`, so both apps answered from identical data.
4. Each case was sent to **both** servers with the same method, path, body and identity
   (anonymous / employee / admin), and the two responses compared on status, content type and
   JSON body.
5. Dynamic values were normalised before comparison: ObjectIds → `<oid>`, ISO timestamps →
   `<iso>`, UUIDs → `<uuid>`, absolute URLs → `<url>`, the generated `userCode` → `<code>`.
   Object keys were sorted, so key order never counts as a difference.

### A correction made mid-run

The first pass ran cases in declaration order, which put an anonymous
`PUT /api/users/register` early. **The OLD app accepted it** — its `validateJWT` only
`console.log`s and returns `undefined`, so nothing is enforced — and renamed the demo employee
to "ZZ". Every later OLD response that populated that user then carried the renamed value, and
those showed up as dozens of "changed field" differences in `leave-requests`, `attendance` and
`tasks`.

That was contamination from the old side's own missing authorization, not contract drift. The
matrix was reordered (**reads first, writes last, the mutating case dead last**), both databases
were dropped and re-seeded, and the run repeated. Three endpoints that looked like they had field
drift came back **identical**. The numbers in this report are from the clean run.

The incident is itself evidence, and it is recorded as cause [A2](#a2--writes-now-require-the-right-role).

### An index-by-index diff over-reports

Comparing arrays position by position reports a **reordering** as dozens of changed values. Every
list difference was therefore re-bucketed by whether the row *multiset* matched:

| Bucket | Cases | Meaning |
|---|---|---|
| Same rows, envelope only | 21 | identical row set; only `total`/`page`/`limit` added, or `?sort=` honoured |
| Field-set drift | 14 | a row carries keys the other side does not |
| Row-set drift | 14 | the two sides returned different rows (owner scoping, `?q=` filtering) |
| Non-list bodies | 25 | single-object or error responses |

---

## 2 · Endpoint surface: removed, added, extended

### Removed — 3 endpoint+methods

| Endpoint | Method | OLD behaviour | NEW behaviour | Assessment |
|---|---|---|---|---|
| `/api/tasks/admin` | POST | **500** — the handler built a response but never `return`ed it (`src/app/api/tasks/admin/route.js:31`), so it was already dead | **405** route absent | Safe. Dead on arrival in OLD. |
| `/api/payslips/CalculatePayslipTotal` | GET | 200, `{data, message:"All  users fetched successfully"}` | **400 "An id is required"** — the path now falls through to `/api/payslips/[payslipId]` and `CalculatePayslipTotal` is rejected as a malformed id | Intentional. Confirm no caller remains. |
| `/api/users/allusers` | POST | `User.create(req.body)` — unauthenticated mass-assignment user creation | **405** method absent | Intentional security removal. |

### Added — 28 endpoint+methods, none of which can break an OLD client

Twenty-four are entirely new routes; the other four are a `GET` added to an endpoint that
previously had only `DELETE` (listed in the subsection below).

`/api/auth/[...nextauth]` (GET, POST) · `/api/files/sign` · `/api/files/upload` ·
`/api/files/application-upload` · `/api/files/sign-upload` · `/api/files/application-sign-upload` ·
`/api/files/[...key]` (DELETE) · `/api/jobs` (GET, POST, PUT) · `/api/jobs/[jobId]` (GET, DELETE) ·
`/api/job-applications` (GET, POST) · `/api/job-applications/[applicationId]` (GET, PUT, DELETE) ·
`/api/public/jobs/[publicId]` (GET) · `/api/letter-templates` (GET, POST) ·
`/api/letter-snapshots` (GET, POST) · `/api/users/change-password` (POST)

Each was probed and answers as its own route on the NEW side where OLD returned a 404 HTML page.

`/api/tasks/resume-extract` is **absent**, as instructed — Résumé Auto-fill remains removed.

### GET added to four endpoints that previously had only DELETE

`/api/users/[userId]`, `/api/employee-letters/[employeeLetterId]`,
`/api/internships/[internshipId]`, `/api/payslips/[payslipId]`. OLD answered **405**; NEW answers
200 with the record. Additive.

---

## 3 · The seventeen causes behind every difference

No endpoint differs on its own. Every one of the 180 differing comparisons traces to a cause here.

### A1 · Authentication is now enforced
*anonymous `200` → `401 "Please log in to continue"` — 30 cases*

OLD imported an auth helper on most routes and then either never called it or called a version
that swallows every error:

```js
// OLD src/helpers/validateJWT.js — logs and returns undefined on failure
export const validateJWT = async (request) => {
    try { ... return decodedData.userId; }
    catch (error) { console.log(error.message); }   // no throw
};
```

In `src/app/api/cities/route.js` the import is present and the call is absent entirely. The
practical effect: **almost every OLD endpoint served anybody.** NEW gates on the session.
**BREAKING CHANGE (intentional)** — and the old behaviour was the defect.

### A2 · Writes now require the right role
*anonymous/employee write `200` → `401`/`403` — included in the 30 above*

Measured directly: an anonymous `PUT /api/users/register {_id, firstName:"ZZ"}` returned **200 on
OLD and renamed a real user**; NEW answers **401**. **BREAKING CHANGE (intentional).**

### A3 · List rows are scoped to their owner
*employee list row counts fall — 6 cases*

| Endpoint | OLD rows (employee) | NEW rows (employee) |
|---|---|---|
| `GET /api/attendance` | 54 (everyone's) | 6 (their own) |
| `GET /api/attendance/todayattendance` | 9 | 1 |
| `GET /api/tasks` | 10 | 8 |
| `GET /api/payslips` | 10 (everyone's pay) | 2 |
| `GET /api/leave-requests` | 5 | 2 |
| `GET /api/sales-tasks` | 4 | 0 |
| `GET /api/internships` | 2 | 0 |
| `GET /api/employee-letters` | 4 | 1 |

Admin callers see the same rows on both sides. **BREAKING CHANGE (intentional)** — OLD let any
signed-in employee read everyone's payslips, including the populated bank and PAN details.

### A4 · Payroll and bank fields are hidden from non-admins
*`GET /api/users` and `GET /api/users/allusers` as an employee — 2 cases*

NEW omits `accountNumber`, `bankName`, `basicSalary`, `grossSalaryPerMonth`, `hra`, `lopPerDay`.
Admin responses are **identical** on both sides. **BREAKING CHANGE (intentional).**

### V1 · Request bodies are validated
*`200` → `400` — 9 cases*

OLD created blank records from an empty body. Measured on `POST /api/states {}`:

```
OLD 200 {"data":{"__v":0,"_id":"<oid>","createdAt":"<iso>","updatedAt":"<iso>"},
         "message":"State created successfully"}
NEW 400 {"message":"State name is required"}
```

Same for `cities`, `departments`, `designations`, `experiences`, `clients`, `holidays`, `notices`,
`events`. **BREAKING CHANGE (intentional).**

> **One legacy permissiveness is preserved, deliberately or not.** `POST /api/leave-requests {}`,
> `/api/payslip-requests {}`, `/api/sales-tasks {}`, `/api/payslips {}`, `/api/employee-letters {}`
> and `/api/internships {}` still answer **200 and create a blank row on both sides** — these were
> **MATCH**. If blank rows are unwanted, that is a decision to take, not a regression.

### V2 · A malformed id is a client error, and the raw driver text is gone
*`500` + CastError → `400`, or `500` with a mapped message — 12 + 11 cases*

```
OLD 500 {"message":"Cast to ObjectId failed for value \"not-an-id\" (type string)
                    at path \"_id\" for model \"State\""}
NEW 500 {"message":"Could not delete the record"}
```

PUT paths move to **400**; DELETE stays **500 on both sides** because the CastError is raised
inside Mongoose rather than caught by a guard — so the same malformed input still yields 400 on
PUT and 500 on DELETE. **COMPATIBLE CHANGE** (error paths only). Matches the earlier D-23 ruling.

### V3 · A valid-but-absent id is a 404
*`200` + `data:null` → `404 "No record found"` — 27 cases*

```
OLD 200 {"data":null,"message":"State Update Successfully"}
NEW 404 {"message":"No record found"}
```

**BREAKING CHANGE (intentional)** — matches the earlier D-22 ruling.

### V4 · `PUT /api/tasks/tracker` rejects a partial body (accidental)
*2 cases — the second accidental regression found*

Every other update route validates a **partial** of its create schema, which is what the D-partial
work restored: a body with two keys updates those two fields and leaves the rest alone, exactly as
the legacy routes did by spreading the body into `findByIdAndUpdate`. The status-tracker route was
missed and still validates the **full** schema
(`src/app/api/tasks/tracker/route.ts:67` — `statusTrackerSchema.safeParse(body)`, no `partial()`):

```
PUT /api/tasks/tracker {"_id":"<existing>","remarks":"ZZ Cmp note"}
OLD 200 {"message":"Status Update Successfully","data":{…remarks applied…}}
NEW 400 {"message":"Invalid input: expected string, received undefined"}
```

Two separate problems in one line:

1. **The partial update is refused.** `task` and `currentStatus` are required by
   `statusTrackerSchema` (`src/features/tasks/schemas.ts:75-80`), so any PUT that does not resend
   both now fails.
2. **The message is raw Zod output.** `objectId` is declared without a custom `error`
   (`src/features/master-data/schemas.ts:14`), so the first issue surfaces as
   `"Invalid input: expected string, received undefined"` — it names no field and leaks the
   validator's wording, unlike every other route in the API (`"State name is required"`,
   `"A status is required"`). The same message is returned by `POST /api/tasks/tracker` on a bad
   body, and **POST is called by the UI** (`src/features/tasks/components/task-form.tsx:106`,
   `src/features/dashboard/components/office-out-drawer.tsx:72`).

**No consumer found for the PUT:** a grep of `src/features` and `src/queries` shows only
`POST /api/tasks/tracker` and `GET /api/tasks/tracker/{taskId}` in use. So the partial-update
regression is latent. The message defect, however, is reachable from the UI's POST path.
**BREAKING CHANGE (accidental, low risk)** plus a message-consistency defect. Fix in
[§5](#5--breaking-changes-and-recommended-fixes).

### E1 · Error messages no longer leak internals
*message text differs — 105 cases*

The worst OLD case, `GET /api/users/currentuser` while signed out:

```
OLD 500 {"data":null,"message":"Cast to ObjectId failed for value \"Error: No token found
         at a (C:\\Users\\...\\.next\\server\\app\\api\\users\\currentuser\\route.js:1:1960) ...
         (full stack trace with absolute filesystem paths)"}
NEW 401 {"message":"Please log in to continue"}
```

Others: `POST /api/users/register {email:"x"}` → `"Illegal arguments: undefined, string"` becomes
`"Full name is required"`; `POST /api/tasks {}` → `"Cannot read properties of undefined (reading
'length')"` becomes `"At least one file is required"`; `POST /api/status {}` → `"Cannot read
properties of undefined (reading 'toLowerCase')"` becomes `"Status name is required"`.
**COMPATIBLE CHANGE** — but see [§5](#5--breaking-changes-and-recommended-fixes) if any client
matches on message text.

### E2 · `data: null` dropped from some error envelopes
*key absent — 49 cases*

OLD returned `{data:null, message}` on several error paths; NEW returns `{message}` alone for
write failures and keeps `{data:null, message}` for read failures
(`src/server/crud/resource-route.ts`, the `withData` flag). **COMPATIBLE CHANGE** — in every
measured case it coincides with a status change, so no client reads a successful `data` that
vanished.

### L1 · `q`, `sort`, `page` and `limit` are honoured
*17 + 11 + 11 cases*

OLD ignored them on every master-data list. NEW:

- `?q=zz-no-such-row` returns `[]` where OLD returned all rows;
- `?sort=name.asc` reorders where OLD returned `createdAt` order;
- `?page=&limit=` slices.

Paging is **opt-in**: without `page` or `limit` the whole list comes back, so an OLD client that
sends neither is unaffected. **COMPATIBLE CHANGE (additive).**

### L2 · The paged envelope adds three keys
*17 cases*

```
OLD {"data":[…4 rows…],"message":"All States Fetched Successfully"}
NEW {"data":[…4 rows…],"limit":10,"message":"All States Fetched Successfully","page":1,"total":4}
```

Rows identical and in the same order. Keys appear **only** when `page` or `limit` is sent.
**COMPATIBLE CHANGE (additive).**

`/api/tasks` is different and better: it always paginated in OLD, and NEW preserves its
`{data, total, page, totalPages, message}` envelope exactly, `totalPages` included.

### P1 · Populate field lists extended
*31 cases*

`GET /api/payslips` → `data[].user` gains `userType`, `isAdmin`, `role`, `isActive`, `titles`.
`GET /api/employee-letters` → `data[].user` gains `userType`, `isAdmin`, `role`, `isActive`.
**COMPATIBLE CHANGE (additive).**

### P2 · Populate field removed (accidental)
*2 cases — the one accidental regression found*

`GET /api/internships` → `data[].user.designation` and `data[].user.workLocation` are **absent**
on the NEW side. OLD returned populated objects:

```
OLD data[0].user.designation  {"_id":"<oid>","name":"Recruiter"}
NEW data[0].user.designation  undefined
```

Cause: the OLD route nested-populated them inside `user`
(`src/app/api/internships/route.js:13-19`); the NEW config copied the `select` string but dropped
the nested tuple (`src/server/crud/hr-records.ts:267-273`). `resource-route.ts` has a
`PopulateSpec` third slot built for exactly this, and `employeeLetters` uses it
(`hr-records.ts:238-239`) — `internships` does not.

**No consumer found:** `src/features/letters/internship-letter-view.tsx` does not read either
field, and the `refName(user?.designation)` call sites belong to the employee-letter and
offer-letter templates, which are served by `/api/employee-letters` and still get the populated
objects. So this is a contract regression with **no known user-visible effect**.
**BREAKING CHANGE (accidental, low risk).** Fix in [§5](#5--breaking-changes-and-recommended-fixes).

Separately, `GET /api/employee-letters` → `data[].user` **drops** `accountNumber` and `bankName`.
That reads as deliberate data minimisation — the letters do not print bank details and `payslips`
still carries them — but it is a field removal and should be confirmed.

### T1 · `experienceInName` now holds the real name
*23 cases*

```
OLD data[].experienceInName  "Unknown"
NEW data[].experienceInName  "Telecalling" / "Operations" / "Freshers" / …
```

OLD compared a *populated object* against an id when building its lookup map, so the map never
hit and every row fell through to `"Unknown"`. **BREAKING CHANGE (intentional)** — previously
accepted as D-25; the new value is the agreed behaviour.

### S1 · Attendance is a punch state machine
*2 cases*

```
POST /api/attendance {"user":"000000000000000000000001","officeIn":"…","status":"Present"}
OLD 200 — record created, attributed to the forged user id from the body
NEW 409 {"message":"You have already punched Office In for today", "data":{…}}

PUT /api/attendance {"_id":"<existing>","lunchIn":"…"}
OLD 200 "Attendance Updated Successfully" — overwrote the existing lunchIn
NEW 409 {"message":"Lunch has already been started today", "data":{…}}
```

NEW derives `user` from the session, rejects a second punch of the same kind with **409**, and
validates the body. The success-path message strings are preserved.
**BREAKING CHANGE (intentional)** — OLD accepted a forged owner id.

### F1 · PUT now returns the updated document
*1 case — a latent OLD bug*

`PUT /api/sales-tasks` was the **only** OLD update route that omitted `{new: true}`
(`src/app/api/sales-tasks/route.js:55`), so it answered `"Sales Task Update Successfully"` while
returning the **pre-update** document. All 20 other OLD update paths pass `{new: true}`.

```
OLD data.remarks  "Intro call booked with Acme"   ← stale, the value before the write
NEW data.remarks  "ZZ Cmp note"                   ← the value just written
```

**COMPATIBLE CHANGE (bug fix).** A client that re-rendered from this response previously showed
stale text.

### C1 · The session cookie is renamed
*login and logout*

| | OLD | NEW |
|---|---|---|
| set on login | `token` | `authjs.session-token` (+ `authjs.callback-url`), `__Secure-` prefixed under https |
| cleared on logout | `token` | `authjs.session-token` |

The response bodies are **identical** (`{"message":"Login successful"}`,
`{"message":"Logout Successfully"}`). **BREAKING CHANGE (intentional)** for anything outside the
app that read the `token` cookie or decoded its JWT — the new token is a JWE and is not
inspectable by clients.

### C2 · Login failures are specific in status and vague in message
*5 cases*

| Case | OLD | NEW |
|---|---|---|
| wrong password | 400 `"Invalid password"` | **401** `"Invalid email or password"` |
| no such user | 400 `"User not found"` | **401** `"Invalid email or password"` |
| inactive account | 400 `"User is inactive , please contact admin"` | **403** same string |
| malformed email | 400 `"User not found"` | 400 `"Enter a valid email address"` |
| empty body | 400 `"User not found"` | 400 `"Email is required"` |

One message for "no such user" and "wrong password" removes account enumeration.
**BREAKING CHANGE (intentional)** for a client that branched on 400 vs 401.

### R1 / N1 · Endpoints removed and added

Covered in [§2](#2--endpoint-surface-removed-added-extended).

---

## 4 · Endpoint comparison table

`Old JSON` / `New JSON` are shapes after normalisation. `Status` is the verdict; `Difference` cites
the causes from [§3](#3--the-seventeen-causes-behind-every-difference). All rows are runtime-measured.

### Authentication and session

| Endpoint | Method | Old JSON | New JSON | Status | Difference |
|---|---|---|---|---|---|
| `/api/users/login` | POST | `{message}` + `token` cookie | `{message}` + `authjs.session-token` | **BREAKING CHANGE** (intentional) | C1, C2 — body identical on success; cookie renamed; 400→401/403 on failure |
| `/api/users/logout` | POST | `{message:"Logout Successfully"}` | identical | **MATCH** | cookie name differs (C1) |
| `/api/users/currentuser` | GET | signed in: `{data:{user},message}`; signed out: `500` + stack trace | signed in: identical; signed out: `401 {message}` | **COMPATIBLE CHANGE** | A1, E1 — authenticated response byte-identical |
| `/api/auth/[...nextauth]` | GET, POST | 404 | NextAuth endpoints (`/session`, `/providers`, …) | **COMPATIBLE CHANGE** | N1 new |

### Users

| Endpoint | Method | Old JSON | New JSON | Status | Difference |
|---|---|---|---|---|---|
| `/api/users` | GET | `{data:[user],message}`, no auth | admin: identical · employee: 6 payroll fields omitted · anon: 401 | **BREAKING CHANGE** (intentional) | A1, A4 |
| `/api/users/allusers` | GET | `{data:[user],message}`, no auth | admin: identical · employee: 6 payroll fields omitted | **BREAKING CHANGE** (intentional) | A1, A4 |
| `/api/users/allusers` | POST | `User.create(body)` unauthenticated | **405** | **BREAKING CHANGE** (intentional) | R1 — mass-assignment removed |
| `/api/users/[userId]` | GET | **405** | `{data:{user},message}` | **COMPATIBLE CHANGE** | additive; missing id → 404, malformed → 400 |
| `/api/users/[userId]` | DELETE | `{message:"User deleted successfully"}` | identical | **MATCH** | — |
| `/api/users/register` | POST | duplicate email → 400 identical; bad body → `"Illegal arguments…"` | duplicate identical; bad body → `"Full name is required"` | **COMPATIBLE CHANGE** | E1 |
| `/api/users/register` | PUT | anon → **200, record updated**; malformed `_id` → 403; absent id → 403 | anon → **401**; malformed → **400**; absent → **404** | **BREAKING CHANGE** (intentional) | A2, V2, V3 |
| `/api/users/change-password` | POST | 405 | `400 {"message":"Current password is required"}` on empty body | **COMPATIBLE CHANGE** | N1 new |

### Master data — `states`, `cities`, `departments`, `designations`, `experiences`, `status`, `sales-tasks/status`, `clients`, `holidays`

All nine behave identically to each other. Verified per resource; message strings are byte-preserved,
typos included (`"Deptartment created successfully"`, `"Status  deleted successfully"` with two spaces).

| Endpoint | Method | Old JSON | New JSON | Status | Difference |
|---|---|---|---|---|---|
| `/api/{resource}` | GET | `{data:[row],message}`, no auth, params ignored | admin/employee **identical** · anon 401 · `?q=`/`?sort=` honoured · `?page=`/`?limit=` add `total`,`page`,`limit` | **BREAKING CHANGE** (intentional) | A1 only; L1/L2 additive. Authenticated unparameterised call is byte-identical |
| `/api/{resource}` | POST | valid body → **identical** · `{}` → 200 blank row created | valid body → **identical** · `{}` → 400 field message | **BREAKING CHANGE** (intentional) | A2, V1 |
| `/api/{resource}` | PUT | valid partial → **identical** · absent id → 200 `data:null` · malformed id → 500 CastError | valid partial → **identical** · absent → 404 · malformed → 400 | **BREAKING CHANGE** (intentional) | V2, V3 |
| `/api/{resource}/{id}` | DELETE | valid id → **identical** · absent → 200 · malformed → 500 CastError | valid → **identical** · absent → 404 · malformed → 500 mapped message | **BREAKING CHANGE** (intentional) | V2, V3, E1 |

Also verified identical on both sides: a **number** sent on a String path
(`POST /api/clients {pincode: 600001}`) stores and returns `"600001"`; and
`POST /api/status {name}` with **no slug** derives the slug from the name, legacy quirks included.

### HR records — `notices`, `events`, `leave-requests`, `payslip-requests`, `payslips`, `employee-letters`, `internships`, `sales-tasks`

| Endpoint | Method | Old JSON | New JSON | Status | Difference |
|---|---|---|---|---|---|
| `/api/notices`, `/api/events` | GET | `{data:[row],message}` | admin/employee identical · anon 401 | **BREAKING CHANGE** (intentional) | A1 |
| `/api/notices`, `/api/events` | POST | `{}` → 200 blank row | `{}` → 400 `"Name is required"` | **BREAKING CHANGE** (intentional) | V1 |
| `/api/notices`, `/api/events` | PUT | valid partial → **identical** | **identical** | **MATCH** | — |
| `/api/leave-requests` | GET | everyone's rows to any caller | admin identical · employee own rows only | **BREAKING CHANGE** (intentional) | A1, A3 |
| `/api/leave-requests` | POST, PUT | `{}` → 200 blank row; valid PUT → identical | **identical on both** | **MATCH** | blank-row creation preserved |
| `/api/leave-requests/[id]` | GET | param is a **user id**, returns that person's rows | **same semantics**; refuses another user's id with 403 | **COMPATIBLE CHANGE** | A2 — own-id call byte-identical |
| `/api/payslip-requests` | GET | everyone's rows | admin identical · employee own rows | **BREAKING CHANGE** (intentional) | A1, A3 |
| `/api/payslip-requests` | POST, PUT | as leave-requests | **identical** | **MATCH** | — |
| `/api/payslip-requests/[id]` | GET | param is a user id | same semantics + ownership check | **COMPATIBLE CHANGE** | A2 |
| `/api/payslips` | GET | everyone's pay to any signed-in user | admin: `data[].user` **gains** 5 fields · employee: own rows | **BREAKING CHANGE** (intentional) | A1, A3, P1 |
| `/api/payslips` | POST, PUT | valid → identical | **identical** | **MATCH** | — |
| `/api/employee-letters` | GET | `data[].user` has `accountNumber`, `bankName` | those two **removed**; `userType`, `isAdmin`, `role`, `isActive` added | **BREAKING CHANGE** — confirm intent | P1, P2 |
| `/api/employee-letters` | POST, PUT | valid → identical | **identical** | **MATCH** | nested `designation`/`workLocation` populate preserved |
| `/api/internships` | GET | `data[].user.designation` / `.workLocation` populated objects | **both absent** | **BREAKING CHANGE (accidental)** | P2 — no consumer found |
| `/api/internships` | POST, PUT | valid → identical | **identical** | **MATCH** | — |
| `/api/sales-tasks` | GET | everyone's rows | admin identical · employee own rows | **BREAKING CHANGE** (intentional) | A1, A3 |
| `/api/sales-tasks` | PUT | returns the **pre-update** document | returns the **updated** document | **COMPATIBLE CHANGE** (bug fix) | F1 |
| `/api/sales-tasks` | POST | `{}` → 200 blank row | **identical** | **MATCH** | — |
| `/api/{hr-resource}/{id}` | DELETE, GET | valid → identical · absent → 200 · malformed → 500 CastError | valid → identical · absent → 404 · malformed → mapped | **BREAKING CHANGE** (intentional) | V2, V3, E1 |

### Tasks

| Endpoint | Method | Old JSON | New JSON | Status | Difference |
|---|---|---|---|---|---|
| `/api/tasks` | GET | `{data,total,page,totalPages,message}`, always paginated, 15 filter params | **same envelope, `totalPages` kept**; only `experienceInName` differs | **BREAKING CHANGE** (intentional) | A1, A3, T1 — envelope and filters faithful |
| `/api/tasks` | POST | `{}` → 400 `"Cannot read properties of undefined"` | `{}` → 400 `"At least one file is required"` | **COMPATIBLE CHANGE** | E1 |
| `/api/tasks` | PUT | valid → `{message,data}` | **identical** | **MATCH** | — |
| `/api/tasks` | DELETE | valid → `{message,data}` · absent → 200 | **identical** on valid · absent → 404 | **MATCH** on the success path | V3 |
| `/api/tasks/[taskId]` | GET | `{data,message}` · absent id → 200 `data:[]` · malformed → 500 CastError | **identical** · absent → **200 identical** · malformed → 500 mapped | **MATCH** | E1 on the malformed path |
| `/api/tasks/[taskId]` | DELETE | `{message:"Task deleted successfully"}` | identical | **MATCH** | — |
| `/api/tasks/taskStats` | GET | `{data,message}` | **identical** | **MATCH** | — |
| `/api/tasks/taskStats/[taskId]` | GET | `{data,message}` | **identical** | **MATCH** | — |
| `/api/tasks/tracker` | GET | `{data,message}` | **identical** | **MATCH** | — |
| `/api/tasks/tracker/[taskId]` | GET | `{data,message}` | **identical** | **MATCH** | — |
| `/api/tasks/tracker` | POST | `{}` → 200 blank row created | `{}` → 400 `"Invalid input: expected string, received undefined"` | **BREAKING CHANGE** (intentional) | V1, plus the raw-Zod message defect in V4 |
| `/api/tasks/tracker` | PUT | partial body → 200, fields applied | partial body → **400** | **BREAKING CHANGE (accidental)** | V4 — no consumer found |
| `/api/tasks/employee-tasks` | POST | `{message,newlyCreatedTasks}` with `assignedBy`/`assignedTo`/`createdBy` **null** | same envelope; those three carry the **session's ids** (`null` → `string`) | **BREAKING CHANGE** (intentional) | type change on 3 fields; server-derived instead of body-derived |
| `/api/tasks/admin` | POST | 500 (never returned a response) | 405 | **BREAKING CHANGE** (intentional) | R1 — dead in OLD |

### Attendance

| Endpoint | Method | Old JSON | New JSON | Status | Difference |
|---|---|---|---|---|---|
| `/api/attendance` | GET | everyone's rows to any caller | admin **identical** · employee own rows · anon 401 | **BREAKING CHANGE** (intentional) | A1, A3 |
| `/api/attendance` | POST | accepts a **forged `user` id** from the body, creates the row | `user` from session; second punch → **409** | **BREAKING CHANGE** (intentional) | S1 |
| `/api/attendance` | PUT | overwrites any field, any time | state-machine guards → **409** | **BREAKING CHANGE** (intentional) | S1 |
| `/api/attendance/[attendanceId]` | GET | `{data,message}` · absent id → 200 `data:[]` | **identical**, absent id **identical** | **MATCH** | — |
| `/api/attendance/[attendanceId]` | DELETE | absent id → 200 `{message}` | **identical** | **MATCH** | — |
| `/api/attendance/todayattendance` | GET | everyone's (9 rows) | caller's own (1 row) | **BREAKING CHANGE** (intentional) | A3 |
| `/api/attendance/todayattendance/[id]` | GET | `{data,message}` | **identical** | **MATCH** | — |

### Jobs, files and letters — new endpoints, no OLD counterpart

| Endpoint | Method | Old JSON | New JSON | Status | Difference |
|---|---|---|---|---|---|
| `/api/jobs`, `/api/jobs/[jobId]` | GET, POST, PUT, DELETE | 404 | `{data,message}` | **COMPATIBLE CHANGE** | N1 |
| `/api/job-applications`, `/api/job-applications/[id]` | GET, POST, PUT, DELETE | 404 | `{data,message}` | **COMPATIBLE CHANGE** | N1 |
| `/api/public/jobs/[publicId]` | GET | 404 | `{data,message}`, anonymous by design | **COMPATIBLE CHANGE** | N1 |
| `/api/letter-templates`, `/api/letter-snapshots` | GET, POST | 404 | `{data,message}` | **COMPATIBLE CHANGE** | N1 |
| `/api/files/sign`, `/upload`, `/sign-upload`, `/application-upload`, `/application-sign-upload` | POST | 404 | JSON `400` on an empty body (route present and validating) | **COMPATIBLE CHANGE** | N1 |
| `/api/files/[...key]` | DELETE | 404 | JSON response | **COMPATIBLE CHANGE** | N1 |
| `/api/payslips/CalculatePayslipTotal` | GET | `{data,message}` | 400 `"An id is required"` | **BREAKING CHANGE** (intentional) | R1 |

---

## 5 · Breaking changes and recommended fixes

### Fix now — one line

**P2 · `GET /api/internships` lost `user.designation` and `user.workLocation`**

`src/server/crud/hr-records.ts:267-273` — add the nested populate the `PopulateSpec` third slot
exists for, exactly as `employeeLetters` does at `hr-records.ts:238-239`:

```ts
populate: [
  [
    "user",
    " userType userCode titles firstName lastName email workEmail mobileNumber altMobileNumber joinedDate isAdmin isActive role basicSalary hra conveyance telephoneAllowance otherAllowance stipend designation workLocation",
    [["designation", "name"], ["workLocation", "name"]],
  ],
  ["department"],
  ["signedBy", REQUESTED_BY],
],
```

Low urgency: no consumer in the NEW tree reads either field. Worth doing anyway so the two letter
modules stay symmetrical and a future internship template can print them.

**V4 · `PUT /api/tasks/tracker` must validate a partial, and the message must name the field**

Two one-line changes:

```ts
// src/app/api/tasks/tracker/route.ts — PUT only; POST keeps the full schema
const parsed = statusTrackerSchema.partial().safeParse(body);
```

```ts
// src/features/master-data/schemas.ts:14 — give the shared id validator a message
export const objectId = z.string({ error: "An id is required" }).regex(/^[0-9a-fA-F]{24}$/, "Invalid id");
```

The second change is the one that matters more: it is the only place in the API that returns raw
Zod wording, and it is reachable from the UI's `POST /api/tasks/tracker` call, not just from the
unused PUT.

### Confirm the intent — no code change proposed

1. **`GET /api/employee-letters` dropped `user.accountNumber` and `user.bankName`**
   (`src/server/crud/hr-records.ts:235`). Reads as deliberate minimisation; confirm no letter
   template needs them.
2. **`POST /api/payslips/CalculatePayslipTotal` is gone** and now answers 400 as a malformed
   payslip id. Grep any external caller before release.
3. **Blank-row creation is still allowed** on `leave-requests`, `payslip-requests`, `sales-tasks`,
   `payslips`, `employee-letters`, `internships` — faithful to OLD, but if unwanted it is a schema
   decision, not a port defect.
4. **`DELETE /api/{resource}/{malformed id}` still answers 500** on both sides while PUT answers
   400. Aligning DELETE is a separate decision.

### Client-side work implied by the intentional changes

| Change | What a client must do |
|---|---|
| C1 cookie renamed `token` → `authjs.session-token` | nothing inside the app (same-origin cookie); anything **outside** that read `token` or decoded its JWT must move to `GET /api/auth/session` |
| C2 login 400 → 401/403 | branch on 401 (bad credentials) and 403 (inactive) instead of parsing the message |
| V3 absent id now 404 | treat 404 as "not found" rather than reading `data: null` from a 200 |
| V2 malformed id now 400 on PUT | treat 400 as a client error |
| A1/A2 auth enforced | every call needs a session; writes need the right role |
| A3 owner scoping | an employee screen must stop expecting everyone's rows |
| A4 payroll fields hidden | an employee-facing screen must not render bank/salary columns |
| T1 `experienceInName` | real names now appear where `"Unknown"` used to |
| S1 attendance 409s | handle `409` with its `data` payload on a repeat punch |
| E1 message text | stop matching on message strings; use the status code |

---

## 6 · Serialization: dates, numbers, booleans, ids, nulls

Checked by comparing **type signatures** of the same entity on both sides, not just values.

| Aspect | OLD | NEW | Verdict |
|---|---|---|---|
| ObjectId | JSON string, 24 hex | identical | **MATCH** |
| `Date` | ISO 8601 with `Z` (`"2026-10-26T04:00:00.000Z"`) | identical | **MATCH** |
| date-only fields (`holidays.date`) | stored and returned as a **string**, not a Date | identical | **MATCH** |
| numbers on String paths | Mongoose cast `600001` → `"600001"` | same, via one shared Zod preprocess (`src/lib/zod-legacy.ts`) — verified on `POST /api/clients` | **MATCH** |
| booleans | real JSON booleans (`isActive`, `buttonDisabled*`) | identical | **MATCH** |
| `null` vs absent | cleared refs as `null`; absent keys stay absent | identical — a cleared ref writes `null`, an absent key is never written | **MATCH** |
| `"Nil"` sentinel | literal string `"Nil"` throughout tasks | preserved verbatim | **MATCH** |
| `__v` | present | present | **MATCH** |

Type-signature deltas on the shared entities: `attendance` 0, `tasks` 0, `leave-requests` 0,
`clients` 0, `holidays` 0, `payslips` 5 (all **added**, cause P1). TypeScript interfaces were not
trusted for any of this — every line above is from a live response.

---

## 7 · Pagination, filtering and sorting

| | OLD | NEW |
|---|---|---|
| master-data lists | no paging, no `q`, no `sort`; params ignored | opt-in `page`/`limit` adding `total`,`page`,`limit`; `q` over declared search fields; `sort=<column>.<dir>` over an allow-list |
| `/api/tasks` | always paged, default `limit=10`, `{data,total,page,totalPages,message}` | **same envelope preserved**, `totalPages` included |
| sort injection | n/a | `parseSort` maps a column id through an allow-list, so user input never reaches `.sort()` |
| search injection | `new RegExp(userInput, 'i')` — user input compiled as a **regex** | `literal()` escapes it first (`src/features/resources/list-query.ts`) |
| field projection | n/a | `?fields=a,b` — identifiers only, never an exclusion |

The regex-escaping difference is a security fix with no shape impact: `?q=` results differ only
because OLD ignored `q` entirely.

---

## 8 · What was touched

- **Databases:** `wz_cmp_new` and `wz_cmp_old` only, both created for this comparison and both
  disposable. `windzard-hrms-dev` was **never written to** — proven by the `total: 24` vs `25`
  probe in [§1](#1--how-the-comparison-was-run). No production or shared Atlas database was
  contacted.
- **Rows created:** throwaway `ZZ Cmp …` master-data rows (each deleted at the end of its own
  round trip), the blank rows OLD creates from an empty body, two `zz.*@cmp.test` accounts, and a
  handful of `"ZZ Cmp note"` field edits on seeded rows. All inside the two disposable databases.
- **Repository:** nothing committed, pushed or deployed. The only file added is this report.
- **The OLD tree** lives in the session scratchpad with its own `node_modules`; it is not in the
  repository.

---

## 9 · Limitations

1. **Browser end-to-end was not run.** Every verdict here is HTTP-level. No screen was clicked.
2. **The old side ran on Node 24**, not the Node version of its era. No behavioural difference was
   observed, but it is not the original runtime.
3. **`__Secure-` cookie prefix** appeared because the NEW server ran with `NODE_ENV=production`
   over plain HTTP. Under real https this is correct; it is an artifact of the local harness, not
   a finding.
4. **File upload bodies were not compared** beyond route presence and empty-body validation — the
   OLD tree has no upload endpoints to compare against, and the direct-to-Supabase flow needs a
   live bucket.
5. **The 409 attendance paths depend on seeded state.** A different seed would exercise the 200
   path instead. The 409 behaviour was read back from the route source to confirm it is the
   designed state machine, not a seed accident.
6. **`/api/tasks`'s 15 filter parameters** were not each exercised individually; the envelope,
   default paging and `experienceInName` were. The filter-building code is a faithful port by
   inspection.
7. **Verdicts are assigned by a rule, not by hand** (see [§10](#10--verdict-summary)). The rule
   cannot see Set-Cookie headers, so [C1](#c1--the-session-cookie-is-renamed) is called out
   separately rather than counted.
8. **Two counts in an earlier draft were estimates and were wrong.** Every number in this report
   is now computed from the recorded responses and the generated route inventories; the OLD
   surface is **102** endpoint+method pairs, not the 100 a hand-written list suggested.

---

## 10 · Verdict summary

Counted over the **130 distinct endpoint+methods** (102 OLD + 28 added; 99 shared, 3 removed), not
estimated. The rule: **BREAKING** when a request that **succeeded** on the old side now answers
with a different status or a different body shape; **COMPATIBLE** when only old-side failures or
message text moved, or when the endpoint is new.

| Verdict | Endpoint+methods | Notes |
|---|---|---|
| **MATCH** | 23 | identical status and JSON after normalisation |
| **COMPATIBLE CHANGE** | 33 | 28 new endpoints + 5 shared endpoints where only error paths or message text moved (`POST /api/users/login`, `POST /api/users/register`, `GET /api/users/currentuser`, `POST /api/tasks`, `GET /api/tasks/[taskId]`) |
| **BREAKING CHANGE — intentional** | 72 | authentication, authorization, owner scoping, payroll redaction, body validation, 404/400 semantics, cookie rename, attendance state machine, the 3 removed endpoints |
| **BREAKING CHANGE — accidental** | 2 | [P2](#p2--populate-field-removed-accidental) `GET /api/internships` nested populate · [V4](#v4--put-apitaskstracker-rejects-a-partial-body-accidental) `PUT /api/tasks/tracker` partial body. **Neither has a consumer in the new tree.** |
| **UNVERIFIED** | 0 | all 102 OLD endpoint+method pairs exercised at runtime |

> **On the 72.** That number is large because the rule is strict: an endpoint that OLD served to
> anonymous callers with a 200 and NEW answers with 401 counts as breaking, and OLD served almost
> everything to anybody. For most of those 72 the **authenticated, correctly-roled response is
> byte-identical** — the master-data lists, `currentuser`, `attendance/[id]`, the tracker and
> taskStats reads. Read the row's `Difference` column in [§4](#4--endpoint-comparison-table) before
> treating a row as work to do.
>
> `POST /api/users/login` is counted COMPATIBLE because its success body is identical; the
> **cookie rename** ([C1](#c1--the-session-cookie-is-renamed)) is a genuine break for any client
> outside the app, and no automated body comparison can see it.

**Production readiness on the contract question: yes — two one-line fixes and four intents to
confirm.** Every other difference is a deliberate hardening of an API that, as measured, served
almost every endpoint to anybody, created records from empty bodies, returned 200 for records that
did not exist, let any signed-in employee read everyone's payslips with bank and PAN details
attached, accepted a forged owner id on attendance, renamed a real user from an unauthenticated
request, and returned absolute filesystem paths in a stack trace to an anonymous caller.
