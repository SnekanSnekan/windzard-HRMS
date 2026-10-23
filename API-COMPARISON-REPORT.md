# Windzard HRMS — OLD vs NEW API parity report (runtime)

| | |
|---|---|
| **Generated** | 2026-10-22 — third pass, a read-only re-verification of the whole matrix |
| **Code under test** | working tree on `backend` **after the approved rollback** of the attempted parity fix |
| **OLD** | commit `12cbf19`, Next.js 14.0.2, 54 `route.js` files — **run live on :3201** |
| **NEW** | Next.js 16.4.0, 60 `route.ts` files, rebuilt from that tree — **run live on :3202** |
| **Machine-readable** | [api-comparison.json](api-comparison.json) |
| **Coverage** | **52 of 52 comparable endpoints runtime-tested · 0 NOT TESTED** |
| **Result** (measured parity, unchanged) | **22 PASS · 30 FAIL · 8 NEW · 2 REMOVED**, from **10 cross-cutting deviations** ([§2](#2--the-ten-deviations-behind-every-fail)) — no endpoint fails on its own |
| **Disposition** (after the TL rulings) | of those 30 FAILs: **24 ACCEPTED · 4 RESOLVED in code · 1 OPEN · 1 pending a decision**. D-17, D-7.2, D-partial and D-17-residual-a are fixed; `/api/sales-tasks/status` stays OPEN for the slug-less `POST` question (D-17-residual-b) |
| **Since measured** | **D-17 resolved in code** — 10/10 normalisation cases now match; second-pass matrix **58 PASS / 27 FAIL → 62 PASS / 23 FAIL**<br>**D-7.2 resolved in code** — **38/38 OLD vs NEW** on throwaway databases, **38/38 schema tests**<br>**D-partial resolved in code** — **49/49 OLD vs NEW**, **33/33 schema tests**<br>**D-register-status accepted** — malformed `_id` now **400**; **31/31** focused run<br>**D-17-residual-a resolved in code** (2026-10-23) — a slug-less `POST /api/status` now matches OLD exactly; **45/45 OLD vs NEW**, **32/32** schema tests |
| **Production blockers** | **none found** — see [§9](#9--blockers-and-what-to-decide) |

> **2026-10-22 — TL ruling on D-22.** A valid but non-existent record id **must return 404 Not
> Found**. The NEW behaviour is kept; the legacy 200 is not restored. D-22 is therefore an
> **approved intentional contract deviation, not a functional defect**, and it supersedes ledger
> #22 and §7.7 for this case. The measured parity result below is left exactly as recorded — a
> parity FAIL means "OLD and NEW answer differently", which is still true and still worth knowing;
> it no longer means "something to fix".
>
> **2026-10-22 — D-17 resolved in code.** The legacy Status / SaleStatus normalisation was restored
> exactly and verified **10/10** against the running old app. The four stored-row cases that failed
> below now pass, taking the second-pass matrix from **58 PASS / 27 FAIL** to **62 PASS / 23 FAIL**;
> nothing else moved. The original pre-fix evidence is kept verbatim throughout this report as the
> record of what differed. Two *missing-slug validation* differences surfaced by that work are
> **separate items**, not part of D-17 — see [§2 D-17-residual-a / -b](#d-17-residual-a--post-apistatus-with-no-slug-200-vs-400---resolved-2026-10-23).
>
> **2026-10-22 — D-7.2 resolved in code.** The legacy `number → string` cast was restored on the
> String paths and verified **38/38 against the running old app** on throwaway databases, plus
> **38/38 in-process schema tests**. `POST /api/clients` with a numeric pincode and `POST /api/payslips`
> with numeric amounts now store byte-identical strings on both sides. The fix is one shared Zod
> preprocess that converts **a number and nothing else** — `null`, booleans, objects and arrays are
> still rejected, as are over-length values and numeric ObjectId references. The pre-fix evidence
> below is kept verbatim. See [§2 D-7.2](#d-72--write-casting-number--string-is-not-implemented---resolved-2026-10-22).
>
> **2026-10-22 — TL ruling on D-23.** A malformed ObjectId on a **PUT** API returns **400 Bad Request**. The NEW behaviour is kept: the legacy 500 is **not** restored, and raw MongoDB error text is **never** exposed — the mapped message stays on every path. D-23 is therefore an **approved intentional contract deviation**, superseding ledger #23 and §7.8 for the PUT case.
>
> *Consistency note:* `DELETE /api/{resource}/{malformed id}` still answers **500 on both sides**, because the CastError is raised inside Mongoose rather than caught by a guard. The same malformed input therefore yields 400 on PUT and 500 on DELETE. Aligning DELETE is a separate decision and is **not** treated as an action item here.
>
> **2026-10-23 — D-17-residual-a resolved in code.** `POST /api/status` now accepts a body
> carrying a **name and no slug**, and the backend generates the slug from the name exactly as the
> legacy route did. Verified **45/45 OLD vs NEW** on throwaway databases — stored rows identical on
> both sides, legacy quirks included — plus **32/32** schema tests. A slug that *is* sent is still
> overwritten by the backend, which remains authoritative, and `/api/sales-tasks/status` is
> unchanged.
>
> One sub-case is an **accepted deviation**: an **explicitly blank or whitespace-only** slug keeps
> the NEW **400** where the old route answered 200 (it overwrote the blank). Omitting the slug and
> sending an empty one are different things; the 400 also keeps `PUT` consistent, since it
> validates a partial of the same schema and has always refused a blank slug.
>
> **2026-10-22 — D-partial resolved in code.** `PUT` now validates only the fields the body
> actually carries, so a partial edit updates what was sent and leaves every omitted field exactly
> as it was — which is what the legacy routes did by spreading the body into `findByIdAndUpdate`.
> Verified **49/49 OLD vs NEW** on throwaway databases plus **33/33** schema tests. `POST` is
> untouched and still requires everything it always required.
>
> One sub-case is an **accepted deviation, not a restoration**: `PUT /api/status` with **no `name`
> at all** answers **200** on the new side, where the old route crashed with **500** (it called
> `.replace()` on an absent name). There is no legacy success behaviour to reproduce there, and
> reproducing the 500 would mean deliberately reintroducing a crash.
>
> **2026-10-22 — TL ruling on D-register-status.** `PUT /api/users/register` keeps the NEW status
> codes. A malformed `_id` now answers **400** with a safe message instead of 500; a valid but
> absent id **404**, an unauthenticated caller **401**, an employee editing someone else **403**,
> and a duplicate email **400** — all preserved, with no raw MongoDB text on any path. This aligns
> the hand-written register route with the **D-23** ruling, so the same malformed input now gets
> the same answer everywhere. Verified **31/31** on a throwaway database.
>
> **2026-10-22 — D-25 `experienceInName` accepted.** The new value (the real Experience name) is the
> agreed behaviour; see [§1](#1--get-apitasks--experienceinname).

Both versions were started side by side and sent the same requests against identical data. The
first pass exercised 34 endpoints and left 18 untested; the second closed all 18, added the error
paths and swept the write-payload edge cases. **This third pass re-ran everything, unchanged,
against a freshly rebuilt NEW side** and reproduced every earlier verdict exactly. Every FAIL
traces to one of ten shared causes — three of them live in a single file.

> **Why the rebuild mattered.** A fix for D-22, D-23, D-17, D-7.2, D-partial and
> D-register-status was written and then rolled back on request. The server still running at the
> start of this pass held the *fixed* build, which answered `DELETE /api/cities/{absent id}` with
> **200**; the restored source answers **404**. The NEW side was therefore rebuilt from the current
> tree before any measurement, and the 404 was confirmed before the matrix started. Only the
> gitignored `.next/` output changed; no application code, configuration, dependency or database
> record was touched in this pass.
>
> That rolled-back work is preserved as a patch and a full file copy under the session scratchpad
> (`rollback-backup-20261022-120734/`), and it was measured to close D-22, D-23, D-17, D-7.2 and
> D-partial. It is **not** in the tree and **not** reflected anywhere in this report.

---

## Method

| | OLD | NEW |
|---|---|---|
| Source | `git archive 12cbf19` into an isolated directory outside the repo | working tree |
| Dependencies | its **own** `node_modules` (764 packages, `next@14.0.2`, `mongoose@7.5.1`) | untouched repo install (`next@16.4.0`) |
| Build / run | `next build` (exit 0) → `next start -p 3201` | `next start -p 3202` |
| Database | `mongodb://127.0.0.1:27017/**wz_parity_old**` | `mongodb://127.0.0.1:27017/**wz_parity_new**` |
| Config | own `.env` in the isolated dir (throwaway secret) | `mongo_url` overridden **in the environment** — no file was edited |
| Session | signed in as `admin@demo.com` on both sides, plus an employee session on the new side | same |

**Datasets are identical.** `wz_parity_new` was seeded with `scripts/seed.mjs` (175 documents, 23
collections), then cloned document-for-document into `wz_parity_old`, so both sides answer from the
same `_id`s and the same values. Both databases were dropped and rebuilt from that seed immediately
before the authoritative run, so no earlier probe left anything behind.

**The development database `windzard-hrms-dev` was never written to**, and the local MongoDB is not
production (`127.0.0.1`). The repo's `node_modules` was not touched — verified after the isolated
install (`next 16.4.0` in the repo, `next 14.0.2` in the sandbox). **No application code was changed
in the second pass.**

**Request bodies are shaped like the ones the old screens actually post**, not invented payloads, so
a rejection below means the new API would really turn that screen away. Where a body was
deliberately partial or malformed, the case says so.

---

## 1 · `GET /api/tasks` — `experienceInName`

### ✅ The field is back (it was the first pass's one FAIL)

The new route omitted the `experienceInName` field that the legacy route added to every task row. Blueprint ledger **#25** records it as *"always `"Unknown"`"* with the decision **Keep**, so its absence was a §7 contract break. The field is back on every row; what it *contains* is now deliberately different — see the next section.

**What the old code actually did** (`src/app/api/tasks/route.js:225-238`): it built a map of Experience `_id` → `name`, then looked that map up with the **populated** `experienceIn` document instead of its id, so the lookup never hit and the `|| 'Unknown'` fallback always won. Its other branch, `experienceIn === 'Nil'`, is dead — the field is an ObjectId ref defaulting to `null` in **both** versions (`src/models/Task.js:77-81` ≡ `src/models/Task.ts:77-81`), so it can never be that string.

**Measured against the running old app** before writing any code:

| Probe | Old result |
|---|---|
| 24 seeded rows, all with a real `experienceIn` ref (populated to `{_id, name:"Freshers"}`) | `experienceInName` = `"Unknown"` on 24/24 |
| one row forced to `experienceIn: null` | still `"Unknown"` |
| key present on every row | yes |

---

### ⚠️ Intentional deviation — `experienceInName` now carries the real Experience name

**Date:** 2026-10-22 · **Supersedes** ledger #25's *Keep* for this field · **Scope:** `GET /api/tasks` only.

The constant was first reproduced exactly, bug and all. It is now **deliberately fixed**: the field returns the name of the task's populated Experience, and `"Unknown"` **only** when `experienceIn` is `null` or missing.

```ts
const tasksWithExperienceNames = tasks.map((task) => {
  const row = task.toObject();
  const experience = row.experienceIn as { name?: string } | null | undefined;
  return { ...row, experienceInName: experience?.name || "Unknown" };
});
```

**Why this one is safe to diverge on**

- The old value carried **no information**: it was the same literal on every row, including rows whose Experience was already in the payload.
- **No caller depends on it.** The tasks table renders `experienceIn.name` itself (`src/features/tasks/components/tasks-table.tsx:121`); nothing in the app reads `experienceInName`.
- The field's **type, name, position and presence are unchanged** — a string on every row, `"Unknown"` for the empty case, so a consumer that only displayed it keeps working.
- The dead `"Nil"` branch is still not produced.
- The demo-mode mock was changed to the same rule (`src/mocks/modules/tasks.ts:255-258`), so the in-browser demo and the API agree.

**Everything else on this endpoint is unchanged:** `/api/tasks/{userId}` never carried the field and still does not; the envelope, paging, filters, sort order, messages and every other field are untouched.

**Runtime evidence — both servers, identical isolated data** (`scratchpad/experiencetest.mjs`, **27/27 pass**). The two databases hold clones of one seed; for the empty case a single task with `experienceIn: null` was inserted into **both** with the same `_id` (`000000000000000000000777`) and removed afterwards, leaving 24 rows on each side:

```
rows                      OLD 25 | NEW 25     same ids, none only on one side
rows WITH an Experience   24
  NEW experienceInName    follows the row: {"Freshers","Information Technology","Operations","Sales","Telecalling"}
  OLD experienceInName    {"Unknown"} on all 24  ← the legacy bug, still there on the old side
row with experienceIn null (same _id on both)
  OLD "Unknown"  |  NEW "Unknown"
field present on every row: True      "Nil" ever produced: False
every OTHER field identical to OLD, all 25 shared rows: True   (same key set, incl. CurrentOrganisation)
envelope  message/page identical · total = each side's own row count · totalPages = ceil(total/limit) · page size honoured
```

Two exclusions, both artefacts of the **earlier** parity run and asserted explicitly rather than hidden: `assignedDate`, which that run re-stamped on each side ~255 ms apart, and (before the databases were re-seeded mid-session) two `candidateName: "Nil"` rows its CRUD round trip had created only in `wz_parity_new`.

**Re-confirmed in the second pass** on the freshly re-seeded databases, as deviation **D-25**:

```
rows old/new 24 24   same ids True   rows with differing field sets 0
OLD experienceInName  {"Unknown"}
NEW experienceInName  {"Freshers","Information Technology","Operations","Sales","Telecalling"}
NEW value equals the populated experienceIn.name on every row: True
message "Filtered tasks fetched successfully" on both
```

---

## 2 · The ten deviations behind every FAIL

### D-22 · A missing id answers 404, not 200 — **ACCEPTED (TL ruling, 2026-10-22)**

> **TL ruling, 2026-10-22:** a valid but non-existent record id **must return 404 Not Found**. Keep
> the NEW behaviour; do not restore the legacy 200. This supersedes ledger #22 and §7.7 for this
> case. D-22 is an **approved intentional contract deviation, not a functional defect**.

The original ledger position, and the measurement that found the difference, are kept below
unchanged as the record of what was compared.

> Ledger **#22**: *"Update or delete of a missing id → 200"* — decision **Keep** *(superseded by the ruling above)*.
> §7.7: *"`findByIdAndUpdate` and `findByIdAndDelete` return `null`, and the routes answer 200 as they do today."*

Measured on all 18 resources:

```
DELETE /api/cities/0123456789abcdef01234567
  OLD  200  "City deleted successfully"
  NEW  404  "No record found"

DELETE /api/users/0123456789abcdef01234567
  OLD  200  "User deleted successfully"
  NEW  404  "No user found"

PUT /api/states {_id: "0123456789abcdef01234567", name: "…"}
  OLD  200  "State Update Successfully"
  NEW  404  "No record found"
```

Source: [src/server/crud/resource-route.ts:324](src/server/crud/resource-route.ts#L324) (DELETE) and
[:230](src/server/crud/resource-route.ts#L230) (PUT), [src/app/api/tasks/route.ts](src/app/api/tasks/route.ts)
(DELETE by body), `src/app/api/users/[userId]/route.ts`.

**It is the shared CRUD builder, not a project-wide policy.** The hand-written attendance route
still matches the old behaviour exactly:

```
DELETE /api/attendance/0123456789abcdef01234567
  OLD  200  "Attendance deleted successfully"
  NEW  200  "Attendance deleted successfully"   ✅
```

**Open point left by the ruling:** that attendance route is now the one place that still answers
200 for a missing id, so it no longer matches the ruling the other 23 endpoints follow. Aligning it
is a separate decision and is **not** treated as an action item here.

### D-23 · An invalid id on `PUT` answers 400, not 500 — ✅ ACCEPTED (TL ruling, 2026-10-22)

> **TL ruling, 2026-10-22:** a malformed ObjectId on a PUT API returns **400 Bad Request**. Keep
> the NEW behaviour; do not restore the legacy 500 and do not expose raw MongoDB errors. This
> supersedes ledger #23 and §7.8 for the PUT case. **Both halves are now settled** — the status
> (400) by this ruling, the mapped message by §8 earlier.
>
> The measurement below is kept unchanged as the record of what differed.

> Ledger **#23**: *"Invalid id → 500"* — decision **Keep** *(superseded by the ruling above)*.

`DELETE` honours it — both sides return **500**. `PUT` does not:

```
PUT /api/states {_id: "not-an-object-id", name: "…"}
  OLD  500  "Cast to ObjectId failed for value \"not-an-object-id\" … for model \"State\""
  NEW  400  "An id is required"
```

The guard at [src/server/crud/resource-route.ts:216](src/server/crud/resource-route.ts#L216) runs
before the update. Measured on `/api/states`, `/api/cities`, `/api/departments`, `/api/notices`.

The **message** difference on the 500 path is the approved §8 change (no raw database text): the old
app leaked the model name in a CastError, the new one answers `"Could not delete the record"`.

### D-17 · Status names are no longer lower-cased, and the slug is no longer re-derived — ✅ RESOLVED

> **Resolved 2026-10-22.** The legacy behaviour was restored in
> [src/server/crud/master-data.ts](src/server/crud/master-data.ts) via a new `write` hook on
> [src/server/crud/resource-route.ts](src/server/crud/resource-route.ts) — +82/−3 across those two
> files, D-17 only. **10/10 normalisation cases now match the old app**, including both quirks: a
> padded name still yields `-zzpdelta-pad-`, and a run of spaces still collapses to one dash in the
> slug while the stored name keeps all of them. The slug is derived from the **untrimmed** body
> value, because the legacy route ran before Mongoose trimmed the field.
>
> The measurement below is the original pre-fix comparison, kept as the record of what differed.

> Ledger **#17**: *"Status names are lower-cased on create"* — decision **Keep** *(honoured again)*.

Same request, both servers, read back from the database:

| | OLD stores | NEW stores |
|---|---|---|
| `POST /api/status {name:"ZZP Status", slug:"ZZPStatus"}` | `name "zzp status"`, `slug "zzp-status"` | `name "ZZP Status"`, `slug "ZZPStatus"` |
| `PUT` the same row to `"ZZP Status Edited"` | `slug "zzp-status-edited"` | `slug "ZZPStatusEdited"` |
| `POST /api/sales-tasks/status {name:"ZZP SStatus"}` | `name "zzp sstatus"` | `name "ZZP SStatus"` |

The old routes rewrite both fields server-side (`old-app/src/app/api/status/route.js:28-29` and
`:49`; `sales-tasks/status/route.js:26,46`), ignoring the slug the form computed. The new
`master-data.ts` config has no equivalent step, so whatever the client sent is what is stored.
Ledger #17 itself notes that the stats widget counts Title-Case literals — rows written by the two
versions will group differently inside one collection.

**After the fix, measured on the same two servers:**

| Case | OLD stores | NEW stores |
|---|---|---|
| `POST /api/status "ZZPALPHA Beta"` | `name "zzpalpha beta"`, `slug "zzpalpha-beta"` | **identical** |
| `PUT /api/status "ZZPALPHA Beta Edited"` | `name "ZZPALPHA Beta Edited"`, `slug "zzpalpha-beta-edited"` | **identical** |
| `POST /api/status "  ZZPDELTA Pad  "` | `name "zzpdelta pad"`, `slug "-zzpdelta-pad-"` | **identical** |
| `POST /api/status "ZZPGAMMA   Multi   Space"` | `name "zzpgamma   multi   space"`, `slug "zzpgamma-multi-space"` | **identical** |
| `POST /api/sales-tasks/status` + slug sent | `name "zzpalpha beta"`, `slug "ZZPALPHABeta"` (kept) | **identical** |
| `PUT /api/sales-tasks/status` | `name "ZZPALPHA Beta Edited"`, `slug "zzpalpha-beta-edited"` | **identical** |

10 of 10 normalisation cases PASS. Re-verified unchanged at the same time: D-22 still 404 on all 22
missing-id cases, D-25 unchanged, `GET /api/status` contract unchanged, and an employee still gets
403 on `POST`/`PUT /api/status`.

### D-17-residual-a · `POST /api/status` with no slug: 200 vs 400 — ✅ **resolved 2026-10-23**

**Separate from D-17 — a validation difference, not a normalisation one.**

> ✅ **Resolved in code, verified 45/45 OLD vs NEW and 32/32 on the schemas.** The evidence below
> is the **original pre-fix measurement**. What the same probes answer now — stored rows, both
> sides identical:
>
> ```
> POST {name:"ZZ ResA Alpha"}            name "zz resa alpha"            slug "zz-resa-alpha"
> POST {name:"ZZ ResA   Multi   Space"}  name "zz resa   multi   space"  slug "zz-resa-multi-space"
> POST {name:"  ZZ ResA Pad  "}                                          slug "-zz-resa-pad-"
> ```
>
> `statusSchema.slug` became `name("Slug").optional()` — only the *must be present* rule is
> dropped, so a slug that **is** sent is validated as before and is still overwritten by the
> backend. `statusWrite.create` already derived the slug from the name, so nothing else changed.
>
> **Accepted sub-deviation:** an **explicitly blank** slug (`{name, slug:""}`) keeps the NEW
> **400** where OLD answered 200. Approved 2026-10-23 — omitting a value and sending an empty one
> are different things, and `PUT` validates a partial of this same schema and has always refused a
> blank slug.

```
POST /api/status  {"name":"ZZPZETA Noslug"}
  OLD  200  stores name "zzpzeta noslug", slug "zzpzeta-noslug"  (generated)
  NEW  400  {"message":"Slug is required"}
```

The server generates the slug again, but `statusSchema` still obliges the client to send one it
will throw away (`slug: name("Slug")` in
[src/features/master-data/schemas.ts](src/features/master-data/schemas.ts)). **No UI impact** —
`StatusForm.js:38` always computes and sends a slug.

### D-17-residual-b · `POST /api/sales-tasks/status` with no slug: 500 vs 400

**Not a D-17 item at all. OPEN, part of the wider validation question.**

```
POST /api/sales-tasks/status  {"name":"ZZPETA2 Noslug"}
  OLD  500  "SaleStatus validation failed: slug: Path `slug` is required."
  NEW  400  "Slug is required"
```

Both reject the request and store nothing; only the status code and message differ. The legacy
sale-status create never generated a slug either, so this is the generic Zod-rejects-before-Mongoose
difference, listed here only because the D-17 probe surfaced it.

### D-25 · `experienceInName` carries the real Experience name — **accepted, documented in [§1](#1--get-apitasks--experienceinname)**

### D-29 · Login no longer distinguishes "User not found" from "Invalid password" — **hardening against an explicit Keep**

> Ledger **#29**: *"Login reveals 'User not found' vs 'Invalid password'"* — **Keep wording (ICPR)**, add a rate limit. *"Change the wording only on request."*
> §8 line 539: *"Login message wording is unchanged (ICPR)."*

| Case | OLD | NEW |
|---|---|---|
| wrong password | 400 `"Invalid password"` | 401 `"Invalid email or password"` |
| unknown email | 400 `"User not found"` | 401 `"Invalid email or password"` |
| missing password | 400 `"Illegal arguments: undefined, string"` | 400 `"Password is required"` |
| empty body | 400 `"User not found"` | 400 `"Email is required"` |

Blocking account enumeration is a genuine improvement, and the rate limiter the ledger *did* ask for
is in place (per-IP 20, per-account 5, 15-minute window). The point here is narrow: the blueprint
says this particular wording change needs to be asked for first, and it was made.
**This needs a yes or a revert, not a bug fix.**

### D-7.2 · Write casting `number → string` is not implemented — ✅ **resolved 2026-10-22**

> §7.2: *"number → string (`String(n)`, so `NaN` becomes `"NaN"`)"*

> ✅ **Resolved in code on 2026-10-22, verified 38/38 OLD vs NEW and 38/38 on the schemas.**
> The evidence immediately below is the **original pre-fix measurement**, kept as the record of
> what differed. What the same probes answer now:
>
> ```
> POST /api/clients {pincode: 600001, mobile: 9876543210}
>   OLD  200  stored "600001" / "9876543210"
>   NEW  200  stored "600001" / "9876543210"     ← identical
>
> POST /api/payslips, nine numeric amounts
>   OLD ≡ NEW on every one: "100" "2" "1800" "75.5" "0" "250" "42000" "2125" "39875"
> ```
>
> The fix is a single shared preprocess, `legacyNumber` in
> [src/lib/zod-legacy.ts](src/lib/zod-legacy.ts) — `typeof value === "number" ? String(value) : value`,
> which is precisely what Mongoose's `String` SchemaType did. It is deliberately **not**
> `z.coerce.string()`, which would also swallow `null`, booleans, objects and arrays and weaken
> validation far beyond §7.2. Applied to the String-path helpers (`str`/`dateish` in
> [hr-records.ts](src/server/crud/hr-records.ts), `name()`/`text()` in
> [master-data/schemas.ts](src/features/master-data/schemas.ts), the local `text()` helpers in the
> tasks and jobs schemas) and to the few affected inline fields. **Still rejected:** `null`, `{}`,
> `[1,2]`, `true`, a value over `max()`, and a numeric ObjectId reference — all 400.
> **Not touched:** ObjectId refs, booleans, arrays, enums and the auth schemas; a numeric login
> password is still refused. `D-17`, `D-22` and `D-25` were re-verified unchanged in the same run.
>
> **`employeeLetter.salary` and `internship.stipend` are NEW-only fields, not parity failures.** On
> the numeric probe the NEW side stores `"42000"` and `"17500"` while the OLD side stores nothing —
> because neither path exists on the `12cbf19` models, so Mongoose drops them there. There is no
> legacy behaviour to match. `internship.registerNumber` exists on both models and is the casting
> control for that pair; it matches byte for byte.

```
POST /api/clients {clientName:"ZZP Numeric", pincode: 600001, mobile: 9876543210}
  OLD  200  "Company created successfully"    stored pincode "600001", mobile "9876543210"
  NEW  400  "Invalid input: expected string, received number"

POST /api/payslips {netEarnings: 54321, totalEarnings: 60000, status:"…"}
  OLD  200  "payslip created successfully"    stored "54321", "60000"
  NEW  400  "Invalid input: expected string, received number"
```

The Zod string schemas have no coercion step. **The new UI is unaffected** — it posts strings
everywhere; the only `type="number"` left in the tree is inside a comment
([src/features/letters/internship-form.tsx:67](src/features/letters/internship-form.tsx#L67)). This
bites non-UI clients and any replay of recordings from the old antd forms, whose `InputNumber`
fields posted numbers.

### D-partial · A partial `PUT` body is rejected where the old route accepted it — ✅ **resolved 2026-10-22**

> ✅ **Resolved in code, verified 49/49 OLD vs NEW and 33/33 on the schemas.** The evidence below
> is the **original pre-fix measurement**, kept as the record of what differed. What the same
> probes answer now:
>
> ```
> PUT /api/holidays {_id, reason}          OLD 200 ≡ NEW 200   date preserved, reason updated
> PUT /api/status   {_id, name}            OLD 200 ≡ NEW 200   slug re-derived, description preserved
> PUT /api/sales-tasks/status {_id, name}  OLD 200 ≡ NEW 200   slug re-derived, description preserved
> ```
>
> `PUT` parses with a partial of the create schema; a field that **is** sent is validated exactly
> as on create, and a field that is **not** sent never reaches the update. `POST` is unchanged.
>
> **Accepted sub-deviation:** `PUT /api/status` with **no `name`** answers **200** (NEW) where the
> old route crashed with **500**. Approved 2026-10-22 — there is no legacy success behaviour to
> reproduce, and restoring the 500 would mean restoring a crash.

```
PUT /api/holidays {_id, reason:"…"}    OLD 200 "Holiday Updated Successfully"  →  NEW 400 "Date is required"
PUT /api/status   {_id, name:"…"}      OLD 200 "Status Update Successfully"    →  NEW 400 "Slug is required"
```

[resource-route.ts:213](src/server/crud/resource-route.ts#L213) validates the body against the full
create schema. **No screen breaks**: the old admin forms post the whole record
(`StatusForm.js:38-40`, `HolidayForm.js:53-57`), and a full-body `PUT` passes on both sides in this
run. Low risk, but it is a contract change.

### D-9 · Anonymous sign-up lands deactivated — **approved, no action**

```
POST /api/users/register {name:"ZZP Shape Probe", email:…, password:…}
  OLD  200 "User created successfully"
       stored: userType "employer", isAdmin false, isActive true, activeStatus "true"
       → the account signs in immediately
  NEW  200 "Account created. An admin will activate it before you can sign in."
       stored: userType "employee", isAdmin false, isActive false, activeStatus "inactive"
       → login answers 403 "User is inactive , please contact admin"
```

Decision **D9** and ledger **#2**. Worth recording: the old row carried **no name at all** — the
legacy form posts `name`, which is not in the User schema, so Mongoose dropped it. The new route
splits it into `firstName`/`lastName`, which is the one extra field an edited user document shows on
the new side.

### D-register-status · `PUT /api/users/register` answers 404 / 500 where the old route answered 403 — ✅ **ACCEPTED**

> ✅ **TL-approved 2026-10-22 — the NEW status codes are kept**, and the invalid-id path has since
> been corrected from 500 to **400**. The evidence below is the **original measurement**. Current
> behaviour:
>
> ```
> malformed _id   400 "An id is required"                       (was 500)
> missing row     404 "No user found"
> anonymous       401 "Please log in to continue"
> employee, other user  403 "You do not have permission to do this"
> duplicate email 400 "That email or mobile number is already in use"
> ```
>
> The 400 aligns this hand-written route with the **D-23** ruling, which already approved 400 for a
> malformed ObjectId on the shared `PUT` routes. The format guard runs **after** the ownership
> check, so an employee sending another user's id is still refused with 403 and the route never
> reveals whether the id it rejected was well formed. No raw MongoDB text on any path.
> Verified **31/31** on a throwaway database.

```
missing id   OLD 403 "No user found"            →  NEW 404 "No user found"      (same message, new status)
invalid id   OLD 403 <raw CastError text>       →  NEW 500 "Could not update the user"
```

The old route returned 403 from a single catch block. The message mapping is the approved §8 change;
the status codes are not covered by any ledger row.

### D-empty-ref · An empty reference is stored as `null` instead of crashing — **new matches §7.2, old never did**

```
POST /api/cities {name:"ZZP Empty Ref", state:""}
  OLD  500  "City validation failed: state: Cast to ObjectId failed for value \"\""
  NEW  200  "City created successfully"   stored state: null
```

§7.2 specifies `'' → null`. Recorded for completeness; no action expected.

---

## 3 · What the second pass tested, and what passed

All 18 endpoints the first pass could not reach:

| Endpoint | Exercised |
|---|---|
| `/api/cities/[cityId]` · `/api/clients/[clientId]` · `/api/departments/[departmentId]` · `/api/designations/[designationId]` · `/api/events/[eventId]` · `/api/experiences/[experienceId]` · `/api/holidays/[holidayId]` · `/api/notices/[noticeId]` · `/api/status/[statusId]` · `/api/sales-tasks/status/[statusId]` | create → read → update → delete → confirm-gone on **both** servers, plus missing-id, invalid-id and anonymous deletes |
| `/api/payslips/[payslipId]` · `/api/employee-letters/[employeeLetterId]` · `/api/internships/[internshipId]` · `/api/users/[userId]` | the same, plus the new-only `GET` |
| `/api/users/login` | valid, wrong password, unknown email, missing password, empty body; cookie flags |
| `/api/users/logout` | status, message, cookie clearing |
| `/api/users/register` | anonymous sign-up, duplicate email, follow-up login, stored row, authenticated `PUT`, missing and invalid id |
| `/api/tasks/employee-tasks` | with a file and with none |

### Clean passes

| Case | Both sides |
|---|---|
| `POST /api/users/login` (valid) | 200 · `"Login successful"` · `token` cookie set |
| `POST /api/users/logout` | 200 · `"Logout Successfully"` · `token=; Max-Age=0` |
| `POST /api/tasks/employee-tasks` (with a file) | 200 · `"Tasks added successfully"` · envelope `{message, newlyCreatedTasks}` · **47 identical fields** · `files: "zzp-parity.pdf"` |
| `POST /api/tasks/employee-tasks` (no files) | identical, and both store the literal `files: "nil"` |
| `POST /api/users/register` (duplicate email) | 400 · `"User already exists"` |
| create → update → delete → confirm-gone | identical status, message and envelope on all 10 master-data resources and all 3 HR resources |
| `DELETE /api/users/{id}` | 200 · `"User deleted successfully"` · row gone on both |
| unknown keys on create (§7.1) | stripped silently on both |
| `files: []` into an array path | stored `[]` on both |

The new cookie carries the hardening ledger #28 asked for, confirmed live:

```
OLD  token=…; Path=/; HttpOnly
NEW  token=…; Path=/; Expires=…; Max-Age=86400; Secure; HttpOnly; SameSite=lax
```

---

## 4 · What passed in the first pass

34 endpoints matched on **status code, exact message, envelope keys, data kind, row count and every field name and type** of the returned documents. Modules covered end to end:

| Module | Endpoints compared live |
|---|---|
| Users / auth | `/api/users`, `/api/users/allusers`, `/api/users/currentuser` |
| Master data | `/api/states`, `/api/cities`, `/api/departments`, `/api/designations`, `/api/experiences`, `/api/status`, `/api/sales-tasks/status`, `/api/clients`, `/api/holidays` |
| Notices & events | `/api/notices`, `/api/events` |
| HR documents | `/api/leave-requests` (+ by user), `/api/payslip-requests` (+ by user), `/api/payslips`, `/api/employee-letters`, `/api/internships` |
| Attendance | `/api/attendance` (+ by user), `/api/attendance/todayattendance` (+ by user) |
| Tasks | `/api/tasks/taskStats` (+ by user), `/api/tasks/tracker` (+ by task), `/api/tasks/{userId}` |
| Sales | `/api/sales-tasks` (+ by user) |

**`GET /api/sales-tasks` matches byte for byte** — old and new both return `"All Sales Task Fetched Successfully"`, confirming the earlier one-word fix landed correctly.

**`GET /api/users/currentuser`**: the first pass compared an anonymous old call against an authenticated new one and flagged it. Re-run with **both sides logged in**, it matches exactly — `"Current user fetched successfully"`, 36 user fields on each side.

> Several of those endpoints were passed on their **happy path only**. The second pass sent their
> error paths for the first time, which is why 13 of them now carry a FAIL against D-22, D-23, D-17
> or D-7.2. Their happy paths still match exactly.

---

## 5 · Authentication, authorization and sensitive data — measured

### The old app enforced nothing, confirmed live

Anonymous requests to the running old server returned real data:

| Anonymous `GET` | OLD (:3201) | NEW (:3202) |
|---|---|---|
| `/api/users/allusers` | **200 — 10 user records** | **401** |
| `/api/payslips` | **200 — 10 payslips** | **401** |
| `/api/tasks` | **200 — 10 tasks** | **401** |
| `/api/employee-letters` | **200 — 4 letters** | **401** |
| `/api/attendance` | **200 — 54 records** | **401** |
| anonymous `POST /api/states` | **200 — row created** | **401** |

### Anonymous deletes — added by the second pass

| | OLD | NEW anonymous | NEW employee | NEW admin |
|---|---|---|---|---|
| `DELETE /api/states/{id}` | **200 — deleted** | 401 | 403 `"You do not have permission to do this"` | reaches the route |
| `DELETE /api/users/{id}` | **200 — deleted** | 401 | 403 | reaches the route |
| `DELETE /api/payslips/{id}` | **200 — deleted** | 401 | 403 | reaches the route |
| `DELETE /api/departments/{id}` | **200 — deleted** | 401 | 403 | reaches the route |

The old app deleted records for a caller with no cookie at all, on every resource tested. Two more
new-side guards with no old equivalent:

- `DELETE /api/users/{own account}` → **400 `"You cannot delete your own account"`**
- the new-only `GET /api/{resource}/{id}` on payslips, employee letters, internships and users
  returns 200 with the record (old: **405**, no such method) — additive, nothing removed.

### Privilege escalation, reproduced and blocked (ledger #3)

```
OLD  PUT /api/users/register  {_id: <employee>, userType:"employer", isAdmin:true}   (no cookie)
     -> 200 "User data updated successfully"
     -> employee@demo.com is now userType=employer isAdmin=True

NEW  same request, same body, no cookie
     -> 401 "Please log in to continue"
     -> employee@demo.com unchanged: userType=employee isAdmin=False
```

This was run only against the throwaway `wz_parity_old` database.

### Employee scoping on the new side

| Endpoint | Employee | Admin |
|---|---|---|
| `/api/payslips` | 200, **2 rows (own)** | 200, 10 rows |
| `/api/employee-letters` | 200, **1 row (own)** | 200, 4 rows |
| `/api/internships` | 200, **0 rows (own)** | 200, 2 rows |
| `/api/job-applications` | **403** | 200 |

No employee response contained `password`, `accountNumber`, `panNumber`, `aadhaar` or `bankName` as a key. The old app had no equivalent protection at any level.

---

## 6 · Inventory differences (unchanged from the static pass)

**Old-only, both approved drops:** `GET /api/payslips/CalculatePayslipTotal` (ledger #8) and `POST /api/tasks/admin` (ledger #9) — each returned 500 in the old app.

**Removed for security:** `POST /api/users/allusers`, which stored the password in plaintext and echoed it back (ledger #4).

**New-only (outside parity scope):** the five recruitment routes, `/api/letter-templates`, `/api/letter-snapshots`, `/api/users/change-password`.

**Additive:** `GET` added to four previously `DELETE`-only `[id]` routes; the old `DELETE` behaviour is unchanged.

**Models:** User 67 fields identical, Task 45 identical, 17 more identical; `EmployeeLetter.salary` and `Internship.stipend` added; three dead old models dropped; four new models.

---

## 7 · Intentional security improvements — never to be reproduced

| # | Old (reproduced live where marked ✔) | New | Ledger |
|---|---|---|---|
| 1 | ✔ No auth on any route — anonymous reads **and deletes** succeeded | `requireUser` / `requireAdmin` everywhere | #1 |
| 2 | ✔ Anonymous `PUT /api/users/register` could grant admin | 401 | #3 |
| 3 | `POST /api/users/allusers` stored plaintext passwords and echoed them | endpoint removed | #4 |
| 4 | ✔ Self-registration produced an immediately usable **employer** account | lands deactivated as an employee | #2 / D9 |
| 5 | Raw `$regex` from user input (ReDoS) | escaped literal substring | #16 |
| 6 | ✔ Cookie without `secure` / `sameSite` / `maxAge` | all three set | #28 |
| 7 | No login rate limit | per-IP (20) and per-account (5) limiter, 15-minute window | §8 |
| 8 | ✔ Raw database error text returned (CastError naming the model) | mapped message, detail logged server-side | §8 |
| 9 | ✔ Any employee could read all payslips, letters, internships | owner-scoped rows | §8 |
| 10 | ✔ Any caller could delete any record | 401 anonymous, 403 employee, self-deletion refused | §8 |

D-29 is listed under §2 rather than here: it is a hardening, but one the blueprint said to ask about
first.

---

## 8 · NOT TESTED

- **No API endpoint is left untested.** All 52 comparable endpoints were exercised against both
  running servers; the 10 new-only and removed routes have no counterpart to compare.
- **PDF rendering and Firebase Storage uploads** are still not exercised. They are client-side paths
  with no comparable API endpoint, and Storage is out of scope for an isolated run.
- **`PUT` missing-id / invalid-id behaviour was measured on four collection routes**
  (`states`, `cities`, `departments`, `notices`), not on all of them. The handler is shared, so the
  rest almost certainly behave the same — but that is inference, not measurement, and the JSON says
  so.
- **Date and time-zone casting** (§7.2, `"YYYY-MM-DDTHH:mm"` → server-local) was not swept field by
  field.

---

## 9 · Blockers and what to decide

### Production blockers: none found

Measured, not assumed. Across all 52 comparable endpoints this pass found **no** crash, no data
loss, no unauthorised read or write, and no endpoint that fails to serve its own screen. Every
authorization check held: anonymous callers get 401 on every protected route, employees get 403 on
every admin-only route, row scoping holds on payslips, letters and internships, and no employee
response carried `password`, `accountNumber`, `panNumber`, `aadhaar` or `bankName`. The earlier
blockers — no auth anywhere, anonymous privilege escalation, plaintext passwords — are all
reproduced as *fixed* ([§7](#7--intentional-security-improvements--never-to-be-reproduced)).

The 30 FAILs are **contract deviations from the ledger, not defects**: they appear only on error
paths (a missing or malformed id), on stored-value details (status casing), or on payload shapes
the current UI never sends (numeric fields, partial bodies).

**After the TL rulings, 24 of the 30 are closed; D-17, D-7.2, D-partial and D-17-residual-a have
since been fixed in code.** What is left, in order:

1. **D-17-residual-b** (1 endpoint) — **now the only open item.** 500-vs-400 on a slug-less
   sale-status create; part of the wider validation question, not a D-17 item.
2. **D-29** (1 endpoint) — **pending your decision**: confirm the generic login message, or revert
   the wording and keep the limiter. Left untouched.
3. **D-17-residual-a** — ✅ **resolved 2026-10-23**, **45/45** OLD vs NEW and **32/32** on the
   schemas. A slug-less `POST /api/status` now stores exactly what the old app stored. Its
   blank-slug sub-case is an **accepted** deviation (NEW 400), not an outstanding item.
4. **D-17** — ✅ **resolved 2026-10-22**, 10/10 verified. It was the only cause that changed stored
   data, so closing it also ends the growing divergence between rows written by the two versions.
5. **D-7.2** — ✅ **resolved 2026-10-22**, **38/38** OLD vs NEW and **38/38** on the schemas.
   Numeric payloads are cast and stored exactly as the old API did, with no other validation
   relaxed.
6. **D-partial** — ✅ **resolved 2026-10-22**, **49/49** OLD vs NEW and **33/33** on the schemas.
   Its one name-omitted sub-case is an **accepted** deviation (NEW 200 where the old route crashed
   with 500), not an outstanding item.
7. **D-22**, **D-9**, **D-23**, **D-25**, **D-empty-ref**, **D-register-status** — **approved; no
   action.** D-22 (404) and D-23 (400 on a malformed PUT id) were ruled on 2026-10-22;
   D-register-status applies that same 400 to the register route; D-25 `experienceInName` is the
   accepted improvement.

An earlier, broader fix covering D-7.2, the two residuals and part of D-29 was written, measured
against both servers and then rolled back on request; it took the second pass from 27 FAIL to 6,
the remaining 6 being D-29 (held for your approval) and D-9 (approved). It is held in the session
backup and is not part of the code this report describes. Its D-7.2 portion has since been
superseded by the narrower `legacyNumber` preprocess now in the tree.

---

### Reproduction

```
# old, isolated
git archive 12cbf19 | tar -x -C <sandbox>/old-app
cd <sandbox>/old-app && npm install && npx next build && npx next start -p 3201
#   .env: mongo_url=mongodb://127.0.0.1:27017/wz_parity_old

# new
mongo_url="mongodb://127.0.0.1:27017/wz_parity_new" npx next start -p 3202
```

Evidence: [api-comparison.json](api-comparison.json) holds every case from both passes with each
side's status, message, envelope, row count, stored values and field/type map — under
`runtime_pass2` and each endpoint's `runtime2` key.
