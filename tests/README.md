# Tests

Two tiers, kept apart by **file name**, because the difference matters: one tier
is safe to run at any time, the other writes to real cloud storage or needs a
running server and a database.

## Tier 1 — offline (`*.test.mjs`, `*.test.ts`)

No network, no database, no credential. Everything external is stubbed, so these
can run on any machine, in any order, as often as you like.

```bash
# the whole offline tier
node --test tests/attendance/dashboard-pause.test.mjs tests/attendance/punch-availability.test.mjs
node --import ./tests/api/lib/route-hook.mjs     --test tests/api/by-id-object-id.test.mjs tests/rbac/enforcement.test.ts \n  tests/attendance/list-filters.test.ts
# note the driver: this suite asserts the Supabase path, and its `before` hook
# refuses to run without it (the adapter is stubbed, so nothing leaves the process)
node --import ./tests/rbac/lib/service-hook.mjs --test tests/rbac/roles-service.test.ts
STORAGE_DRIVER=supabase node --import ./tests/storage/lib/storage-hook.mjs --test tests/storage/hybrid-mock.test.mjs
node --test tests/storage/storage-preflight.test.mjs tests/auth/login-no-demo-credentials.test.mjs \n  tests/ui/dropdown-radio-close.test.ts
node --import ./tests/auth/lib/alias-hook.mjs    --test \
  tests/attendance/record-selection.test.mjs tests/attendance/status-column.test.ts tests/attendance/clock-skew.test.mjs \
  tests/auth/account-state.test.ts tests/auth/email.test.ts tests/auth/file-acl.test.mjs \
  tests/auth/role-permissions.test.mjs tests/auth/request-delete-policy.test.mjs tests/rbac/catalogue.test.ts tests/rbac/migrate.test.ts \
  tests/rbac/rules.test.ts tests/rbac/ui-matrix.test.ts tests/rbac/route-coverage.test.ts tests/ui/rbac-navigation.test.ts \
  tests/notifications/badges.test.mjs tests/notifications/badge-clear-on-open.test.mjs \
  tests/tasks/tracker-update.test.ts tests/forms/validation.test.mjs tests/ui/leader-tile.test.ts \
  tests/letters/letter-requirements.test.mjs tests/auth/auth-logger.test.mjs \n  tests/forms/user-record-layout.test.mjs tests/forms/profile-work-fields.test.mjs \n  tests/forms/payslip-request-status.test.ts
```

Each suite names its own command in its header comment; the three `--import`
hooks exist because a file under `src/` uses `@/…` path aliases that plain Node
cannot resolve, and because a route handler has to be given stubs for the
session, the database and the storage adapter.

## Tier 2 — live (`verify-*.mjs`)

**These touch real resources.** They are deliberately *not* named `*.test.mjs`,
so `node --test` directory discovery cannot sweep them into a Tier 1 run, and
they are never part of a batch command.

| File | What it needs | What it does to real resources |
| --- | --- | --- |
| `storage/verify-object.mjs` | `.env.local` + a QA Supabase project | **writes and deletes objects.** Gated: skips unless `STORAGE_LIVE_TESTS=1` |
| `storage/verify-hybrid.mjs` | a running server with `STORAGE_DRIVER=supabase` + a local disposable database | uploads, signs and deletes objects; creates its own QA users and job |
| `storage/verify-direct-upload.mjs` | same | same |
| `auth/verify-identity.mjs` | a running server + a local disposable database | signs in, exercises the identity surface |
| `auth/verify-role-permissions.mjs` | a running server + a local disposable database | creates, probes and removes its own fixture rows |
| `attendance/verify-timer.mjs` | a running server + a local disposable database | creates its own QA user and attendance rows, then removes them |
| `jobs/verify-public-apply.mjs` | a running server + a local disposable database | exercises the public apply flow |

Rules for this tier:

1. **Never point one at production or at Atlas.** They are written for a local
   disposable database and a QA storage project, and several assert that before
   starting (`tests/auth/lib/preflight.mjs`).
2. **Run them one at a time, deliberately**, and read the header first — it
   states exactly what the file creates and removes.
3. `verify-object.mjs` additionally requires `STORAGE_LIVE_TESTS=1`. Without it
   every case skips before `.env.local` is read, before the storage service is
   imported, and therefore before any bucket operation is possible.

## Why `verify-object.mjs` is gated and the others are not

It was the one file in the tree named `*.test.mjs` while behaving like Tier 2:
it loaded `.env.local`, forced `STORAGE_DRIVER=supabase`, and PUT real bytes to
signed URLs. Any batch command that matched `*.test.mjs` therefore reached the
cloud without anyone intending it — which happened during the October 2026
verification runs (disclosed in `HRMS-Comparison-Output/FINAL-TL-HANDOVER.md`
§4.5). The other Tier 2 files already required a `--base-url`, so they could not
run by accident.

The **mock** counterpart of that surface is `storage/hybrid-mock.test.mjs`
(Tier 1): the six real `/api/files` route handlers against an in-memory bucket,
with no credential in the process.

## What the two tiers can and cannot establish

Tier 1 proves the application's own logic: authentication, authorization, the
key grammar, size and type limits, the storage-driver gate, error mapping and
the legacy-URL read path. It cannot prove that a signed upload actually lands,
that bucket ACLs are right, or that a TTL expires — those need Tier 2, and until
Tier 2 has been run against a QA project, the affected endpoints stay
**LIVE END-TO-END NOT TESTED** in any report.
