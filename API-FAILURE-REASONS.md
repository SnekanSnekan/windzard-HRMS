# Windzard HRMS — 30 FAIL reason analysis

| | |
|---|---|
| **Generated** | 2026-10-22 (read-only; no code, config, dependency or database record was changed) |
| **Source of evidence** | the third runtime pass — OLD `12cbf19` on `:3201` and the current `backend` tree on `:3202`, both answering from two throwaway databases cloned from one identical 175-document seed |
| **Companions** | [API-COMPARISON-REPORT.md](API-COMPARISON-REPORT.md) · [api-comparison.json](api-comparison.json) |
| **Verdict** | **0 production blockers.** 30 endpoints carry a parity FAIL; after the TL rulings **24 are ACCEPTED**, **4 are RESOLVED in code**, **1 remains open**, **1 awaits a decision** |
| **Latest rulings** | **D-22 approved** — a valid but non-existent record id returns **404**. **D-23 approved** — a malformed ObjectId on PUT returns **400**, and raw MongoDB errors are never exposed. **D-25 accepted.** **D-register-status approved** — the same 400 now applies to `PUT /api/users/register`. **D-partial's name-omitted status PUT accepted** (NEW 200 where OLD crashed 500). All NEW behaviours kept |
| **Since measured** | **D-17 resolved in code** — 10/10 normalisation cases now match; second-pass matrix **58 PASS / 27 FAIL → 62 PASS / 23 FAIL**. Two *missing-slug validation* differences are tracked separately as **D-17-residual-a / -b**.<br>**D-7.2 resolved in code** (2026-10-22) — **38/38 OLD vs NEW** on throwaway databases and **38/38 in-process schema tests**; `tsc --noEmit` clean, `next build` exit 0.<br>**D-partial resolved in code** (2026-10-22) — **49/49 OLD vs NEW** and **33/33 schema tests**.<br>**D-register-status accepted** (2026-10-22) — malformed `_id` corrected from 500 to **400**; **31/31** focused run.<br>**D-17-residual-a resolved in code** (2026-10-23) — a slug-less `POST /api/status` matches OLD exactly; **45/45 OLD vs NEW** and **32/32 schema tests**. An explicitly blank slug keeps the NEW **400** as an accepted deviation |

> **Parity FAIL ≠ defect.** A FAIL in this document means one thing only: *OLD and NEW answered
> differently on identical data.* That measurement is preserved exactly as taken, because it is the
> record of what was compared. Whether a difference is **wrong** is a separate column — and for
> D-22 the TL has now ruled that the new answer is **right**.

---

## Why 30 FAILs come from 10 root causes

A FAIL is recorded **per endpoint**, but no endpoint fails on its own logic. Each one inherits a
difference from shared code, and several inherit more than one:

```
10 root causes  →  39 endpoint-level attributions  →  30 distinct endpoints
```

| | |
|---|---|
| 22 endpoints carry exactly 1 cause | 22 attributions |
| 7 endpoints carry 2 causes | 14 attributions |
| 1 endpoint (`/api/cities`) carries 3 causes | 3 attributions |
| **Total** | **39 attributions across 30 endpoints** |

Three causes come from **one file**, `src/server/crud/resource-route.ts`, which 9 master-data and 6
HR resources all share — so a single `if` statement in it is counted 23 times. That is why the FAIL
count is large and the fix surface is small.

| # | Cause | Endpoints | Class | Status | Action | Priority |
|---|---|---|---|---|---|---|
| **D-22** | Missing id answers 404, not 200 | **23** | contract | ✅ **ACCEPTED** (TL, 2026-10-22) | **Keep New** | — |
| **D-17** | Status `name` not lower-cased, `slug` not re-derived | 2 | functional / data | ✅ **RESOLVED** (2026-10-22) | Restored Old — 10/10 verified | — |
| **D-7.2** | `number → string` write casting missing | 2 | functional | ✅ **RESOLVED** (2026-10-22) | Restored Old — 38/38 verified | — |
| **D-23** | Invalid id on `PUT` answers 400, not 500 | 4 | contract | ✅ **ACCEPTED** (TL, 2026-10-22) | **Keep New** | — |
| **D-partial** | A partial `PUT` body is rejected | 3 | contract | ✅ **RESOLVED** (2026-10-22) | Restored Old — 49/49 verified | — |
| **D-register-status** | `PUT /api/users/register` 404/500 vs 403 | 1 | contract | ✅ **ACCEPTED** (TL, 2026-10-22) | **Keep New** — 500 corrected to 400 | — |
| **D-29** | Login wording made generic | 1 | **security improvement** | 🟡 **TL Decision Required** | hold | P2 |
| **D-9** | Sign-up lands deactivated | 1 | **security improvement** | ✅ ACCEPTED | Keep New | — |
| **D-25** | `experienceInName` carries the real name | 1 | **functional improvement** | ✅ ACCEPTED | **Keep New** | — |
| **D-empty-ref** | `state: ""` stored as `null` instead of crashing | 1 | improvement | ✅ ACCEPTED | Keep New | — |
| **D-17-residual-a** | `POST /api/status` with no slug: 200 vs 400 | 1 | validation | ✅ **RESOLVED** (2026-10-23) | Restored Old — 45/45 verified | — |
| **D-17-residual-b** | `POST /api/sales-tasks/status` with no slug: 500 vs 400 | 1 | validation | 🔴 OPEN | TL decision | P4 |

### What the D-22 ruling closes

D-22 was the largest cause, so approving it closes most of the list:

| | Endpoints |
|---|---|
| Parity FAIL (measured, unchanged) | **30** |
| ✅ now **ACCEPTED** — every cause on them is approved | **19** |
| 🔴 still **OPEN** — at least one unapproved cause remains | **10** |
| 🟡 awaiting a decision (D-29) | **1** |

The 19 closed are the 18 `[id]` DELETE routes plus `/api/tasks` (whose only two causes, D-22 and
D-25, are both approved). The 11 that remain are the collection routes and `/api/users/login`.

> **These were never 30 bugs.** 26 of the 30 are *contract drift* — the new API answers differently
> on a path the current UI never takes (deleting an id that does not exist, posting a number into a
> text field, sending half a record). 4 are deliberate improvements. After the ruling, **one** group
> — D-17 — remains the only cause that changes what is written to the database, and it is now the
> top priority.

---

## D-22 · A missing id answers 404 instead of 200 — ✅ ACCEPTED

**23 endpoints · Keep New · TL-approved 2026-10-22 · no action**

> **TL ruling, 2026-10-22.** A valid but non-existent record id **must return 404 Not Found**. The
> NEW behaviour is kept and the legacy 200 is **not** restored. D-22 is an **intentional,
> TL-approved contract deviation — not a functional defect**. It supersedes ledger #22 and §7.7 for
> this case.
>
> The evidence, ledger text and code references below are preserved exactly as measured: they
> remain the record of *what differs*, which is still a real parity difference worth knowing when
> replaying recordings or writing clients. They are no longer an action item.

### Endpoints and methods

| Method | Endpoints |
|---|---|
| `DELETE /api/{resource}/{id}` | `cities/[cityId]`, `clients/[clientId]`, `departments/[departmentId]`, `designations/[designationId]`, `events/[eventId]`, `experiences/[experienceId]`, `holidays/[holidayId]`, `notices/[noticeId]`, `states/[stateId]`, `status/[statusId]`, `sales-tasks/status/[statusId]`, `payslips/[payslipId]`, `employee-letters/[employeeLetterId]`, `internships/[internshipId]`, `leave-requests/[leaveRequestId]`, `payslip-requests/[payslipReqId]`, `sales-tasks/[salesTaskId]`, `users/[userId]` |
| `PUT /api/{resource}` | `states`, `cities`, `departments`, `notices` (measured; the handler is shared by all) |
| `DELETE /api/tasks` (id in the body) | `tasks` |

### OLD vs NEW

```
DELETE /api/cities/0123456789abcdef01234567
  OLD  200  {"message":"City deleted successfully"}
  NEW  404  {"message":"No record found"}

DELETE /api/users/0123456789abcdef01234567
  OLD  200  {"message":"User deleted successfully"}
  NEW  404  {"message":"No user found"}

PUT /api/states  {"_id":"0123456789abcdef01234567","name":"ZZP Probe"}
  OLD  200  {"message":"State Update Successfully","data":null}
  NEW  404  {"message":"No record found"}

DELETE /api/tasks  {"_id":"0123456789abcdef01234567"}
  OLD  200  {"message":"Task Deleted Successfully","data":null}
  NEW  404  {"message":"No record found"}
```

### Exact reason

The legacy routes passed the id straight to Mongoose and returned success whatever came back;
`findByIdAndDelete` / `findByIdAndUpdate` return `null` for a row that is not there, and nothing
checked. The new shared builder adds an existence check:

- [src/server/crud/resource-route.ts:324](src/server/crud/resource-route.ts#L324) — `if (!deleted) return … { status: 404 }` (DELETE)
- [src/server/crud/resource-route.ts:230](src/server/crud/resource-route.ts#L230) — `if (!updated) return … { status: 404 }` (PUT)
- [src/server/crud/resource-route.ts:222](src/server/crud/resource-route.ts#L222) — the employee owner branch 404s before the update is attempted
- [src/app/api/tasks/route.ts:161](src/app/api/tasks/route.ts#L161) and [:130](src/app/api/tasks/route.ts#L130)
- [src/app/api/users/[userId]/route.ts:59](src/app/api/users/[userId]/route.ts#L59)

`messages.errors.notFound = "No record found"` at [src/server/http/messages.ts:77](src/server/http/messages.ts#L77).

### Blueprint requirement

> Ledger **#22** — *"Update or delete of a missing id → 200"* — decision **Keep**.
> §7.7 — *"`findByIdAndUpdate` and `findByIdAndDelete` return `null`, and the routes answer 200 as they do today."*

Both said keep 200, and the measurement showed the new app does not. **That ledger position has
now been superseded by the TL ruling above**, which makes 404 the required answer. Ledger #22 and
§7.7 should be amended to record it.

### Security improvement or functional issue?

**Neither — it is a deliberate correctness choice, now ratified.** Answering 404 is not a security
control (it leaks marginally *more* than the old 200, since it confirms absence) and it is not a
defect either: a 404 for a record that does not exist is the conventional, more honest answer, which
is what the TL ruled. No authorization behaviour is involved — the 401/403 guards sit in front of
this code and are unaffected.

That it is the shared builder and not a policy is provable: the hand-written attendance route was
never changed and still matches the old app exactly.

```
DELETE /api/attendance/0123456789abcdef01234567
  OLD  200  {"message":"Attendance deleted successfully"}
  NEW  200  {"message":"Attendance deleted successfully"}   ✅
```

### Impact

- **Existing UI: none observed.** The admin tables delete rows they have just listed, so the id
  always exists. A 404 would surface only on a double-click race or a stale tab — where a "not
  found" message is arguably the better outcome.
- **Production: none, now that the behaviour is the intended one.** The only thing to watch is a
  client that treats any non-2xx as a hard failure; with 404 ratified, such a client should be
  taught to treat "already gone" as success.
- **Golden-recording replay: still relevant.** Every recorded missing-id delete/update mismatches
  the recording. Those expectations need re-baselining to 404 — the recordings are wrong now, not
  the code.

### Recommended action

**Keep New — no code change.** Follow-ups, none of them blocking:

1. Amend ledger #22 and §7.7 to record 404 as the required answer.
2. Re-baseline any golden recordings that still expect 200.
3. Decide separately whether `DELETE /api/attendance/{id}` — the one route that still answers 200
   on both sides — should be aligned with the ruling. It is **not** counted as an action item here.

---

## D-17 · Status `name` is no longer lower-cased and `slug` is no longer re-derived — ✅ RESOLVED

**2 endpoints · Restored Old · fixed and verified 2026-10-22 · no action**

> **Resolved.** This was the only cause with a lasting data consequence, so it was implemented
> first. The legacy rules were read from the old source **and measured** on the running old app
> before any code was written — the two routes normalise differently, and two quirks would have
> been got wrong by assuming:
>
> | Route | CREATE | UPDATE |
> |---|---|---|
> | `/api/status` | `name` → lower-case, then `slug` ← derived (`route.js:28-29`) | `slug` ← derived; name untouched (`:49`) |
> | `/api/sales-tasks/status` | `name` → lower-case only; **slug kept as sent** (`:26`) | `slug` ← derived; name untouched (`:46`) |
>
> `slug = name.replace(/\s+/g,'-').trim().toLowerCase()` — `replace` runs **before** `trim`, so a
> padded name yields `-zzpdelta-pad-`; and a run of spaces collapses to one dash in the slug while
> the stored name keeps all of them. The slug is derived from the **untrimmed** body value, because
> the legacy route ran before Mongoose trimmed the field.
>
> **Changed:** [src/server/crud/resource-route.ts](src/server/crud/resource-route.ts) (+24/−3, a
> `write` hook) and [src/server/crud/master-data.ts](src/server/crud/master-data.ts) (+61, the
> rules). **Result: 10/10 normalisation cases PASS**; the second-pass matrix moved
> **58 PASS / 27 FAIL → 62 PASS / 23 FAIL**, and the four cases that flipped are exactly the four
> D-17 stored-row checks. D-22 (404), D-23, D-25, the `GET /api/status` contract and authorization
> were all re-verified unchanged.
>
> Two **missing-slug validation** differences surfaced by this work are separate items — see
> [D-17-residual-a](#d-17-residual-a--post-apistatus-with-no-slug-200-vs-400---resolved) and
> [D-17-residual-b](#d-17-residual-b--post-apisales-tasksstatus-with-no-slug-500-vs-400-🔴-open).
>
> The original pre-fix evidence below is kept as the record of what differed.

### Endpoints and methods

`POST /api/status`, `PUT /api/status`, `POST /api/sales-tasks/status`, `PUT /api/sales-tasks/status`

### OLD vs NEW — read back from the database after the write

| Request | OLD stores | NEW stores |
|---|---|---|
| `POST /api/status {"name":"ZZP Status","slug":"ZZPStatus","department":"ZZP Dept"}` | `name "zzp status"`, `slug "zzp-status"` | `name "ZZP Status"`, `slug "ZZPStatus"` |
| `PUT /api/status` renaming to `"ZZP Status Edited"` | `slug "zzp-status-edited"` | `slug "ZZPStatusEdited"` |
| `POST /api/sales-tasks/status {"name":"ZZP SStatus"}` | `name "zzp sstatus"` | `name "ZZP SStatus"` |

Both sides answer `200 {"message":"Status created successfully"}` — the response is identical and
**only the stored row differs**, which is why this was invisible until stored values were compared.

### Exact reason

The legacy routes rewrite the body server-side before saving:

- `old-app/src/app/api/status/route.js:28` — `reqBody.name = reqBody.name.toLowerCase()`
- `old-app/src/app/api/status/route.js:29` and `:49` — `reqBody.slug = reqBody?.name.replace(/\s+/g,'-').trim().toLowerCase()`
- `old-app/src/app/api/sales-tasks/status/route.js:26` — name lower-cased (slug kept as sent)
- `old-app/src/app/api/sales-tasks/status/route.js:46` — slug re-derived on update

The new configuration has no equivalent step — [src/server/crud/master-data.ts:110](src/server/crud/master-data.ts#L110) (`status`) and [:126](src/server/crud/master-data.ts#L126) (`saleStatus`) declare only a model, schema and messages, so whatever the client sent is stored verbatim.

### Blueprint requirement

> Ledger **#17** — *"Status names are lower-cased on create, but the stats widget counts Title-Case literals with trailing spaces (`TaskCountForEmps/page.js:117-319`)"* — decision **Keep**, flagged *"newer statuses never count"*.

### Security improvement or functional issue?

**Functional, with a data dimension.** No security aspect.

### Impact

- **Existing UI: real.** Ledger #17 already records that the stats widget matches Title-Case
  literals. Old rows are lower-case, new rows keep their original case — so the two now sort,
  group and match differently **inside the same collection**.
- **Production: this is the one that gets worse with time.** Every status created after release is
  stored in the new shape. Restoring the behaviour later will not retroactively fix rows written in
  between, so a data migration would be needed.

### Recommended action

**Restore Old — done 2026-10-22.** Verified against the old app on identical isolated data:

| Case | OLD stores | NEW stores |
|---|---|---|
| `POST /api/status "ZZPALPHA Beta"` | `name "zzpalpha beta"`, `slug "zzpalpha-beta"` | **identical** |
| `PUT /api/status "ZZPALPHA Beta Edited"` | `name "ZZPALPHA Beta Edited"`, `slug "zzpalpha-beta-edited"` | **identical** |
| `POST /api/status "  ZZPDELTA Pad  "` | `name "zzpdelta pad"`, `slug "-zzpdelta-pad-"` | **identical** |
| `POST /api/status "ZZPGAMMA   Multi   Space"` | `name "zzpgamma   multi   space"`, `slug "zzpgamma-multi-space"` | **identical** |
| `POST /api/status` already lower-case | `name "zzpbeta gamma"`, `slug "zzpbeta-gamma"` | **identical** |
| `POST /api/sales-tasks/status` + slug sent | `name "zzpalpha beta"`, `slug "ZZPALPHABeta"` (kept) | **identical** |
| `PUT /api/sales-tasks/status` | `name "ZZPALPHA Beta Edited"`, `slug "zzpalpha-beta-edited"` | **identical** |
| `POST /api/sales-tasks/status` unrelated slug | `slug "completely-different"` (kept) | **identical** |

**10/10 PASS.** Still open and separate: what to do with any rows already written in the new shape
before the fix — the fix is forward-looking and does not rewrite stored data.

---

## D-17-residual-a · `POST /api/status` with no slug: 200 vs 400 — ✅ **RESOLVED**

**1 endpoint · Restored Old · ✅ resolved 2026-10-23, verified 45/45 · a validation difference, not a normalisation one**

> ✅ **Resolved in code on 2026-10-23.** Everything below is the **original pre-fix measurement**,
> preserved as the record of what differed. The resolution is set out in
> [§Resolution](#resolution-2026-10-23) at the end of this section.

```
POST /api/status  {"name":"ZZPZETA Noslug"}
  OLD  200  stores name "zzpzeta noslug", slug "zzpzeta-noslug"  (generated by the route)
  NEW  400  {"message":"Slug is required"}
```

**Exact reason.** The server generates the slug again after the D-17 fix, but `statusSchema` still
requires the client to send one it will immediately throw away —
`slug: name("Slug")` in [src/features/master-data/schemas.ts](src/features/master-data/schemas.ts).

**Blueprint.** §7 contract freeze. Adjacent to ledger #17, but about *validation*, not normalisation.

**Security or functional?** Neither — a validation strictness choice.

**Impact.** **No UI impact**: `StatusForm.js:38` always computes and sends a slug. Affects
slug-less API clients and replayed recordings only.

**Recommended action: TL Decision Required.** Making `slug` optional on `statusSchema` closes it in
one line. That was deliberately **not** done, because it is a validation change outside D-17's
agreed scope.

### Resolution (2026-10-23)

**Approved and done — in exactly that one line.**

```ts
slug: name("Slug").optional(),      // statusSchema; was name("Slug")
```

Only the *must be present* rule is dropped. A slug that **is** sent is validated exactly as before,
and `statusWrite.create` already derived the slug from the name unconditionally — so the required
check was the only thing standing in the way, and it had been obliging the client to send a value
the server overwrote a moment later.

**Why `.optional()` rather than a looser string.** `PUT` validates `partialOf(statusSchema)`, so
loosening the field itself would have silently turned `PUT {_id, slug:""}` from 400 into storing an
empty slug. Wrapping the existing required string keeps `""` and `"   "` refused on both verbs.

**Changed file (1):** [src/features/master-data/schemas.ts](src/features/master-data/schemas.ts).
`saleStatusSchema` keeps a **required** slug — see D-17-residual-b below, which is untouched.

**OLD vs NEW runtime — 45 PASS / 0 FAIL.** Both trees built in separate isolated sandboxes, OLD
`12cbf19` on `:3241` against the current tree on `:3242`, identical requests, two throwaway
databases seeded alike. Stored rows, both sides identical:

| POST body (no slug) | stored name | stored slug |
|---|---|---|
| `{name:"ZZ ResA Alpha"}` | `zz resa alpha` | `zz-resa-alpha` |
| `{name:"ZZ ResA   Multi   Space"}` | `zz resa   multi   space` | `zz-resa-multi-space` |
| `{name:"ZZResAWord"}` | `zzresaword` | `zzresaword` |
| `{name:"  ZZ ResA Pad  "}` | — | `-zz-resa-pad-` (replace-before-trim quirk) |

Status **200** and message `"Status created successfully"` on both sides. A **supplied** slug is
still overwritten on both sides (`"ZZResASupplied"` → `zz-resa-supplied`), so the backend remains
authoritative. **Name still enforced:** missing, blank, whitespace-only, object and over-`max(120)`
all still 400. Plus **32/32** in-process schema and write-hook tests; `tsc --noEmit` clean.

> **Accepted sub-deviation — an explicitly blank slug.**
> `POST /api/status {name, slug:""}` → OLD **200** (it overwrote the blank), NEW **400 "Slug is
> required"**. **Accepted 2026-10-23:** the requirement was to allow a body that *omits* the slug;
> an explicitly empty value is a different thing and is treated as the invalid input it is.
> Keeping the 400 also keeps `PUT` consistent, since it validates a partial of the same schema and
> has always refused a blank slug.

**Explicitly unchanged, re-measured in the same run:** `POST /api/sales-tasks/status` without a
slug is still **400**, and with a slug still stores it as sent on both sides; `PUT /api/status`
still re-derives the slug from a supplied name, still refuses a blank slug, still preserves name
and slug on a partial body, and still does **not** lower-case the name — which the old app was
re-measured to confirm. `DELETE`: missing id **404**, malformed id **500 on both sides**.
Authorization: anonymous **401**, employee **403** on POST, PUT and DELETE. **D-17**, **D-7.2**,
**D-partial**, **D-22**, **D-23**, **D-25** and **D-register-status** all re-confirmed.

**Data safety.** 18 probe records deleted (0 remaining), both throwaway databases dropped, both
servers stopped and both sandboxes removed. Production untouched; `windzard-hrms-dev` verified
unchanged at 27 collections / 206 documents.

---

## D-17-residual-b · `POST /api/sales-tasks/status` with no slug: 500 vs 400 🔴 OPEN

**1 endpoint · TL decision · Priority P4 · not a D-17 item**

```
POST /api/sales-tasks/status  {"name":"ZZPETA2 Noslug"}
  OLD  500  {"message":"SaleStatus validation failed: slug: Path `slug` is required."}
  NEW  400  {"message":"Slug is required"}
```

**Exact reason.** Zod rejects the body before Mongoose is reached; the old app let the model raise
the error. Both versions **refuse the write and store nothing** — only the status code and message
differ.

**Blueprint.** Ledger #30 (FFR) territory — the general Zod-vs-Mongoose required-field question,
the same one behind D-23's status half.

**Impact.** None on the UI; both versions reject.

**Recommended action: fold into the wider 400-vs-500 validation decision** alongside D-23. The
legacy sale-status create never generated a slug, so nothing about D-17 bears on it; it is listed
here only because the D-17 probe surfaced it.

---

## D-7.2 · `number → string` write casting is not implemented — ✅ **RESOLVED**

**2 endpoints · Restored Old · ✅ resolved 2026-10-22, verified 38/38**

> ✅ **Resolved in code on 2026-10-22.** Everything below is the **original pre-fix measurement**,
> preserved as the record of what differed. The resolution is set out in
> [§Resolution](#resolution-2026-10-22) at the end of this section.

### Endpoints and methods

`POST /api/clients`, `PUT /api/clients`, `POST /api/payslips`, `PUT /api/payslips` (and, by the same
schemas, every other string field on the master-data and HR-record routes)

### OLD vs NEW

```
POST /api/clients  {"clientName":"ZZP Numeric","pincode":600001,"mobile":9876543210}
  OLD  200  {"message":"Company created successfully"}      stored pincode "600001", mobile "9876543210"
  NEW  400  {"message":"Invalid input: expected string, received number"}     nothing stored

POST /api/payslips {"netEarnings":54321,"totalEarnings":60000,"status":"ZZP Numeric"}
  OLD  200  {"message":"payslip created successfully"}       stored "54321", "60000"
  NEW  400  {"message":"Invalid input: expected string, received number"}     nothing stored
```

### Exact reason

Mongoose casts a number onto a `String` path with `String(n)`. The new routes validate with Zod
*before* Mongoose sees the body, and the string schemas have no coercion step:

- [src/features/master-data/schemas.ts:29-31](src/features/master-data/schemas.ts#L29-L31) — `name()` / `text()` are plain `z.string()`
- [src/features/master-data/schemas.ts:70-71](src/features/master-data/schemas.ts#L70-L71) — `pincode`, `mobile`
- [src/server/crud/hr-records.ts:44-46](src/server/crud/hr-records.ts#L44-L46) — `str()`, `dateish`

### Blueprint requirement

> §7.2 **Write casting** — *"number → string (`String(n)`, so `NaN` becomes `"NaN"`)"*

### Security improvement or functional issue?

**Functional.** Rejecting a number is not a protection; Mongoose would have stored a safely cast
string. Ledger #30 (FFR) authorises tightening *character* validation on new writes, not rejecting
a type the old app accepted and normalised.

### Impact

- **Existing UI: none.** The new frontend posts strings everywhere — the only `type="number"` left
  in the tree is inside a comment at [src/features/letters/internship-form.tsx:67](src/features/letters/internship-form.tsx#L67).
- **Production: medium for anything that is not this UI.** The old antd forms used `InputNumber` on
  63 live fields (ledger #30), at least 17 of them identifiers. Any integration, script, mobile
  client or replayed recording that posts a number now gets a 400 where the old API saved the row.

### Recommended action

**Restore Old** — a `number → String(n)` preprocess on the shared string builders covers every
affected field at once. *(Measured: a build with that change made both cases above pass, storing
`"600001"`, `"9876543210"`, `"54321"`, `"60000"` on both sides.)*

### Resolution (2026-10-22)

**Done exactly that, and verified.** One shared Zod preprocess, `legacyNumber` in
[src/lib/zod-legacy.ts](src/lib/zod-legacy.ts):

```ts
export const legacyNumber = <T extends z.ZodTypeAny>(schema: T) =>
  z.preprocess((value) => (typeof value === "number" ? String(value) : value), schema);
```

It converts **a number and nothing else** — which is precisely what Mongoose's `String`
SchemaType did. It is deliberately **not** `z.coerce.string()`: that would also swallow `null`,
booleans, objects and arrays, weakening validation far past what §7.2 asks for.

**Where it was applied** (7 files, no model and no route handler touched):

| File | Covered |
|---|---|
| `src/lib/zod-legacy.ts` *(new)* | the preprocess itself |
| [src/server/crud/hr-records.ts](src/server/crud/hr-records.ts) | the shared `str(max)` and `dateish` helpers — the nine payslip amounts, `salary`, `stipend`, `registerNumber`, every date-ish string |
| [src/features/master-data/schemas.ts](src/features/master-data/schemas.ts) | `name()` and `text()`, plus inline `deptCode`, `status.department`, `client.pincode`, `client.mobile` |
| [src/features/tasks/schemas.ts](src/features/tasks/schemas.ts) · [src/features/jobs/schemas.ts](src/features/jobs/schemas.ts) | the local `text()` helpers |
| [src/features/attendance/schemas.ts](src/features/attendance/schemas.ts) | `totalWorkingHours`, `status`, `ipAddress` |
| [src/features/notices-events/schemas.ts](src/features/notices-events/schemas.ts) | `eventDate` |

**OLD vs NEW runtime — 38 PASS / 0 FAIL.** OLD `12cbf19` on `:3211` (`wz_d72_old`) against the
current tree on `:3212` (`wz_d72_new`), the identical body sent to both sides:

```
POST /api/clients {pincode: 600001, mobile: 9876543210}
  OLD 200 "600001"/"9876543210"    NEW 200 "600001"/"9876543210"
POST /api/payslips, nine numeric amounts
  OLD ≡ NEW on every one: "100" "2" "1800" "75.5" "0" "250" "42000" "2125" "39875"
deptCode 42 → "42" both sides · registerNumber 20231234 → "20231234" both sides
```

**Schema tests — 38 PASS / 0 FAIL** (in-process, no database): casting on every affected field,
`trim` / `max` / format / enum / required messages unchanged (`"State name is required"`), `""`
still meaning a cleared reference, and the auth schemas deliberately **not** relaxed.

**Still rejected on the NEW side**, confirmed in the same run: `null`, `{}`, `[1,2]`, `true`, a
number longer than `max(16)`, and a numeric ObjectId reference — all **400**. `task.manualTask: 1`
and `task.files: [1,2]` are still refused; a numeric login password is still **400**.

**Regressions re-verified unchanged:** D-17 (`"ZZD72 Status"` → name `zzd72 status`, slug
`zzd72-status`), D-22 (missing id → **404**), D-25 (`experienceInName` follows each row's
Experience), and authorization (anonymous → 401). `tsc --noEmit` clean; `next build` exit 0.

> **`employeeLetter.salary` and `internship.stipend` are NEW-only fields, not parity failures.**
> On the numeric probe the NEW side stores `"42000"` and `"17500"` while the OLD side stores
> nothing at all — because **neither path exists on the `12cbf19` models**, so Mongoose silently
> drops them there. There is no legacy behaviour to match, and this is not a casting failure.
> `internship.registerNumber` exists on both models and is the casting control for that pair; it
> matches byte for byte.

**Data safety.** Both sides ran against throwaway databases created for this test. All 11 probe
records were deleted (verified 0 remaining), both databases were dropped, both servers stopped and
the old-app sandbox removed. Production was never touched, and `windzard-hrms-dev` was verified
unchanged afterwards.

---

## D-partial · A partial `PUT` body is rejected — ✅ **RESOLVED**

**3 endpoints · Restored Old · ✅ resolved 2026-10-22, verified 49/49**

> ✅ **Resolved in code on 2026-10-22.** Everything below is the **original pre-fix measurement**,
> preserved as the record of what differed. The resolution is set out in
> [§Resolution](#resolution-2026-10-22-1) at the end of this section.

### Endpoints and methods

`PUT /api/holidays`, `PUT /api/status`, `PUT /api/sales-tasks/status` (the shared handler applies to
every resource; these three are where a required field made it visible)

### OLD vs NEW

```
PUT /api/holidays  {"_id":"<id>","reason":"ZZP Holiday"}
  OLD  200  {"message":"Holiday Updated Successfully","data":{…full row…}}
  NEW  400  {"message":"Date is required"}

PUT /api/status  {"_id":"<id>","name":"ZZP Status"}
  OLD  200  {"message":"Status Update Successfully","data":{…}}
  NEW  400  {"message":"Slug is required"}
```

### Exact reason

[src/server/crud/resource-route.ts:212](src/server/crud/resource-route.ts#L212) validates an update
against the **create** schema, so every field the create marks required must also be present on a
partial edit. The legacy route spread whatever arrived onto `findByIdAndUpdate`.

### Blueprint requirement

> Ledger **#30** — *"Forms accept any characters in phone, amount and code fields"* — **Fix for new writes (FFR)**, *"stored data untouched"*.

FFR covers which **values** are acceptable, not which **keys** must be present. Requiring the whole
object on an update is outside that decision.

### Security improvement or functional issue?

**Contract.** No security effect — the validation that matters (types, lengths, id format,
admin-only fields) still runs on whatever is present.

### Impact

- **Existing UI: none.** The old admin forms post the whole record — `StatusForm.js:38-40`,
  `HolidayForm.js:53-57` — and a full-body `PUT` passes identically on both sides in this run.
- **Production: low.** It affects partial-update clients and replayed recordings only.

### Recommended action

**Restore Old** — validate updates against a partial of the same schema. One caveat found by
measurement: with partial bodies allowed, `PUT /api/status` with no `name` would reach the slug
hook with nothing to derive from, where the legacy route called `.replace()` on the absent name and
threw **500**.

### Resolution (2026-10-22)

**Done exactly that, and verified.** The shared collection route builds a partial of the create
schema once per resource and `PUT` parses with that:

```ts
function partialOf(schema: ZodType): ZodType {
  const object = schema as { partial?: () => ZodType };
  return typeof object.partial === "function" ? object.partial() : schema;
}
```

A field that **is** sent is validated exactly as on create — trim, max, format, enum, casting,
references. A field that is **not** sent never reaches the update, so Mongo keeps the stored value.
**`POST` is untouched** and still requires everything it always required.

**Changed files (2):**

| File | Change |
|---|---|
| [src/server/crud/resource-route.ts](src/server/crud/resource-route.ts) | `partialOf()`, `const updateSchema = partialOf(schema)`, and `PUT` parsing with it |
| [src/server/crud/master-data.ts](src/server/crud/master-data.ts) | the ledger-#17 slug hook became a shared `slugUpdate` that re-derives the slug **only when the body carried a name** — without the guard a partial `PUT` would have written the literal string `"undefined"` into `slug` |

**OLD vs NEW runtime — 49 PASS / 0 FAIL.** OLD `12cbf19` on `:3221` against the current tree on
`:3222`, identical bodies, two throwaway databases seeded alike:

```
PUT /api/holidays {_id, reason}          OLD 200 ≡ NEW 200   date preserved, reason updated
PUT /api/holidays {_id, date}            OLD 200 ≡ NEW 200   reason preserved, date updated
PUT /api/status   {_id, name}            OLD 200 ≡ NEW 200   slug re-derived, description + department preserved
PUT /api/sales-tasks/status {_id, name}  OLD 200 ≡ NEW 200   slug re-derived, description preserved
```

Stored rows matched OLD exactly in every case, messages included. **Schema tests — 33 PASS / 0
FAIL** in process.

**Still rejected:** `date:""`, `name:"   "`, `pincode:null`, `state:123`, `reason:[1,2]` — all 400;
and `POST` with a missing required field is still 400 on all three resources.

> **Accepted sub-deviation — `PUT /api/status` with no `name` at all.**
> OLD answered **500** (`Cannot read properties of undefined (reading 'replace')`) and stored
> nothing. NEW answers **200**, updating the supplied fields and leaving `name` and `slug` exactly
> as they were. **Accepted 2026-10-22:** the old route crashed on that body, so there is no legacy
> success behaviour to reproduce, and answering 200 is what "validate only the supplied fields,
> preserve omitted fields" requires. Restoring the 500 would mean restoring a crash.

**Regressions re-verified unchanged:** D-22 (404 on PUT and DELETE of a missing id), D-23 (400 on a
malformed PUT id; DELETE still **500 on both sides**), D-17, D-7.2 — including casting on the new
partial path — and D-25. Authorization held: anonymous 401, employee 403 on admin-only resources,
and an employee's **partial** PUT on another user's row refused **403** with the row unchanged.

**Data safety.** Two throwaway databases, both dropped; all probe records deleted first; both
servers stopped and both sandboxes removed. Production untouched and `windzard-hrms-dev` verified
unchanged at 27 collections / 206 documents.

---

## D-23 · An invalid id on `PUT` answers 400 instead of 500 — ✅ ACCEPTED

**4 endpoints · Keep New · TL-approved 2026-10-22 · no action**

> **TL ruling, 2026-10-22.** A malformed ObjectId on a PUT API returns **400 Bad Request**. The
> NEW behaviour is kept; the legacy 500 is **not** restored and raw MongoDB error text is **never**
> exposed. This settles **both halves** of D-23 — the status by this ruling, the message by §8 —
> and supersedes ledger #23 and §7.8 for the PUT case.
>
> *Consistency note:* `DELETE /{resource}/{malformed id}` still answers **500 on both sides**,
> because the CastError comes from Mongoose rather than a guard. The same input therefore gives
> 400 on PUT and 500 on DELETE. Aligning DELETE is a separate decision, not an action item.
>
> The evidence below is kept unchanged as the record of what differed.

### Endpoints and methods

`PUT /api/states`, `PUT /api/cities`, `PUT /api/departments`, `PUT /api/notices` (measured; shared handler)

### OLD vs NEW

```
PUT /api/states  {"_id":"not-an-object-id","name":"ZZP Probe"}
  OLD  500  {"message":"Cast to ObjectId failed for value \"not-an-object-id\" (type string) at path \"_id\" for model \"State\""}
  NEW  400  {"message":"An id is required"}
```

`DELETE` already complies — **both sides answer 500** on a malformed id, on all 18 resources.

### Exact reason

[src/server/crud/resource-route.ts:216-217](src/server/crud/resource-route.ts#L216-L217) rejects an
`_id` that is not 24 hex characters before Mongoose is reached, so the CastError never happens.

### Blueprint requirement

> Ledger **#23** — *"Invalid id → 500"* — decision **Keep**. §7.8 repeats it.

### Security improvement or functional issue?

**Mixed, and the two halves need separating:**

- the **status code** (400 vs 500) is contract drift — *Restore Old*;
- the **message** is an approved improvement. The old app returned the raw Mongoose CastError,
  which names the internal model (`for model "State"`). §8 forbids returning database error text,
  so the new side answers a mapped message at the same status. **This must not be reverted**; the
  probe counts those 22 DELETE cases as PASS on status with the message difference recorded as
  intentional.

### Impact

- **Existing UI: none.** The UI never sends a malformed id.
- **Production: negligible**, beyond recording replay.

### Recommended action

**Restore Old** for the status code only; **Keep New** for the message mapping.

---

## D-register-status · `PUT /api/users/register` answers 404 / 500 where the old route answered 403 — ✅ **ACCEPTED**

**1 endpoint · Keep New · TL-approved 2026-10-22 · no action**

> **TL ruling, 2026-10-22.** `PUT /api/users/register` keeps the NEW status codes. A malformed
> `_id` returns **400 Bad Request** with a safe message — corrected from the 500 recorded below —
> a valid but absent id **404**, an unauthenticated caller **401**, an employee editing someone
> else **403**, and a duplicate email **400**. The legacy blanket 403 is **not** restored and raw
> MongoDB error text is **never** exposed.
>
> *Consistency:* this applies the **D-23** ruling (400 for a malformed ObjectId on PUT) to the one
> hand-written route that was still answering 500, so the same input now gets the same answer
> across the API. The missing-user **404** is kept for the same reason as the **D-22** ruling.
>
> The evidence below is the **original measurement** and is left as the historical record.

### OLD vs NEW

```
PUT /api/users/register  {"_id":"0123456789abcdef01234567","lastName":"X"}     (missing row)
  OLD  403  {"message":"No user found"}
  NEW  404  {"message":"No user found"}

PUT /api/users/register  {"_id":"not-an-object-id","lastName":"X"}             (malformed id)
  OLD  403  {"message":"Cast to ObjectId failed … for model \"User\""}
  NEW  500  {"message":"Could not update the user"}

PUT /api/users/register  {"_id":"<employee>","email":"admin@demo.com"}         (duplicate email)
  OLD  403  {"message":"Plan executor error … E11000 duplicate key … email_1 …"}
  NEW  400  {"message":"That email or mobile number is already in use"}
```

### Exact reason

The legacy route threw `new Error("No user found")` and had **one** catch block returning 403 for
every failure (`old-app/src/app/api/users/register/route.js:84-91`). The new route splits them:
[src/app/api/users/register/route.ts:98](src/app/api/users/register/route.ts#L98) (404),
[:102](src/app/api/users/register/route.ts#L102) (400) and
[:104](src/app/api/users/register/route.ts#L104) (500).

This endpoint is the **exception to ledger #22**: it never answered 200 on a missing row.

### Security improvement or functional issue?

**Contract for the status codes; improvement for the messages** (no raw database text, §8). The 401
for an unauthenticated caller and the 403 for an employee editing someone else are separate
ledger #3 protections and must stay.

### Impact

UI: none — the user editor only submits ids it just read. Production: negligible.

### Recommended action

~~**Restore Old** status codes (403 on all three paths), **Keep New** messages and auth guards.~~
**Superseded by the 2026-10-22 ruling above: Keep New on all paths.**

### Implementation (2026-10-22)

[src/app/api/users/register/route.ts](src/app/api/users/register/route.ts) — an ObjectId format
guard in `PUT`, using the same regex and the same message (`"An id is required"`) as
`resource-route.ts` and the `users/[userId]` routes. Before it, a malformed id reached
`findByIdAndUpdate` and came back as a Mongoose `CastError`, which the catch reported as a 500.

The guard runs **after** the ownership check, so an employee sending another user's id — malformed
or not — is still refused with **403**, and the route never reveals whether the id it rejected was
well formed.

**Focused run — 31 PASS / 0 FAIL** (NEW side only, one throwaway database):

| Path | Result |
|---|---|
| malformed `_id` — non-hex, 23-char, 25-char, absent, non-string (7 shapes) | **400** `"An id is required"` |
| valid but absent id | **404** `"No user found"` |
| unauthenticated, including with a malformed id | **401** |
| employee editing another user, including with a malformed id | **403** |
| duplicate email | **400**, row unchanged |
| raw database text | **0 leaks** across 15 inspected responses |

Employee self-update still works and still cannot escalate `userType` or `isAdmin`. `POST` on the
same route is untouched: anonymous sign-up still 200 and still deactivated (**D-9**), duplicate
still 400. **D-22**, **D-17**, **D-7.2**, **D-partial** and **D-25** were re-confirmed in the same
run.

---

## D-29 · Login no longer distinguishes "User not found" from "Invalid password"

**1 endpoint · TL DECISION REQUIRED · Priority P2 — held, unchanged, pending your approval**

### OLD vs NEW

| Case | OLD | NEW |
|---|---|---|
| wrong password | `400 {"message":"Invalid password"}` | `401 {"message":"Invalid email or password"}` |
| unknown email | `400 {"message":"User not found"}` | `401 {"message":"Invalid email or password"}` |
| missing password | `400 {"message":"Illegal arguments: undefined, string"}` | `400 {"message":"Password is required"}` |
| empty body | `400 {"message":"User not found"}` | `400 {"message":"Email is required"}` |
| valid login | `200 {"message":"Login successful"}` | `200 {"message":"Login successful"}` ✅ |

### Exact reason

[src/app/api/users/login/route.ts:51](src/app/api/users/login/route.ts#L51) returns one message for
both failures, defined at [src/server/http/messages.ts:16](src/server/http/messages.ts#L16) with the
comment *"Deliberately one message … (§8: no account enumeration)"*.

### Blueprint requirement

> Ledger **#29** — *"Login reveals 'User not found' vs 'Invalid password'"* — **Keep wording (ICPR)**, add a rate limit; *"change the wording only on request."*
> §8 line 539 — *"Login message wording is unchanged (ICPR)."*

### Security improvement or functional issue?

**A genuine security improvement that contradicts an explicit Keep.** The old wording let an
attacker enumerate valid accounts one request at a time. The rate limiter the ledger *did* ask for
is in place and verified (per-IP 20, per-account 5, 15-minute window). The only issue is procedural:
the blueprint says this wording change needs to be requested first.

### Impact

UI: none — the login screen shows whatever the API returns. Production: the current behaviour is
**safer**; reverting would re-open account enumeration.

### Recommended action

**TL Decision Required.** Either confirm the generic message (and amend ledger #29), or revert the
wording and keep the limiter. **It has been left untouched.**

---

## D-25 · `experienceInName` carries the real Experience name — **KEEP NEW**

**1 endpoint · Keep New · no action**

### OLD vs NEW

```
GET /api/tasks?page=1&limit=50     (24 rows, identical ids on both sides)
  OLD  experienceInName  {"Unknown"} on all 24 rows
  NEW  experienceInName  {"Freshers","Information Technology","Operations","Sales","Telecalling"}
  rows with differing field sets: 0        message identical on both sides
```

### Exact reason

The legacy route built a map of Experience id → name then looked it up with the **populated
document** instead of its id, so the lookup never hit and `|| 'Unknown'` won on every row —
including rows whose Experience was already in the payload. The new route at
[src/app/api/tasks/route.ts:70](src/app/api/tasks/route.ts#L70) returns `experience?.name || "Unknown"`.

### Why this one stays

- The old value carried **no information** — the same literal on every row.
- **No caller reads it**; the table renders `experienceIn.name` itself.
- Name, type, position and presence are unchanged — a string on every row, `"Unknown"` for the
  empty case — so a consumer that only displayed it keeps working.
- The dead `"Nil"` branch is still never produced.

**Recommended action: Keep New.** This is a documented, accepted supersession of ledger #25 and is
recorded in [API-COMPARISON-REPORT.md §1](API-COMPARISON-REPORT.md).

---

## D-9 · Anonymous sign-up lands deactivated — **KEEP NEW (approved)**

**1 endpoint · Keep New · no action**

```
POST /api/users/register  {"name":"ZZP Probe","email":"…","password":"…"}
  OLD  200 {"message":"User created successfully"}
       stored: userType "employer", isAdmin false, isActive true, activeStatus "true"  → signs in at once
  NEW  200 {"message":"Account created. An admin will activate it before you can sign in."}
       stored: userType "employee", isAdmin false, isActive false, activeStatus "inactive"
       → login answers 403 "User is inactive , please contact admin"
```

Decision **D9** and ledger **#2**: self-registration on the old app produced an immediately usable
**employer** account. Source: [src/app/api/users/register/route.ts:51](src/app/api/users/register/route.ts#L51).

A related artifact, also expected: the old row carried **no name at all** — the legacy form posts
`name`, which is not in the User schema, so Mongoose dropped it. The new route splits it into
`firstName`/`lastName`, which is the single extra field an edited user document shows.

---

## D-empty-ref · `state: ""` is stored as `null` instead of crashing — **KEEP NEW**

**1 endpoint · Keep New · no action**

```
POST /api/cities  {"name":"ZZP Empty Ref","state":""}
  OLD  500  {"message":"City validation failed: state: Cast to ObjectId failed for value \"\" … BSONError"}
  NEW  200  {"message":"City created successfully"}   stored state: null
```

§7.2 specifies `'' → null`; the new behaviour is what the blueprint asks for and the old app never
managed it. Source: `refField` at [src/features/master-data/schemas.ts:22](src/features/master-data/schemas.ts#L22).

---

## Full index — all 30 failing endpoints

| # | Endpoint | Methods affected | Causes | Status | Action |
|---|---|---|---|---|---|
| 1 | `/api/cities` | PUT, POST | D-22, D-23, D-empty-ref | ✅ ACCEPTED | Keep New |
| 2 | `/api/cities/[cityId]` | DELETE | D-22 | ✅ ACCEPTED | Keep New |
| 3 | `/api/clients` | POST, PUT | ~~D-7.2~~ ✅ | ✅ **RESOLVED** | D-7.2 done — 38/38 verified |
| 4 | `/api/clients/[clientId]` | DELETE | D-22 | ✅ ACCEPTED | Keep New |
| 5 | `/api/departments` | PUT | D-22, D-23 | ✅ ACCEPTED | Keep New |
| 6 | `/api/departments/[departmentId]` | DELETE | D-22 | ✅ ACCEPTED | Keep New |
| 7 | `/api/designations/[designationId]` | DELETE | D-22 | ✅ ACCEPTED | Keep New |
| 8 | `/api/employee-letters/[employeeLetterId]` | DELETE | D-22 | ✅ ACCEPTED | Keep New |
| 9 | `/api/events/[eventId]` | DELETE | D-22 | ✅ ACCEPTED | Keep New |
| 10 | `/api/experiences/[experienceId]` | DELETE | D-22 | ✅ ACCEPTED | Keep New |
| 11 | `/api/holidays` | PUT | ~~D-partial~~ ✅ | ✅ **RESOLVED** | D-partial done — 49/49 verified |
| 12 | `/api/holidays/[holidayId]` | DELETE | D-22 | ✅ ACCEPTED | Keep New |
| 13 | `/api/internships/[internshipId]` | DELETE | D-22 | ✅ ACCEPTED | Keep New |
| 14 | `/api/leave-requests/[leaveRequestId]` | DELETE | D-22 | ✅ ACCEPTED | Keep New |
| 15 | `/api/notices` | PUT | D-22, D-23 | ✅ ACCEPTED | Keep New |
| 16 | `/api/notices/[noticeId]` | DELETE | D-22 | ✅ ACCEPTED | Keep New |
| 17 | `/api/payslip-requests/[payslipReqId]` | DELETE | D-22 | ✅ ACCEPTED | Keep New |
| 18 | `/api/payslips` | POST, PUT | ~~D-7.2~~ ✅ | ✅ **RESOLVED** | D-7.2 done — 38/38 verified |
| 19 | `/api/payslips/[payslipId]` | DELETE | D-22 | ✅ ACCEPTED | Keep New |
| 20 | `/api/sales-tasks/[salesTaskId]` | DELETE | D-22 | ✅ ACCEPTED | Keep New |
| 21 | `/api/sales-tasks/status` | POST, PUT | ~~D-17~~ ✅, ~~D-partial~~ ✅, residual-b | 🔴 OPEN | D-17 + D-partial done; residual-b open |
| 22 | `/api/sales-tasks/status/[statusId]` | DELETE | D-22 | ✅ ACCEPTED | Keep New |
| 23 | `/api/states` | PUT | D-22, D-23 | ✅ ACCEPTED | Keep New |
| 24 | `/api/states/[stateId]` | DELETE | D-22 | ✅ ACCEPTED | Keep New |
| 25 | `/api/status` | POST, PUT | ~~D-17~~ ✅, ~~D-partial~~ ✅, ~~residual-a~~ ✅ | ✅ **RESOLVED** | all three done — 45/45 verified |
| 26 | `/api/status/[statusId]` | DELETE | D-22 | ✅ ACCEPTED | Keep New |
| 27 | `/api/tasks` | DELETE, PUT, GET | D-22, **D-25** | ✅ ACCEPTED | Keep New |
| 28 | `/api/users/[userId]` | DELETE | D-22 | ✅ ACCEPTED | Keep New |
| 29 | `/api/users/login` | POST | **D-29** | 🟡 TL decision | hold (D-29) |
| 30 | `/api/users/register` | POST, PUT | **D-9**, **D-register-status** | ✅ **ACCEPTED** | Keep New (both TL-approved) |

---

## Summary

**No production blocker.** Across all 52 comparable endpoints this run found no crash, no data loss
and no authorization or data-exposure failure. Every security control held: anonymous → 401 on every
protected route, employee → 403 on every admin-only route, owner scoping intact on payslips, letters
and internships, and no employee response carried `password`, `accountNumber`, `panNumber`,
`aadhaar` or `bankName`. The old app's own failures — no auth anywhere, anonymous privilege
escalation, anonymous deletes, plaintext passwords — are all reproduced as **fixed**.

**The 30 parity FAILs, and where they now stand:**

| Class | Count | Status | Meaning |
|---|---|---|---|
| Missing-id answers (D-22) | 19 endpoints closed by it | ✅ **ACCEPTED** | 404 ruled correct on 2026-10-22; kept |
| Stored-value drift (D-17) | 2 | ✅ **RESOLVED** | status casing and slug restored; **10/10 verified** |
| Malformed-id answer on PUT (D-23) | 4 endpoints closed by it | ✅ **ACCEPTED** | 400 ruled correct on 2026-10-22; no raw DB errors |
| Error-path contract drift (D-register-status) | 1 | ✅ **ACCEPTED** | register PUT: 404/403/401 kept, malformed id corrected to **400** |
| Numeric write casting (D-7.2) | 2 | ✅ **RESOLVED** | numbers cast to strings as the old API did; **38/38 verified** |
| Payload-shape drift (D-partial) | 3 | ✅ **RESOLVED** | partial `PUT` bodies accepted; omitted fields preserved; **49/49 verified** |
| Missing-slug validation (residual-a) | 1 | ✅ **RESOLVED** | slug-less `POST /api/status` matches OLD; **45/45 verified** |
| Missing-slug validation (residual-b) | 1 | 🔴 OPEN | sale-status create: 500 vs 400; **not** normalisation |
| Approved improvements (D-25, D-9, D-empty-ref) | 3 | ✅ ACCEPTED | keep as they are |
| Awaiting a decision (D-29) | 1 | 🟡 TL | login wording: security improvement vs ledger #29 |

**Headline: 30 measured FAILs → 24 accepted, 4 resolved in code, 1 open, 1 pending.** D-17 was
fixed first, taking the second-pass matrix from 58 PASS / 27 FAIL to 62 PASS / 23 FAIL; D-7.2
(38/38), D-partial (49/49) and D-17-residual-a (45/45) followed. The 30-FAIL figure and every
verdict above are the original pre-fix measurement, preserved deliberately; the endpoint count does
not drop, and `/api/sales-tasks/status` is the one endpoint still carrying an open cause
(the slug-less `POST` residual-b).

**Priority order, after the D-22, D-23, D-25 and D-register-status rulings and the D-17, D-7.2,
D-partial and D-17-residual-a fixes**

1. **P2 — D-29 (1 endpoint).** Now the top item. Not a defect; a security improvement awaiting a
   yes or a revert. Left untouched.
2. **P4 — D-17-residual-b (1 endpoint).** The only remaining open cause: a slug-less
   `POST /api/sales-tasks/status` answers 400 where the old app let Mongoose raise a 500. Belongs
   with the wider 400-vs-500 validation question that D-23 has now settled for PUT.
3. **No action — D-22, D-23, D-25, D-9, D-empty-ref, D-register-status** (approved) **and D-17,
   D-7.2, D-partial, D-17-residual-a** (resolved in code). Two accepted sub-cases sit inside the
   last group: the name-omitted status `PUT` (NEW 200 where OLD crashed 500) and the explicitly
   blank slug on `POST /api/status` (NEW 400 where OLD answered 200).

**Follow-ups left by the D-22 ruling** (none blocking): amend ledger #22 and §7.7 to record 404 as
required; re-baseline golden recordings that still expect 200; and decide separately whether
`DELETE /api/attendance/{id}`, the one route still answering 200 on both sides, should be aligned.

**Follow-up left by the D-17 fix** (none blocking): the fix is forward-looking and does not rewrite
rows already stored in the new shape. If any status rows were created before it, decide whether to
migrate them.

**Follow-up left by the D-7.2 fix** (none blocking): `employeeLetter.salary` and
`internship.stipend` are **NEW-only fields** — neither path exists on the `12cbf19` models, so a
numeric write probe stores a value on the NEW side and nothing on the OLD side. That is the
expected consequence of a new field, **not** a legacy parity failure, and it is recorded as such in
`api-comparison.json` under `models[EmployeeLetter]`, `models[Internship]` and
`deviations[D-7.2].resolution.new_only_fields`.

**Not a bug list.** 26 of the 30 are drift from the contract freeze on paths the current UI never
exercises, 4 are improvements, the largest group of all has been ratified as correct, and the one
group with a lasting data consequence — **D-17** — has been fixed and verified. What remains is a
set of status-code and validation choices on error paths, plus one security question (D-29).

An earlier, broader fix covering D-22, D-23, D-17, D-7.2, D-partial and D-register-status was
written and measured against both servers in this session — it took the matrix from 27 FAIL to 6 —
and was then **rolled back on request**. It survives as a patch and a full file copy in the session
scratchpad and is **not** in the working tree.

Two notes on that patch, if it is ever reused. Its **D-22 portion is obsolete**: it restored the
legacy 200, which the 2026-10-22 ruling has since rejected. Its **D-17 portion has been superseded**
by the narrower implementation described above, which is the one now in the tree and differs in one
material way — it derives the slug from the *untrimmed* body value, which the earlier patch did not,
so the earlier version stored `zzpdelta-pad` where the old app stores `-zzpdelta-pad-`. Its
**D-7.2 portion is also superseded**, by the narrower `legacyNumber` preprocess now in the tree,
which casts numbers only and leaves every other rejection in place. Its **D-partial and
D-register-status portions are likewise superseded** by the narrower implementations now in the
tree, and **D-23 has since been ruled on**. Nothing in that patch remains relevant.
