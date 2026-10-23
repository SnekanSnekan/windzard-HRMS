# Project-Wide Firebase Storage → Supabase Storage Migration Plan

**Status:** Phase 1 — investigation and plan only. No code written, no resources created, no data changed.
**Date:** 2026-10-23
**Scope:** Every file-storage workflow in the NEW Windzard HRMS, not only Task attachments.

---

## 1. Executive summary

Firebase usage in this repository is **narrow in code but wide in reach**. Exactly one function uploads files
(`uploadImagesAndReturnUrls`), but its output is stored in **7 fields across 6 MongoDB models** and surfaced by
**4 UI entry points** covering Tasks, Notices, Events, Sales Tasks, Users (photo + document checklist) and public
Job Applications.

That concentration is good news: a single centralized service can replace it without touching call sites,
provided the `uploadFiles` / `fileLabel` contract in `src/lib/uploads.ts` is preserved.

The investigation also surfaced **four pre-existing defects** that the migration should fix rather than carry
forward. They are documented in §4 and are the main reason this is worth doing beyond a vendor swap.

**Firebase services in use: Storage only.** No Auth, Firestore, Analytics, Messaging, Functions or Realtime
Database is imported anywhere in `src/`. Requirement 13 therefore has no preservation work attached — but see
§3.3 before deleting `firebaseConfig.js`.

---

## 2. Complete Firebase usage inventory

### 2.1 Dependency

| Package | Version | Where declared |
|---|---|---|
| `firebase` | `^10.7.1` | `package.json` → `dependencies` |

**Unused storage-adjacent dependencies found** (no imports anywhere in `src/`): `cloudinary ^1.40.0`,
`multer ^1.4.5-lts.1`, `aws4 ^1.12.0`. These appear to be dead weight from an earlier approach. Removing them is
out of scope here but worth a separate ticket.

### 2.2 Source files that touch Firebase

| File | Role | Notes |
|---|---|---|
| `src/helpers/fileUploadHandling.js` | **The only uploader.** `uploadBytes` → `getDownloadURL` | Line 10 sets the object path |
| `src/utils/firebaseConfig.js` | Live config; exports `firebaseApp` | Lines 1–19 are a commented-out older project |
| `firebaseConfig.js` (repo root) | **Dead code.** Calls `initializeApp` but exports nothing | No importers; see §3.3 |
| `src/lib/uploads.ts` | Abstraction layer over the uploader | **The seam the migration uses** |
| `src/ui/file-dialog.tsx` | Preview / open / download | Comments reference Firebase explicitly |
| `src/mocks/modules/{tasks,notices-events,sales-tasks}.ts` | Demo fixtures | Contain Firebase-shaped URL strings |

### 2.3 Hardcoded credentials

Both `firebaseConfig.js` and `src/utils/firebaseConfig.js` contain a committed `apiKey`, `projectId`,
`storageBucket`, `appId` and `messagingSenderId` for project `windzard-hrms-app`. Firebase web API keys are
identifiers rather than secrets, so this is not an immediate breach — but the bucket name is disclosed, and
§4.3 explains why that matters here. Supabase credentials **must not** follow this pattern: the service role key
is a true secret and belongs server-side only.

---

## 3. Affected modules and workflows

### 3.1 Upload entry points (4)

| # | Entry point | File | Module(s) | Auth at upload |
|---|---|---|---|---|
| 1 | `FileField` (generic form control) | `src/ui/form-controls.tsx:265` | Tasks, Notices, Events, Sales Tasks | Authenticated |
| 2 | Photo field | `src/features/users/photo-field.tsx:39` | Users | Authenticated (admin) |
| 3 | Candidate résumé | `src/features/jobs/apply-page.tsx:137` | Job Applications | **Anonymous** |
| 4 | Demo-mode shim | `src/lib/uploads.ts:13-24` | All of the above | N/A — never reaches Firebase |

Entry point 3 is the security-critical one: an unauthenticated visitor currently uploads straight from the
browser into the shared bucket.

### 3.2 Read / preview / download / replace / delete workflows

| Workflow | Implementation | Status after migration |
|---|---|---|
| **Preview (image)** | `<img src={url}>` — `file-dialog.tsx:113` | Needs signed URL |
| **Preview (PDF)** | `<iframe src={url}>` — `file-dialog.tsx:120` | Needs signed URL |
| **Open in new tab** | `window.open(url)` — `file-dialog.tsx:100` | Needs signed URL |
| **Download** | `fetch(url)` → blob → anchor — `file-dialog.tsx:66-83` | Needs signed URL **+ CORS** |
| **Replace** | Not a distinct flow — re-upload then overwrite the form value | Unchanged |
| **Delete (from DB)** | Removes the URL from the array; the object stays in storage | See §4.2 |
| **Delete (from storage)** | **Does not exist anywhere in the codebase** | New capability |

The download path already degrades gracefully: when `fetch` is refused (no CORS header) it falls back to opening
a tab. The image preview has a `broken` state that renders a "could not be shown" panel on 404. **Both behaviours
must be preserved** — they are what will make missing-file cases (§7.4) tolerable.

### 3.3 Do not delete `firebaseConfig.js` blindly

The root file is dead code today, but `src/utils/firebaseConfig.js` is live and both carry the same project
config. Removing the root file is safe; removing the `src/utils` one breaks uploads until the new service lands.
Sequence matters — see Phase 7.

---

## 4. Pre-existing defects this migration should fix

These are current behaviours, not migration risks. Carrying them into Supabase would be a wasted opportunity.

### 4.1 Filename collisions silently overwrite files

`src/helpers/fileUploadHandling.js:10`

```js
const storageRef = ref(storage, `products/${file.name}`);
```

Every file from every module lands in one flat `products/` prefix, keyed by the **original filename**. Two
candidates who both upload `resume.pdf` — the second silently destroys the first, and the first application's
stored URL now serves the wrong person's document. There is no UUID, no per-module prefix, no timestamp.

The `products/` prefix itself is a leftover from unrelated template code.

### 4.2 Orphaned objects accumulate forever

No code path deletes from storage. Removing an attachment in the UI drops the URL from the MongoDB array and
leaves the object in the bucket indefinitely. Storage grows monotonically.

### 4.3 Sensitive documents are publicly readable by URL

`getDownloadURL()` returns a long-lived, token-bearing public URL. Anyone holding that string — no login
required — can read the object. The affected content includes **résumés, PAN and Aadhaar documents
(`User.documentChecklist`), payslips, and employee letters**. Private buckets plus short-lived signed URLs
(§6.3) are the direct remedy, and are the strongest single argument for this migration.

### 4.4 Inconsistent field shapes

`Task.files` is a **String** (`default: "Nil"`), while `Notice.files`, `Event.files` and `SalesTask.files` are
**arrays of String**. `JobApplication.resume` is a single required String. The Zod schema at
`src/features/tasks/schemas.ts:27` papers over this with `z.union([array, string])`. The migration must honour
both shapes; normalizing them is a separate, riskier change and is explicitly **out of scope**.

---

## 5. Firebase URLs already stored in MongoDB

### 5.1 Fields to scan

| Collection | Field | Type | Model reference |
|---|---|---|---|
| `tasks` | `files` | String | `src/models/Task.ts:5` |
| `notices` | `files` | [String] | `src/models/Notice.ts:4` |
| `events` | `files` | [String] | `src/models/Event.ts:24` |
| `saletasks` | `files` | [String] | `src/models/SalesTask.ts:26` |
| `users` | `photo` | [String] | `src/models/User.ts:251` |
| `users` | `documentChecklist` | [String] | `src/models/User.ts:247` |
| `jobapplications` | `resume` | String (required) | `src/models/JobApplication.ts:37` |

### 5.2 Not yet measured

**This inventory has not been run against any live database.** The sandbox performing this investigation has no
outbound DNS, and the instruction was explicit: do not write to MongoDB and do not assume facts not in evidence.
Phase 2 begins with a **read-only** inventory script producing counts per field.

Expected result on `windzard-hrms-atlas-test`: **near zero** real Firebase URLs. The seed script writes
`files: []` and the literal `"Nil"`. The meaningful population lives in the production/legacy database, which is
out of reach and out of scope until you provide access.

### 5.3 Legacy placeholder values — must survive

Three non-URL strings are stored where URLs belong: `"Nil"`, `"required"`, and `"true"`.
`isRealFile()` (`src/ui/file-dialog.tsx:30`) already filters them with
`/^(https?:|blob:|data:)/i`. **Any migration script must skip these, not attempt to fetch them.** They are the
most likely source of spurious "missing file" errors during backfill.

---

## 6. Supabase Storage architecture

Follows the existing layering: `src/server/*` for server-only logic, `src/lib/*` for shared client-safe helpers,
`src/app/api/*` for routes, authorization via `src/helpers/access.ts`.

### 6.1 New modules

```
src/server/storage/
  supabase.ts        Server-only client. Service role key. Never imported by a client component.
  service.ts         The centralized service: upload / signUrl / remove / copy / exists
  paths.ts           Deterministic object keys (fixes §4.1)
  index.ts           Public surface

src/app/api/files/
  upload/route.ts    POST  multipart → authorized upload → returns storage key
  sign/route.ts      POST  { keys[] } → authorized short-lived signed URLs
  [..key]/route.ts   DELETE authorized object removal (new capability, §4.2)
```

`src/lib/uploads.ts` keeps its **exact current exports** (`uploadFiles`, `fileLabel`), so none of the four
upload entry points change. It swaps the dynamic `@/helpers/fileUploadHandling` import for a `POST /api/files/upload`
call.

### 6.2 Buckets — both private

| Bucket | Contents | Rationale |
|---|---|---|
| `hrms-documents` | résumés, employee letters, payslips, `documentChecklist` | Personally identifying; strictest access |
| `hrms-attachments` | task / notice / event / sales-task files, user photos | Operational; still not public |

No public bucket. Every read goes through a signed URL.

### 6.3 Object key scheme (replaces `products/{filename}`)

```
{module}/{ownerId}/{yyyy}/{mm}/{uuid}-{sanitizedFilename}
e.g. job-applications/670f.../2026/10/3f9c1a7e-...-resume.pdf
```

Collision-proof, attributable, listable per module, and sortable by date.

### 6.4 Authorization model

Signed URLs are minted **server-side only**, after the existing session checks:

- `requireUser` / `requireAdmin` from `src/server/auth/session.ts`
- Row-level ownership mirroring the rules already in `src/helpers/access.ts`
- Default TTL **300 seconds**, configurable; long enough to open a PDF, short enough that a leaked URL expires

**The anonymous résumé upload (§3.1 #3) needs special handling.** It cannot carry a session. Proposal: the
public apply endpoint issues a **single-use, job-scoped upload ticket** server-side, so the browser never holds
storage credentials and cannot write outside the intended prefix. This is a genuine behaviour change at the
network layer, invisible to the candidate.

### 6.5 CORS

The download path (`file-dialog.tsx:66`) does `fetch(url)` and needs `Access-Control-Allow-Origin` on the
Supabase response or it will permanently fall back to the open-in-tab path. Configure CORS during Phase 3 and
verify explicitly — this is easy to miss because the fallback hides it.

---

## 7. Migration of existing files

### 7.1 Principles

- **Copy, never move.** No Firebase object is deleted in any phase of this plan.
- **No MongoDB writes** until a dedicated, separately approved phase.
- Every step is resumable and idempotent.

### 7.2 Phase A — read-only inventory

Scan the 7 fields in §5.1, classify every value as `firebase-url`, `placeholder`, `blob/data`, `supabase-key`,
or `unknown`. Output a JSON manifest. Writes nothing.

### 7.3 Phase B — copy to Supabase

For each `firebase-url`: download → checksum (SHA-256) → upload to the mapped bucket under a §6.3 key →
re-download → **compare checksums** → record `{ firebaseUrl, supabaseKey, sha256, bytes, status }`.

The mapping manifest is a **file on disk, not a MongoDB collection** — requirement 12 keeps Atlas unchanged.

### 7.4 Missing or inaccessible files

Classify rather than fail:

| Status | Meaning | Action |
|---|---|---|
| `OK` | Copied, checksums match | Mapped |
| `MISSING_404` | Object gone from Firebase | Record; **leave Mongo untouched** |
| `FORBIDDEN_403` | Token revoked / rules changed | Record; manual review |
| `CORRUPT` | Checksum mismatch | Record; do not map; retry once |
| `PLACEHOLDER` | `"Nil"` / `"required"` / `"true"` | Skip — not a file (§5.3) |
| `TIMEOUT` | Transient | Retry with backoff, then record |

Unmapped values keep their Firebase URL, and the resolver (§8.1) serves it unchanged. A genuinely missing file
renders the existing "could not be shown" panel — already-correct behaviour, not a regression.

---

## 8. Backward compatibility

### 8.1 Resolver — the compatibility core

One function, applied wherever a stored value becomes a displayable URL:

| Stored value | Detection | Resolution |
|---|---|---|
| `https://firebasestorage.googleapis.com/...` | host match | **Return unchanged** (legacy, still served by Firebase) |
| `blob:` / `data:` | prefix | Return unchanged (demo mode) |
| `"Nil"` / `"required"` / `"true"` | `!isRealFile()` | Not a file — render nothing |
| `{module}/{...}` key | no scheme | Mint a signed URL |
| `https://<project>.supabase.co/...` | host match | Pass through / re-sign |

This makes Firebase and Supabase values coexist **indefinitely**. No database rewrite is required for the
application to work — that becomes an optional cleanup (Phase 8), not a prerequisite.

### 8.2 Driver flag

`STORAGE_DRIVER = firebase | supabase | dual` controls **writes only**; reads always use the resolver. Flipping
to `firebase` restores previous behaviour without a deploy.

---

## 9. Required environment variables

Names only — **nothing has been created or modified**, per your instruction.

| Variable | Scope | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server only — secret** | Signing + server uploads. Never `NEXT_PUBLIC_*` |
| `SUPABASE_STORAGE_BUCKET_DOCUMENTS` | Server | Default `hrms-documents` |
| `SUPABASE_STORAGE_BUCKET_ATTACHMENTS` | Server | Default `hrms-attachments` |
| `SUPABASE_SIGNED_URL_TTL` | Server | Seconds; default `300` |
| `STORAGE_DRIVER` | Server | `firebase` \| `supabase` \| `dual` |

The existing hardcoded Firebase config should move to `NEXT_PUBLIC_FIREBASE_*` variables during the transition
so the legacy read path stays configurable — a follow-up, not a blocker.

**Provisioning note:** Supabase can be provisioned through the Vercel Marketplace integration, which wires the
`NEXT_PUBLIC_SUPABASE_URL` and key variables into the project automatically. Evaluate that route at Phase 2
rather than creating a standalone project and hand-copying secrets.

---

## 10. Implementation phases

| Phase | Work | Writes? | Gate |
|---|---|---|---|
| **1** | Investigation + this document | None | ✅ Complete |
| **2** | Provision Supabase; create private buckets + policies; read-only MongoDB inventory | Bucket creation only | **Approval** |
| **3** | Build `src/server/storage/*` + `/api/files/*`; CORS; unit tests. `STORAGE_DRIVER=firebase` — dormant | None | Approval |
| **4** | Switch `src/lib/uploads.ts` to the API. New uploads → Supabase. Reads dual-mode | New files only | Approval |
| **5** | Backfill copy (§7.3) | Supabase only; **no Mongo, no Firebase deletes** | Approval |
| **6** | Verification (§11) | None | Approval |
| **7** | Remove dead `firebaseConfig.js`; retire `fileUploadHandling.js` | Code only | Approval |
| **8** | *Optional:* rewrite Mongo URLs → keys | **MongoDB writes** | **Separate explicit approval** |
| **9** | *Optional:* decommission Firebase bucket | Destructive | **Separate explicit approval + retention window** |

Phases 8 and 9 are deliberately severed from the rest. The system is fully functional without either.

---

## 11. Verification strategy

**Per-file:** SHA-256 of source vs destination; byte-length match; content-type preserved.

**Per-module smoke tests** — upload, preview, open-in-tab, download, remove, persistence after refresh, for each
of: Tasks, Notices, Events, Sales Tasks, User photo, User documentChecklist, Job Application résumé.

**Authorization tests** (the point of the migration):
- Unauthenticated request for a signed URL → 401
- Employee requesting another employee's document → 403
- Expired signed URL → denied
- Raw object path without a signature → denied
- Bucket listing from the browser → denied

**Regression:** the existing QA runner pattern (`qa-runner.cjs`) extends naturally — same marker discipline,
same baseline/after comparison.

**Data integrity:** inventory counts before and after must be identical; Phases 1–7 write nothing to MongoDB, so
any delta is a defect.

---

## 12. Rollback

| Phase | Rollback | Data loss |
|---|---|---|
| 2 | Delete buckets | None |
| 3 | Revert code; flag was never on | None |
| 4 | `STORAGE_DRIVER=firebase` | Files uploaded during the window stay in Supabase and remain readable via the resolver |
| 5 | Stop; delete copied objects | None — Firebase untouched |
| 6 | N/A | None |
| 7 | Revert commit | None |
| 8 | Restore URLs from the mapping manifest | Recoverable **only if the manifest is retained** |
| 9 | **Not reversible** | Total, if the retention window has lapsed |

Phases 1–7 are fully reversible. The irreversible boundary is Phase 9.

**Retention requirement:** keep the Firebase bucket read-only and intact for a minimum of **90 days** after
Phase 6 sign-off.

---

## 13. Open questions

1. **Old HRMS URL / legacy database access** — not provided, and deliberately not assumed. §5.2 cannot be
   quantified without it.
2. **Production Atlas access** — the real Firebase URL population is there, not in the test database.
3. **Retention policy** — is 90 days correct for your compliance posture?
4. **Résumé access scope** — may any authenticated employee open a candidate résumé, or admin/HR only? This
   decides a policy rule in §6.4 and is a business decision, not a technical one.
5. **Supabase provisioning route** — Vercel Marketplace integration, or a standalone project?

---

## 14. What was not done

Per your instructions: no code modified, no Supabase resources created, no MongoDB writes, no environment
variables changed, no Firebase URLs altered, no files deleted, nothing committed, pushed or deployed. The old
HRMS URL was not assumed or invented.
