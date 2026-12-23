# MongoDB → PostgreSQL: Single-Database Plan

All data ends up in **one PostgreSQL database**, accessed through **Drizzle ORM**. MongoDB is retired.

- **Old data:** every Mongo document is imported once, unchanged, into a JSONB column in the `legacy` schema.
- **New data:** goes into normal relational tables in `public`.
- **One view per module** (`*_all`) combines both into the same shape, so the app reads one source and Postgres
  does the merging, paging and sorting.
- **Master data** (users, roles, departments, …) is converted fully into relational tables from day one. It is never
  split.

The frontend, API URLs and JSON response shapes do not change.

> This replaces the earlier *Mongo + Postgres hybrid* plan (old rows stay in Mongo, split by a `DB_CUTOVER_AT`
> date). That plan needed a cross-database merge sort, summed counts and two query paths per module. In one
> database a SQL view does that work, so the cutover-date split is dropped.

## Status (2026-12-22)

Done under the earlier plan. The **kept** pieces carry over unchanged:

| Piece | File | Fate |
|---|---|---|
| Drizzle client (pooled, lazy, cached) | [src/server/db/postgres.ts](src/server/db/postgres.ts) | **Keep** |
| `newId()` → 24-hex id | [src/server/db/ids.ts](src/server/db/ids.ts) | **Keep** (later drop its `mongoose` import, §4) |
| Attendance table (RLS on, unique user+day) | [src/server/db/schema/attendance.ts](src/server/db/schema/attendance.ts), [drizzle/0000_attendance.sql](drizzle/0000_attendance.sql) | **Keep** |
| Repository contract `AttendanceCriteria` / `AttendanceRepo` | [src/server/repositories/attendance/types.ts](src/server/repositories/attendance/types.ts) | **Keep**: the pattern every module copies |
| Postgres attendance repo | [src/server/repositories/attendance/pg.ts](src/server/repositories/attendance/pg.ts) | **Keep**. Point reads at `attendance_all` and remove its `cutover` import |
| Routes calling `attendanceRepo()` | `src/app/api/attendance/**/route.ts` | **Keep** |
| Cutover + window split | [src/server/db/cutover.ts](src/server/db/cutover.ts) | **Retire** |
| Hybrid repo / Mongo repo / Mongo filter | [hybrid.ts](src/server/repositories/attendance/hybrid.ts), [mongo.ts](src/server/repositories/attendance/mongo.ts), [mongo-filter.ts](src/server/repositories/attendance/mongo-filter.ts) | **Retire** at cutover (§9 phase 5) |
| Hybrid tests | [tests/attendance/hybrid-repo.test.ts](tests/attendance/hybrid-repo.test.ts) | Replace with view/repo tests |
| Health check | `pnpm db:check` ([scripts/db-check.mjs](scripts/db-check.mjs)) | Keep; drop the `DB_CUTOVER_AT` check |

Scripts: `pnpm db:generate` · `pnpm db:migrate` · `pnpm db:studio` · `pnpm db:check`.

**Next:** phase 0, profiling the Mongo data (§9).

---

## 1. Why one database instead of the hybrid

| Concern | Mongo + Postgres hybrid | Single Postgres |
|---|---|---|
| Combining old + new rows | App-side merge, summed counts, merge sort for non-date sorts, page-depth cap | `UNION ALL` view; Postgres pages and sorts |
| Filling in `user` | Batch lookup across databases | SQL `JOIN` |
| Reports / totals | One query per database, added up in the service | One SQL query |
| Sort / null / collation rules | Must be matched by hand across two engines | One engine |
| Connections, backups, ops | Two | One |
| Rollback | Unset env var | Mongo kept read-only for 2–4 weeks (§10) |

---

## 2. Which data goes where

| Kind | Collections | Old rows | New rows |
|---|---|---|---|
| **Master / config** | User, Role, RbacState, Department, Designation, City, State, Client, Status, SaleStatus, LetterTemplate, Holiday, Job, Internship, Experience, AccountSwitch | **Converted to relational tables** at import (phase 2) | Same relational tables |
| **Date-based records** | Attendance, LeaveRequest, Payslip, PayslipRequest, Task, SalesTask, JobApplication, EmployeeLetter, LetterSnapshot, Notice, Event, RbacAudit, StatusTracker | `legacy.<name>` as JSONB | `public.<name>` relational |

Master data cannot be split by date: a user created in 2023 is still edited, logs in and is joined to in 2027, and new
tables need real foreign keys to users and roles. These collections are small, so converting them up front is cheap.
They move **together**, because almost every record points at `User`.

### ID decision: keep 24-hex ids

Primary keys are `char(24)` strings. Imported rows keep their Mongo `_id`, and new rows get `newId()`.

- `session._id`, `isObjectId()` ([src/server/http/object-id.ts](src/server/http/object-id.ts)), every `[id]` route and
  the frontend already assume 24-hex ids.
- A reference inside a legacy JSONB doc (`doc->>'user'`) is the same string as a relational `user_id`, so old and new
  rows join to `users` the same way, with no id-mapping table.
- The ids start with a timestamp, so they still sort roughly by time.

---

## 3. Database layout

```
schema legacy                       ← filled by the import; afterwards only old rows' edits and deletes (§6.2)
  legacy.attendance   (id char(24) PK, doc jsonb NOT NULL, imported_at timestamptz)
  legacy.leave_request (…same shape…)
  …one table per Mongo collection, master data included (kept as the raw archive)

schema public                       ← the application's tables
  users, roles, user_roles, departments, …            ← master data, relational, FKs on
  attendance, leave_request, payslip, …               ← new date-based rows, relational, FKs on
  attendance_all, leave_request_all, …   (VIEWS)      ← relational ∪ legacy, one shape
```

### 3.1 The legacy tables

```sql
CREATE SCHEMA legacy;

CREATE TABLE legacy.attendance (
  id          char(24) PRIMARY KEY,          -- the Mongo _id
  doc         jsonb    NOT NULL,             -- the whole document, Extended JSON already flattened (§5.2)
  imported_at timestamptz NOT NULL DEFAULT now()
);
```

Every collection is imported this way, master data included. For master data, `legacy.*` is only the raw archive and
the source of the phase-2 conversion. The app never reads it.

### 3.2 Safe conversion helpers

One bad value in one old document (`"createdAt": "N/A"`) would make a plain `::timestamptz` cast fail, and with it
**every query on the view**. The views therefore use helpers that return `NULL` instead of raising.

The helpers are also `IMMUTABLE`, so they can be used in expression indexes. Postgres only accepts immutable
expressions in indexes, and a plain text → `timestamptz` cast is not immutable because it depends on the session's
`TimeZone` setting. The helpers avoid that by always reading ISO-8601 strings as UTC.

```sql
CREATE FUNCTION legacy.ts(v text) RETURNS timestamptz
LANGUAGE plpgsql IMMUTABLE PARALLEL SAFE AS $$
BEGIN
  RETURN (v::timestamp AT TIME ZONE 'UTC');      -- ISO strings from the import are always UTC ("…Z" stripped)
EXCEPTION WHEN others THEN
  RETURN NULL;
END $$;

CREATE FUNCTION legacy.num(v text) RETURNS numeric
LANGUAGE plpgsql IMMUTABLE PARALLEL SAFE AS $$
BEGIN RETURN v::numeric; EXCEPTION WHEN others THEN RETURN NULL; END $$;

CREATE FUNCTION legacy.bool(v text) RETURNS boolean
LANGUAGE plpgsql IMMUTABLE PARALLEL SAFE AS $$
BEGIN RETURN v::boolean; EXCEPTION WHEN others THEN RETURN NULL; END $$;
```

> `IMMUTABLE` is a promise to the planner. It holds only because the import writes every date as a UTC ISO string
> (§5.2). Never feed these helpers local-time strings.

### 3.3 The combined view

```sql
CREATE VIEW public.attendance_all AS
SELECT id, user_id, work_day, date, office_in, office_out, lunch_in, lunch_out, break_in, break_out,
       breaks, total_working_hours, ip_address, status, created_at, updated_at,
       'current'::text AS source
FROM public.attendance
UNION ALL
SELECT l.id,
       (l.doc->>'user')::char(24),
       (legacy.ts(l.doc->>'createdAt') AT TIME ZONE 'Asia/Kolkata')::date,
       legacy.ts(l.doc->>'date'),
       l.doc->>'officeIn',  l.doc->>'officeOut',
       l.doc->>'lunchIn',   l.doc->>'lunchOut',
       l.doc->>'breakIn',   l.doc->>'breakOut',
       COALESCE(l.doc->'breaks', '[]'::jsonb),
       l.doc->>'totalWorkingHours',
       l.doc->>'ipAddress',
       COALESCE(l.doc->>'status', 'Absent'),
       legacy.ts(l.doc->>'createdAt'),
       legacy.ts(l.doc->>'updatedAt'),
       'legacy'
FROM legacy.attendance l;
```

Rules for every `*_all` view:

- **Same columns, same types, same defaults on both halves.** The repo maps one row shape to the API JSON, so the
  frontend cannot tell old from new.
- The `source` column is for debugging and tells the repo which table an edit goes to (§6.2). It is not sent to the client.
- Views are written as hand-written SQL migrations in `drizzle/`. Drizzle reads them with `pgView(...).existing()`.

### 3.4 Indexes on the legacy half

Without expression indexes, a newest-first list on the view reads every old row. Each legacy table gets the same
indexes as its relational twin, built on the same expressions the view uses:

```sql
CREATE INDEX legacy_attendance_user_created_idx
  ON legacy.attendance ((doc->>'user'), legacy.ts(doc->>'createdAt') DESC);
CREATE INDEX legacy_attendance_created_idx
  ON legacy.attendance (legacy.ts(doc->>'createdAt') DESC);
```

With matching indexes on both halves, `ORDER BY created_at DESC LIMIT n` on the view runs as a *Merge Append* and reads
only about `n` rows. Check this with `EXPLAIN` for every view (§11).

### 3.5 Master data tables

These are ordinary normalized tables with foreign keys. Mongo arrays map as follows:

| Mongo shape | Postgres |
|---|---|
| Array of refs (`User.roles: [ObjectId → Role]`) | Join table `user_roles(user_id, role_id)` with FKs |
| Array of strings (`Job` tags, `documentChecklist`, `photo`) | `text[]` |
| Free-form / varying shape (`RbacAudit.before/after` = `Mixed`, untyped `type: []` on User, LetterTemplate's nested block, attendance `breaks`) | `jsonb` |
| Money (Payslip amounts) | `numeric(12,2)`, never `real` / `double` |
| `Date` | `timestamptz` |

**JSONB only for data whose shape really varies.** Anything that is filtered, sorted, joined or reported on is a real
column.

---

## 4. Drizzle setup

Already in place ([drizzle.config.ts](drizzle.config.ts), [src/server/db/postgres.ts](src/server/db/postgres.ts)):

- `DATABASE_URL`: Supabase **transaction pooler** (port 6543), used by the app. `prepare: false`, `max: 5`, client
  cached on `globalThis`.
- `DIRECT_DATABASE_URL`: direct connection (port 5432), used only by `drizzle-kit` migrations and the import script.
- Transactions (`db.transaction()`) work through the transaction-mode pooler.

Changes:

- Add `schemaFilter: ["public", "legacy"]` to `drizzle.config.ts`, and declare the legacy tables with `pgSchema("legacy")`.
- Views and the §3.2 helpers are hand-written SQL migrations, because drizzle-kit does not generate them.
- Once Mongoose is removed, `newId()` needs its own ObjectId generator (4-byte seconds + 5 random bytes + 3-byte
  counter, hex). This is about 15 lines, so the `mongoose` dependency can go.
- `DB_CUTOVER_AT` is no longer used.

> Check the installed `drizzle-orm` version's docs (`node_modules/drizzle-orm/`) before writing code. Its API changes
> between major versions.

---

## 5. The import

### 5.1 Script: `scripts/import-mongo.mjs`

For each collection: stream the documents with the Mongo driver, normalize them (§5.2), and insert them in batches of
1,000 into `legacy.<table>`:

```sql
INSERT INTO legacy.attendance (id, doc) VALUES … 
ON CONFLICT (id) DO UPDATE SET doc = EXCLUDED.doc, imported_at = now();
```

- **Safe to re-run.** The final re-sync before cutover (phase 5) is the same script, limited to
  `updatedAt >= <last run>`.
- **Self-checking.** At the end it compares, per collection, the Mongo `countDocuments()` with the Postgres
  `count(*)`, plus a checksum of 100 random documents. Any mismatch fails the run.
- Uses `DIRECT_DATABASE_URL`.

### 5.2 Extended JSON must be flattened at import

Mongo's export formats wrap types. If these reach JSONB unchanged, every view expression has to handle two shapes.

| Mongo value | Stored in JSONB as |
|---|---|
| `ObjectId` / `{"$oid": "…"}` | `"65a1…"` (24-hex string) |
| `Date` / `{"$date": …}` | `"2025-03-04T09:15:00.000"` (UTC ISO, no `Z`, as §3.2 expects) |
| `Decimal128`, `NumberLong` | JSON number (or string if it would lose precision) |
| `undefined` | key omitted |
| Arrays of ObjectIds | arrays of 24-hex strings |

---

## 6. Application layer

### 6.1 One Postgres repository per module

The `AttendanceRepo` contract stays. Each module gets a Postgres repository that:

- **reads** from `<module>_all` (list, count, findById, reports), joining `users` and the other master tables to fill in
  references in the same JSON shape Mongoose's `.populate()` produced;
- **writes** new rows to `public.<module>`.

The 41 routes that use the shared CRUD factory [src/server/crud/resource-route.ts](src/server/crud/resource-route.ts)
move by giving that factory a repository option. Its `filters:` callbacks return Mongo query objects today, so they
must return neutral criteria (the `AttendanceCriteria` pattern) instead.

### 6.2 Editing and deleting old rows: edit in place, in the JSON

**Decision (2026-12-22): an old row stays in `legacy.<table>` when edited. The edit is written into its JSONB
`doc`.** It is never moved to the relational table.

A view built on `UNION ALL` cannot be updated directly, so the repo picks the table by the row's `source`:

| `source` | Update | Delete |
|---|---|---|
| `current` | `UPDATE public.<table> SET <columns> WHERE id = $1 AND <guard>` | `DELETE FROM public.<table>` |
| `legacy` | `UPDATE legacy.<table> SET doc = doc \|\| $patch::jsonb WHERE id = $1 AND <guard on doc>` | `DELETE FROM legacy.<table>` |

```sql
-- admin corrects Office Out on a 2025 attendance row
UPDATE legacy.attendance
SET    doc = doc || '{"officeOut": "18:30", "updatedAt": "2026-12-22T09:15:00.000"}'::jsonb
WHERE  id = '65a1…'
  AND  doc->>'officeOut' IS NULL           -- same "unchanged" guard as the relational path
RETURNING *;
```

Rules for the legacy write path:

- **One mapping per module, kept next to its view.** The view turns `doc` keys into columns (`officeOut` →
  `office_out`). The write path needs the reverse: column → `doc` key, plus how each value is written. Keep both
  in the same module file, `src/server/repositories/<module>/legacy-map.ts`, so a field change updates both.
- **Write values in the import format (§5.2):** ids as 24-hex strings, dates as UTC ISO strings without `Z`, money
  as JSON numbers. Anything else would make the §3.2 helpers return `NULL` and the row would show blanks.
- **Always set `updatedAt`** in the `doc`; the view reads `updated_at` from it.
- **Top-level keys merge with `||`.** A nested change (one item inside `breaks`) uses
  `jsonb_set(doc, '{breaks,2,breakOut}', …)`, or the repo rewrites the whole array.
- **Validate in the app before writing.** `legacy.*` has no `NOT NULL`, FK or `CHECK`, so the zod schema the
  route already uses is the only guard. For references (e.g. a changed `user`), the repo checks the target exists in
  `public.users`.
- The expression indexes (§3.4) and the view update automatically; nothing else changes.

Consequences:

- Admins can still correct history, and the JSON stays the single copy of each old row.
- Each date-based module has **two write paths** (relational and JSON) for as long as it has legacy rows. Phase 7
  removes the JSON path for a module once its legacy rows are converted.
- Old rows do not gain database constraints by being edited; only phase 7 gives them those.

### 6.3 Unique rules that span both halves

Postgres cannot put a unique constraint across two tables. Where a rule must cover old and new rows (attendance:
one row per user per IST day), a `BEFORE INSERT` trigger on `public.attendance` rejects the insert if
`legacy.attendance` has a row for the same user and day. That check is backed by the §3.4 index. The existing unique
index still covers the relational half and the double-Office-In race.

### 6.4 Search and sort behaviour changes

| Mongo | Postgres |
|---|---|
| `$regex` with `i`, escaped by `literal()` | `ILIKE` with `%`, `_` and `\` escaped |
| Binary string sort | Set `COLLATE "C"` on sortable text columns if the old order must stay identical. Otherwise accept the locale order and note it in release notes. |
| Nulls first ascending | `NULLS FIRST` / `NULLS LAST` set explicitly in the repo |
| missing vs `undefined` vs `null` | All are `NULL`. The repo omits `NULL` keys where the frontend expects a missing field. |
| `$set` on nested paths | `jsonb_set` for JSONB columns; plain `UPDATE` for real columns |

### 6.5 Mongo-only behaviour to move into code

| Item | Where | Becomes |
|---|---|---|
| `roleSchema.pre("validate")` | [src/models/Role.ts:50](src/models/Role.ts#L50) | A check in the roles service |
| `session.withTransaction` | [src/server/rbac/roles-service.ts](src/server/rbac/roles-service.ts), [src/server/rbac/migrate.ts](src/server/rbac/migrate.ts) | `db.transaction()` |
| `JobApplication.aggregate` | [src/app/api/jobs/route.ts](src/app/api/jobs/route.ts), [src/app/api/jobs/[jobId]/statuses/route.ts](src/app/api/jobs/[jobId]/statuses/route.ts) | `GROUP BY` |
| `Task.insertMany` | [src/app/api/tasks/route.ts](src/app/api/tasks/route.ts) | Multi-row `INSERT … RETURNING` |
| 48 `.populate()` calls | across routes and `resource-route.ts` | Joins in the repos |

---

## 7. Timezone rules

- All columns are `timestamptz`. Drizzle returns JS `Date`, which serializes to the same ISO strings Mongo returned.
- `work_day` is the IST calendar day (`APP_TIME_ZONE`, Asia/Kolkata), computed the same way for both halves:
  - the app sets it on insert;
  - the view computes it with `AT TIME ZONE 'Asia/Kolkata'`.
- Imported dates are UTC ISO strings (§5.2), which is what makes the `IMMUTABLE` helpers correct.

---

## 8. Tests

- The 53 test files stub Mongoose models through `tests/api/lib/route-hook.mjs`, `tests/rbac/lib/service-hook.mjs`
  and the others. Add a Postgres equivalent: either a stub that records Drizzle calls (like `model.mjs`), or PGlite
  running the real migrations, including the views and helpers. **PGlite is recommended**, because view projections
  and helper functions cannot be checked with stubs.
- For each view, test that a legacy row and a current row come out with identical keys and types.
- Snapshot tests: record real API responses before phase 4 and compare them after.

---

## 9. Rollout phases

| # | Phase | Work | Done when |
|---|---|---|---|
| 0 | **Profile the data** | Read-only `scripts/profile-mongo.mjs`. For each collection it reports: count, size, field → types seen, values the §3.2 helpers would turn into `NULL`, references to missing documents, and duplicates against the planned unique rules (email, employee code, attendance user+day). | Report reviewed; cleanup list agreed. |
| 1 | **Import into `legacy`** | Migration for the `legacy` schema and §3.2 helpers. Run `import-mongo.mjs` against **staging** from a production snapshot. | Counts and checksums match for every collection. |
| 2 | **Master data → relational** | Drizzle schemas for users, roles, `user_roles`, RBAC state, departments, … Conversion as `INSERT … SELECT … FROM legacy.*` in a SQL migration. FKs added `NOT VALID`; fix the rejected rows; `VALIDATE CONSTRAINT`. | All FKs validated; a staging login works against Postgres users. |
| 3 | **Date-based modules: table + view + indexes** | Per module: relational table with FKs, `*_all` view, legacy expression indexes, and the §6.3 trigger where needed. Attendance first (its table exists). | `EXPLAIN` shows index use on both halves; the identical-shape test passes. |
| 4 | **Repositories and routes** | Postgres repos reading the views and writing the tables. Legacy rows edited in place in the JSON, with a `legacy-map.ts` per module (§6.2). `resource-route.ts` repository option. Move the §6.5 items. Auth and RBAC read users from Postgres. | Whole test suite green on PGlite; snapshot diff clean on staging. |
| 5 | **Production cutover (one window)** | Night window in IST: maintenance mode on (writes frozen) → re-run `import-mongo.mjs` for rows changed since phase 1 → re-run the phase-2 conversion for changed master rows → deploy the Postgres build → smoke test → maintenance off. Mongo switched to read-only. | First day's records land in `public.*`; history is visible through the views. |
| 6 | **Retire Mongo** | After 2–4 quiet weeks: remove Mongoose, `src/models/`, `src/config/dbConfig.ts`, `mongo_url`, the retired repos and `cutover.ts`. Take a final Mongo dump to cold storage. | `mongoose` is gone from `package.json`. |
| 7 | **Convert the remaining legacy rows (optional)** | Per module: `INSERT INTO public.x SELECT <view projection> FROM legacy.x`, then delete them from `legacy.x`. Rows that fail go to a fix list. Then simplify the view to the table alone, or drop it. The app does not change, because it already reads the view. | `legacy.<module>` is empty; one schema per module. |

Phase 7 can run whenever convenient, module by module. Until then old rows stay in the JSON, edits included
(§6.2). For each module it also removes the JSON write path and its `legacy-map.ts`.

---

## 10. Rollback

| When | How |
|---|---|
| Before phase 5 | Nothing to do: production still runs on Mongo. |
| During the phase 5 window | Redeploy the previous build; Mongo was only frozen, never changed. |
| After phase 5, within 2–4 weeks | `scripts/export-to-mongo.mjs` copies rows created or updated in Postgres since cutover back into Mongo (same ids), then redeploy the Mongo build. **Write and test this script before phase 5.** |
| After phase 6 | Restore from Postgres backups (Supabase PITR); Mongo is gone. |

---

## 11. Verification checklist

- [ ] Import: per-collection count and checksum match (phase 1, and again in phase 5).
- [ ] No legacy value turns into `NULL` unless it is on the phase-0 report.
- [ ] Each `*_all` view: a legacy row and a current row serialize to identical keys and types.
- [ ] `EXPLAIN` on newest-first list, per-user list and month filter: index scans on both halves, no full scan of
      `legacy.*`.
- [ ] Paging across the old/new boundary: pages 1…N contain every row exactly once.
- [ ] Editing a legacy row changes only its `doc` in `legacy.<table>`: no row appears in `public`, the id is the
      same, and `updatedAt` is set.
- [ ] After a legacy edit, the view returns the new values with the right types (no `NULL` from a badly written date
      or id).
- [ ] The guard works on legacy rows: a second, stale edit (break double-tap) changes nothing.
- [ ] An edit that fails zod validation, or points at a missing user, is rejected before the JSON is touched.
- [ ] Double-click Office In → exactly one row and a 409; also when a legacy row exists for that day.
- [ ] A day opened before cutover can still be closed (Office Out) after it, through the JSON edit path.
- [ ] `[id]` routes accept old and new ids; a malformed id is still 400 before any query.
- [ ] Login, RBAC checks and every populated list work against Postgres users.
- [ ] Snapshot diff of real API responses before vs after is empty, apart from the documented sort-order changes.

---

## 12. Risks and bottlenecks

| Risk | Mitigation |
|---|---|
| Two shapes per date-based module (view's JSONB half + table) until phase 7 | One view per module is the only place that knows the JSONB shape; phase 7 removes it. |
| One bad legacy value breaking every query on a view | Safe-cast helpers (§3.2); phase-0 profiling. |
| Slow queries on the legacy half | Expression indexes matching the view (§3.4); `EXPLAIN` check per view. |
| Poor planner estimates on JSONB | `ANALYZE` after import; expression indexes also give the planner statistics for their expressions. |
| No FKs / `NOT NULL` on legacy rows, also after edits | Phase-0 report; zod validation and reference checks before every JSON write (§6.2); constraints only after phase 7. |
| Two write paths per date-based module (columns and JSON) | One `legacy-map.ts` per module beside its view (§6.2); tests for each JSON write; phase 7 removes it. |
| A JSON edit writing a value in the wrong format, so the view shows blanks | Writes go only through `legacy-map.ts`, which uses the §5.2 formats; checklist test (§11). |
| Unique rules spanning both halves | Trigger (§6.3) where it matters. |
| Users / auth move is the riskiest step | Full rehearsal on staging with a production snapshot; snapshot tests; rollback script ready. |
| Extended JSON leaking into JSONB | Flattened at import (§5.2); the import fails on unknown `$`-prefixed keys. |
| Sort order changes (collation, nulls) | Explicit `COLLATE` / `NULLS` in repos (§6.4); note in release notes. |
| Test harness rewrite is large (53 files) | PGlite with the real migrations (§8); start in phase 3, not at the end. |
| Serverless connection exhaustion | Transaction pooler, `prepare: false`, `max: 5`, client cached on `globalThis`. |
| Supabase limits (storage, connections, backups) | Check plan limits and enable PITR before phase 5. Confirm RLS does not block the server's role. |

**Decisions to confirm:**
- Cutover window date and time.
- `COLLATE "C"` to keep the exact old sort order, or accept locale order?
- PGlite or stubs for tests?
- When to run phase 7?
