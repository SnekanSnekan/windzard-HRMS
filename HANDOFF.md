# Windzard HRMS — Handoff

**Date:** 24 Dec 2026  
**For:** the team lead, and whoever picks up the next piece of work

The Windzard HRMS is a rebuild of the old HR app on Next.js 16 (App Router),
React 19, MongoDB (Mongoose) and Tailwind, with an Expo mobile app in
`mobile/`. Everything below is pushed; one commit is pushed but not yet
deployed.

---

## 1. Repositories and branches

There are two GitHub repositories. This folder has both as remotes.

| Remote | Repository | Role |
|---|---|---|
| `origin` | https://github.com/SnekanSnekan/windzard-HRMS | **Current repo.** All work goes here. |
| `yogesh` | https://github.com/Yogeshthangm/Windzard-hrms | **Old repo.** The project started here (its "Initial commit", 12 Oct 2026). |

| Branch | Where | Latest commit | State |
|---|---|---|---|
| `main` | `origin` | `b4d9730` (24 Dec) | **Current work. Use this.** |
| `backend` | `yogesh` | `b4d9730` (24 Dec) | Same commit as `origin/main` (pushed there too). |
| `main` | `yogesh` | `12cbf19` (12 Oct) | Initial commit only, 76 commits behind. Stale. |
| `dev` | `yogesh` + local | `8064738` (17 Oct) | Early UI work, 65 commits behind. Stale. |
| `feat/windzard-frontend-modernization` | local only | `12cbf19` | Initial commit only. Stale. |

Nothing on the stale branches is missing from `main`: each of them is an
ancestor of it. They can be deleted or left alone; nobody should build on them.

## 2. Deployment

| | |
|---|---|
| Live URL | https://windzard-hrms-uat.vercel.app |
| Vercel project | `s-6d14/windzard-hrms` |
| Live commit | `e6d5529`, deployed 24 Dec, 16:46 IST |
| Not yet live | **`b4d9730`** (see section 4) |

- **Deploys are manual.** The project has no Git integration, so a push does
  not deploy. From the repo root: `vercel deploy --prod --yes`.
- The Vercel CLI must be logged in to the account that owns `s-6d14`. A
  **different project with the same name** exists under the old
  `devteam-8749` team; it is not this one, and its deploy dates do not
  describe this site.
- The mobile app is not on Vercel. Its changes reach phones only through a
  new Expo build.

---

## 3. What has been built (by period)

### Oct 2026 — rebuild of the web app
Dashboard, forms with steppers, tables and date pickers, the jobs/recruitment
module, Supabase file storage, notifications, profile and settings pages,
mobile-responsive layout. `OLD-NEW-HRMS-IMPROVEMENTS-REPORT.md` lists what
changed against the old app, including the security fixes (the old app let
anonymous callers read and delete records).

### 8–14 Dec — features and access control
- Switch user, repeated breaks, sidebar and filter layout.
- Applicant statuses per job posting; uploaded letterheads for letter templates; Word letterheads converted to PDF.
- **Role-based access control (RBAC):** roles, a permissions matrix per module and action, audit log, Access tab on each user.

### 23 Dec — mobile app
- Expo mobile app (`mobile/`) using bearer-token access to the same API.
- Admin screens, master data, jobs, internships and dashboard on mobile.

### 24 Dec — fixes and features (this session)

**Committed and live (up to `e6d5529`)**
- Loading logo once per browser tab; later replaced by a **skeleton** of the app on reloads.
- Night shifts carried past midnight; age from date of birth; holiday date ranges; dashboard time frames.
- Users list no longer shows "undefined" for a missing last name.
- Edit forms (web and mobile) load fresh data, so a saved change shows when the form is reopened.
- Date range picker shows one month.
- Contrast: darker table scrollbar, page background, tints and grey text.
- **Leave Requests and Payslip Requests:** change the status from the table; approve or reject ticked rows together.
- **All Notices and All Events:** Department and Company filters.
- **Add User:** pick roles while creating the user; the Access tab previews the permissions before saving.

**Pushed, not yet deployed (`b4d9730`)**
- **Users page:** Export as CSV (all matching users, all pages); filters drawer with Department, Designation, Status, Role, Work Location, Job Type, Working Shift, Working For and Joined Date range, all filtered by the API.
- **"Add" inside dropdowns:** create the item without leaving the form, and it gets selected:
  - User form: Work Location, Department, Designation.
  - Task form: Experienced In, Status, Client; Sourced From and Working Status take a typed value.
  - Sales Task form: Clients, Status.
- **Status changed from the table:** All Tasks (writes a status-history entry), Sales Tasks, Job Postings (Open / Closed).
- **Filters:** Job Postings inline (Status, Department, Type); All Tasks, Sales Tasks, All Payslips and Attendance in a right-side drawer.
- **Attendance:** the punch card is removed from this page (punching stays on the Dashboard).
- **Task form (web and mobile):** every "Nil" choice removed from the dropdowns; a stored "Nil" email opens empty.
- **All tables:** Export as CSV moved to the right end; darker search and input borders; date boxes open the calendar on click.
- Theme button switches light/dark in one click.

### Database: hybrid MongoDB + PostgreSQL (built, switched off)
Old records stay in MongoDB and new ones go to PostgreSQL (Drizzle ORM),
split by a cutover date; a date filter reads from the right store, or both.
Built for **Attendance only**. The design is in
`MONGO-POSTGRES-HYBRID-DB-PLAN.md`. It stays off — the app runs on MongoDB
alone — until it is configured (section 5).

---

## 4. Not yet checked

`b4d9730` passes the typecheck (web and mobile) and the unit tests that cover
it, but **none of it has been tried in a browser**. Before or right after
deploying it, click through:

1. Users: open the Filters drawer, combine two filters, then Export as CSV.
2. Add User / Add Task / Add Sales Task: use an "Add" button in a dropdown, save the new item, confirm it is selected and the outer form was **not** submitted.
3. All Tasks, Sales Tasks, Job Postings: change a status from the table.
4. Attendance: the Filters drawer, and that the punch card is gone (Dashboard still punches).

## 5. Next work

| # | Item | Notes |
|---|---|---|
| 1 | **Deploy `b4d9730`** | `vercel deploy --prod --yes`, then the checks in section 4. |
| 2 | **Internship letter: Joined Date** | The box is read-only on purpose: the letter prints the date from the employee's profile. Someone asked for its calendar to open. Decide: edit it and save to the profile, edit it for that letter only, or keep it locked with a link to the profile. |
| 3 | **Switch on the hybrid database** | Set `DATABASE_URL`, `DIRECT_DATABASE_URL`, `DB_CUTOVER_AT` on Vercel; run `pnpm db:migrate` then `pnpm db:check`. Removing `DB_CUTOVER_AT` turns it back off. |
| 4 | **Mobile build** | Web fixes that have mobile twins (edit forms, task form "Nil") need a new Expo build. |
| 5 | **Role filter on Users** | Matches only accounts with roles stored on them; accounts never moved to the RBAC roles are not found by it. |
| 6 | **Vercel CLI** | 63.1.2 is installed; 69.x is current. Upgrade when convenient. |
| 7 | **Tidy branches** | Optionally delete the stale branches in section 1. |

## 6. Working in this repo

- **Read `AGENTS.md` first.** This Next.js version has breaking changes (e.g. `proxy.ts` instead of middleware); its docs are in `node_modules/next/dist/docs/`.
- Package manager: **pnpm**.
- More than one person or agent may edit this folder at the same time. Run `git status` before committing, and do not commit someone else's half-finished files without checking with them.

**Checks before committing**

```
npx tsc --noEmit -p .                     # web typecheck
cd mobile && npx tsc --noEmit             # mobile typecheck
node --import ./tests/api/lib/route-hook.mjs --test tests/rbac/enforcement.test.ts
node --import ./tests/auth/lib/alias-hook.mjs --test tests/forms/validation.test.mjs
```

Each test file states its own run command in its header; see `tests/README.md`.

**Other documents in the repo root**

| File | What it covers |
|---|---|
| `OLD-NEW-HRMS-IMPROVEMENTS-REPORT.md` | Differences from the old app, including security fixes |
| `MONGO-POSTGRES-HYBRID-DB-PLAN.md` | The hybrid database design and its status |
| `MOBILE-APP-PLAN.md` | The mobile app |
| `NEXTAUTH-MIGRATION-PLAN.md`, `PROJECT-WIDE-FIREBASE-TO-SUPABASE-MIGRATION-PLAN.md` | Auth and storage migrations |
| `FINAL-HRMS-TEST-REPORT.md`, `API-*.md` | Test and API comparison reports |
