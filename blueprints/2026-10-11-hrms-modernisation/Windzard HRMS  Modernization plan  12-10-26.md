# Windzard HRMS  Modernization plan  12-10-26

| | |
|---|---|
| **Status** | Draft for owner review. Nothing has been implemented, and no project file has been changed. |
| **Date** | 2026-10-12 (first draft 2026-10-11) |
| **Scope** | (1) Move the app to the latest Next.js; (2) rebuild the whole frontend in Tailwind CSS v4; (3) add a data layer that runs on **MongoDB today** and **PostgreSQL later**; (4) migrate every record from MongoDB to PostgreSQL so the app behaves exactly as it did before |
| **Evidence** | Four read-only audits of this codebase, plus version research checked against official sources on 2026-10-11. All are in [`research/`](research/). Every claim below about the current code cites `file:line` in those reports. |
| **Next step after approval** | Turn each phase into its own implementation plan, run per phase under the logging loop (§16) |

---

## 0. How to read this

- **§1** is the one-page summary. **§4** lists the decisions only you can make; each has a recommended default, so work can start if you accept the defaults.
- §5 to §10 are the design: data layer, API, security, frontend and data migration.
- **§11 (Parity ledger)** lists every known quirk in today's app. For each one it says whether the new app keeps the quirk or fixes it. Nothing on that list changes silently.
- **§13** is the phased roadmap with exit criteria. §14 covers risks, and §15 lists the facts to collect from production before Phase 1.

---

## 1. Summary

**Target:** latest stable everywhere. The full pinned list is in **§4b**, and a ready-to-use `package.json` is in **Appendix D**.
- **Framework:** Next.js **16.4**, React **19.3** with the React Compiler, Node **24 LTS**, TypeScript **6.0.3**.
- **UI:** Tailwind **4.3.3** and Base UI **1.9**.
- **TanStack:** **Query 5.104**, **Table 9.2**, **Form 1.33** and **Virtual 3.14**.
- **State and validation:** **nuqs 2.10** (URL state), **Zustand 5.0** (UI state), **zod 4.6**, **date-fns 4.4**.
- **Data:** Prisma **7.10** with PostgreSQL **18**, Mongoose **9.11** for MongoDB.

**Today (the app being replaced):** Next.js **14.0.2**, as installed by this project's own `package.json` (App Router, all pages are client components), antd 5, Redux plus TanStack Query, Mongoose **7.5.1** on MongoDB, Firebase Storage for uploads, and client-side PDFs (html2canvas + jsPDF). It runs under pm2 on port 3003. Size: about 194 source files and about 44.6k lines, including about 7.7k lines of hand-written CSS.
- **Frontend:** 26 page routes; 65 component files (44 live, 19 dead); 38 forms with 458 fields (379 live).
- **Data:** **24 Mongoose models (21 live)**, **53 API route files with 102 handlers**, and **114 database call sites**. There are **no aggregation pipelines and no transactions**.

**The one hard fact that shapes the plan** (see §3): **no version of Prisma supports both MongoDB and PostgreSQL as stable and maintained today.**
- **Prisma 7** (current stable, 7.10.0) has **no MongoDB support**, and Prisma has said it never will.
- **Prisma 6.19.3**, the last version with MongoDB, gets security patches only until **19 Nov 2026**, about five weeks from now.
- **Prisma 8** is a release candidate, with MongoDB in **early access** only. It also requires MongoDB 8.0 or later.

**Recommended approach: one repository interface with two interchangeable database adapters.**
- The app (pages, API routes, business logic) talks only to a **repository layer**.
- Behind it sit two adapters you switch with one environment variable (`DATA_BACKEND=mongo|postgres`):
  - **MongoDB adapter:** Mongoose, which is what defines the app's behaviour today. Parity on MongoDB is therefore close to free.
  - **PostgreSQL adapter:** **Prisma 7** (stable, supported until at least about 18 months after Prisma 8 ships).
- **Model definitions:** one canonical model registry (§6.1) generates the Prisma PostgreSQL schema, the input validators, the TypeScript types and the Mongoose schemas. It can also generate a Prisma MongoDB schema, so a Prisma-on-MongoDB adapter can replace Mongoose later (when Prisma 8's MongoDB support is generally available) without touching the API or the UI.

**Ship in two separate releases. Never change the framework and the database in the same release.**
1. **Release 1:** the new Next.js 16 + Tailwind v4 app, still on **MongoDB**. This is a framework and UI change only.
2. **Release 2:** a **PostgreSQL** cutover after at least two full rehearsals on a production snapshot. This is a database change only, with a tested rollback.

**Proof that it "works as before"** is mechanical, not manual:
- **Golden API recordings** of today's app: every endpoint's JSON is captured before any change.
- **One contract test suite** that runs against both adapters.
- **Row-by-row comparison** of every record as each adapter returns it.
- **Role-based end-to-end journeys** (admin and employee).
- **PDF pixel comparison** for payslips and letters.

**Must happen first, whatever else you decide:** today's API has **no server-side authentication at all**.
- Anyone who can reach the server can read bank, Aadhaar and PAN data and reset any user's password.
- Next.js 14 is out of support, with a Critical security release due **14 Oct 2026** that will not cover it.
- Phase 0 puts an interim guard in front of the live app (§8.1).

---

## 2. Where the app is today

### 2.1 Stack (locked versions from `package-lock.json`)

| Area | Today | Notes |
|---|---|---|
| Framework | next 14.0.2, react 18.2 | App Router. **Every `page.js` is `"use client"`**; only `app/layout.js` is a server component |
| UI | antd 5, Tailwind 3.3.3 (light use), ~7.7k lines of custom CSS (`stylesheets/layout.css` 2,752, `style.css` 2,641, `ViewPayslip/style.css` 2,368, `ViewInternshipLetter/style.css` 593) | |
| State | Redux Toolkit (only `users.currentUser`), TanStack Query 5 | Redux can be removed |
| Data | mongoose 7.5.1 (driver 5.8.1) | `connectDB()` runs un-awaited at module top in every route file, with no cached promise |
| Auth | JWT `{_id}` in cookie `token` (httpOnly only), bcryptjs cost 10, expiry 1 day | Middleware only checks that the cookie exists on `/`, `/login`, `/register` |
| Files | Browser uploads directly to Firebase Storage (`products/${file.name}`); a few legacy forms upload to Cloudinary with an unsigned preset | Only URLs are stored in the database. **No local disk writes** |
| PDF | html2canvas + jsPDF, entirely client-side | Payslip, offer, relieving and internship letters |
| Dates | moment, server-local time zone for "today" and "this month" | Time zone is part of the behaviour (§11) |
| Deploy | pm2 `npm start`, port 3003, single instance | No Docker or CI in the repo. **Not a git repository** |
| Unused deps | sharp, aws4, cloudinary (npm), next-connect, multer (dead code only) | Drop them |

### 2.1b Frontend facts (from `research/03-frontend.md`)

| Area | Today |
|---|---|
| Pages | **26 routes**, all `"use client"`. Admin menu has 21 entries, employee menu has 4 (Home, Tasks, Leave Request, Payslip Request). Not in any menu: `/firebaseuploads` (an orphan events clone), `/tasks/admin` (**crashes on render**), `/tasks/Search` (really a child component of `/tasks`), `/register` (reachable by URL only) |
| Components | **65 files: 44 live, 19 dead** (`Old_*`, `OLD_*`, vendor invoice demos, stubs) |
| App shell | `LayoutProvider.jsx` (client) renders `<html>/<body>`, the Remix Icon 3.2.0 CDN link and the antd sidebar. There is no header. **The role is only `userType === "employer"`, which picks the menu.** No page has a role guard |
| antd (live uses) | Option 543, Col 382, Form.Item 381, Input 223, Button 156, Select 106, Modal 39, Table 25, Popconfirm 23, AutoComplete 15, Upload.Dragger 9, Form.List 4. **No antd DatePicker is rendered: every date is a native `<input type="date/datetime-local/month">`.** 366 static `message.*` toasts |
| Forms | **38 forms (31 live), 458 fields (379 live)**. Validation is `required` only, often not enforced. **63 live `type="number"`**, at least 17 of them on identifiers (phones, pincode, bank account, ESI, PF, Aadhaar, register number). PAN, IFSC and UPI are unfiltered. `UserForm` and `UserEditForm` disagree on 39 required flags |
| State | Redux holds only `currentUser` and a global `loading` flag. React Query serves just 2 queries. Everything else is axios inside `useEffect`, plus 38 live `window.location.reload()` calls |
| Styling | antd plus `antdOverride.css`: brand red `#e6494c`, dark default buttons `#2c2c30`, navy `#213555`. The global "tm_" invoice CSS (`layout.css`, 55 KB) styles letters and payslips **and leaks into the whole app**. `commonClasses.css` redefines Tailwind names (`text-sm` = 12px). Font: Poppins 200 on `*`. Desktop-only, no dark mode |
| Icons | Remix Icon `ri-*` classes (edit, delete, links, letter footers), `@ant-design/icons` in the menu and Form.List, inline Ionicons SVGs on the print and download buttons |
| PDF | An html2canvas **raster screenshot of the on-screen modal** goes into jsPDF A4 portrait. Every document is one page except the 2-page offer letter, and nothing paginates. The output depends on viewport width and global CSS. Print uses `href="javascript:window.print()"`, **which React 19 blocks** |

### 2.2 Data model (21 live models)

Every model uses `timestamps:true` and the default `__v`. None has hooks, virtuals, methods or enums.
- **User is the hub:** about 22 reference paths across 13 models point to it.
- **Live:** User, Task, Attendance, Payslip, PayslipRequest, Client, SaleTask (`SalesTask.js`), SaleStatus, Notice, Event, Experience, Designation, City, State, StatusTracker, Holiday, Department, EmployeeLetter, Status, Internship, LeaveRequest.
- **Dead:** Company, Salaryslip, Admintask. Their collections may still hold data; Phase 0 decides whether to archive them.

Data-shape facts that drive the design (full detail in `research/01-data-layer.md` §5):
- **Money is stored as strings:** User salary parts and percentages; Payslip amounts; Task CTCs, which are also regex-searched.
- **Many dates are strings, in mixed formats.** Attendance punch times hold both ISO-UTC and naive local times. Holiday date, Task follow-up/interview dates and `User.relievedDate` are also strings.
- **Sentinel defaults vary:** `"Nil"`, `"nil"`, `null`, `"true"`, `"EMP"`, `"inprocessing"`, `"Absent"`, `"employer"`. Case is inconsistent too: `"Present"` and `"present"` both occur.
- **Arrays of references:** `Notice` and `Event` hold one-sided reference arrays (`departments[]`, `clients[]`). Order and duplicates are preserved.
- **Schemaless arrays:** `User.education` and `User.exEmployement` are `type: []`.
- **No referential integrity.** All 21 deletes are hard deletes that leave dangling references. `Status.department` stores a department *name*, not an id.
- **User indexes:** sparse unique on `email`, `workEmail` and `mobileNumber`; unique on `userCode` (default `"EMP"`).
- **The app depends on Mongoose's implicit behaviour** (§6.5): unknown keys are silently stripped, values are cast on write, defaults are applied on read, populate follows Mongoose rules, and a not-found returns `null`.

---

## 3. The Prisma + MongoDB reality (verified 2026-10-11)

| Prisma major | Status | MongoDB | PostgreSQL | Support |
|---|---|---|---|---|
| **6.x** (6.19.3) | previous | **Yes (the only stable one)** | Yes | Security patches **end 19 Nov 2026** |
| **7.x** (7.10.0) | **current stable** | **No, and never will** ("MongoDB support will come through Prisma 8, not Prisma 7", Prisma blog, 4 Mar 2026) | Yes (driver adapters, `prisma.config.ts`, ESM, `prisma-client` generator with required `output`) | Bug and security fixes for 18 months after Prisma 8 GA |
| **8.x** (8.0.0-rc.22) | release candidate; GA "expected October 2026" | **Early access only**. Needs **MongoDB 8.0+**, `mongodb` driver 7.x, Node 22.18+ and TS 5.9+. No `$transaction` wrapper, strict `$jsonSchema` validators, and a different query API | Release candidate | — |

- **`npm i prisma@latest` now installs the Prisma 8 RC.** Always pin a major (`prisma@7`).
- **One Prisma schema cannot target two databases.** A datasource has exactly one provider; provider arrays were removed in Prisma 2.22. The official pattern is one schema, one config and one generated client per database.
- **Prisma has no official guide for migrating MongoDB to PostgreSQL.** **pgloader does not read MongoDB.**

Sources are listed in Appendix C and `research/04-research.md`.

**What this means:**
- Writing the MongoDB side on Prisma today means starting a new build on a version that loses security support before it ships (6.x), or on an early-access connector (8.x).
- Prisma on MongoDB is also **strict when reading**. Legacy documents with off-type values raise "Inconsistent column data", whereas Mongoose silently tolerates them. "Retrieve all the data like before" is exactly what Mongoose's leniency gives us for free.

---

## 4. Decisions for you (recommended defaults in **bold**)

| # | Decision | Options | Recommendation and why |
|---|---|---|---|
| **D1** | How to support MongoDB and PostgreSQL | **A. Repository layer: Mongoose adapter for MongoDB plus a Prisma 7 adapter for PostgreSQL.** B. Prisma 6.19.3 for MongoDB and Prisma 7 for PostgreSQL, two Prisma majors in one app. C. Wait for Prisma 8 and use it for both. D. Skip MongoDB in the new app and migrate to PostgreSQL first | **A.** Everything is stable and supported. MongoDB behaviour stays identical because the adapter *is* Mongoose, and PostgreSQL uses the current stable Prisma. The registry still generates a Prisma MongoDB schema, so B or C remain one adapter swap away. **B** leaves MongoDB unpatched from 19 Nov 2026, needs an undocumented side-by-side install of two Prisma majors, requires a replica set, and needs live-data cleanup before Prisma can read legacy documents. **C** has no production date and needs MongoDB 8.0+. **D** is a big-bang change that drops the MongoDB support you asked for |
| **D2** | Where the new app lives | **Same folder, after `git init`: baseline commit on `main`, then work on a `modernise` branch; production keeps running the old build until Release 1.** Alternative: a new sibling folder or repo | **Same folder on a branch.** History and diffs stay together. *This needs your OK, because the folder is not a git repo today.* |
| **D3** | UI component approach (see the playbook conflict, §9.2) | **a. A small house component library in this repo: Tailwind v4 tokens over headless Base UI primitives, TanStack Table v9, react-hook-form + zod 4.** b. shadcn/ui. c. Keep antd 6 and only restyle | **a.** It satisfies your conversion playbook's "pure Tailwind, no shadcn" rule. Headless primitives give accessible dialogs, selects and popovers without a styling dependency. **b** contradicts the playbook. **c** does not deliver the "modern Tailwind" frontend you asked for |
| **D4** | Fix or keep known bugs and quirks | **Per item in §11** | **Fix security holes and broken endpoints; keep anything that changes stored data, calculations or wording unless you approve the fix.** Wording is preserved byte-for-byte under your ICPR rule |
| **D5** | PostgreSQL primary keys | **Keep the 24-hex ObjectId strings as `char(24)` keys.** Alternatives: UUIDv7 plus a `mongo_id` column, or cuid2 | **Keep ObjectId strings.** JWTs (`{_id}`), URLs, client code that compares `_id`, and insertion-ordered sorting all keep working. No foreign-key remapping |
| **D6** | PostgreSQL column types for money and date strings | **TEXT, as today, for the migration.** Typed `numeric`/`timestamptz` as a separate, later project | **TEXT now.** Converting `"Nil"`, `""`, `"NaN"` and naive local times changes behaviour and needs time-zone choices. Do it later, deliberately (Phase 8) |
| **D7** | Foreign keys in PostgreSQL | **No database foreign keys at first.** References are plain columns and "populate" happens in the repository | **No FKs at first.** Existing data has dangling references, and today's deletes never cascade or restrict. FKs come after an orphan clean-up (Phase 8) |
| **D8** | Time zone | **Pin `TZ` to the production host's zone (likely `Asia/Kolkata`; confirm in §15) and compute day/month windows with an explicit zone** | Today "today" means whatever the server clock says. Moving to UTC infrastructure would shift attendance by 5h30 |
| **D9** | Public self-registration | **Keep `/register` but create *employees* only (or switch it off); admins are created by admins** | Today every self-registered account becomes an admin in the UI (`userType` defaults to `"employer"`) |
| **D10** | PostgreSQL hosting | **Managed PostgreSQL 18 (latest, 18.6) with point-in-time recovery** (e.g. RDS, Neon, Supabase), or self-hosted on the same box | Managed hosting gives backups and PITR without operational work |
| **D11** | Where the production app runs | **Same host and pm2: Node 24 LTS, `output: 'standalone'`, port 3003, TZ pinned** | Least change. Containers are possible later (no disk writes) |
| **D12** | Language | **TypeScript 6.0.3**, the newest version the toolchain supports (§4b) | Prisma and the repository layer are typed end to end. Move to TS 7 when `typescript-eslint` and Next support it without flags |
| **D13** | Visual direction | **Same brand, modernised:** today's colours (`#e6494c`, `#2c2c30`, `#213555`) and Poppins as tokens, a clean Tailwind layout, **responsive** (today it is desktop-only), proper headers and route-synced sidebar highlighting. Alternative: a pixel-for-pixel clone of today's antd look | **Same brand, modernised.** You asked for a modern Tailwind frontend. All wording stays byte-for-byte (ICPR); only layout and styling change |
| **D14** | PDF fidelity target | **A fixed A4 print layout with identical wording**, reproducing today's desktop rendering (≥1000px). It is checked by pixel comparison against PDFs produced by the old app at a fixed 1440px viewport. Alternative: replicate today's viewport-dependent screenshot behaviour | **Fixed A4 layout.** Today's output changes with screen width (below 768px the letterhead band disappears), so "identical" cannot be pinned to one target otherwise |
| **D15** | Dead and broken screens | **Drop** `/tasks/admin` (crashes), the `/tasks/Search` route (keep it as a component of `/tasks`), `/firebaseuploads`, the 19 dead components and the unwired CSV/XLSX importer. Alternative: rebuild any of them | **Drop**, unless you name one to keep |

---

## 4b. Target stack: latest stable everywhere (checked on the npm registry 2026-10-11, re-checked 2026-10-12)

> **Next.js 14 appears in this plan only as the thing being replaced.** It is what this project's own `package.json` installs today (`"next": "^14.0.2"`, locked at 14.0.2). Nothing in the new app uses it.

**Version policy**
1. Every dependency uses its **latest stable** release: the npm `latest` dist-tag, never `rc`, `beta`, `canary`, `next` or `alpha`.
2. **Re-check at the start of every phase** with `npm view <pkg> dist-tags.latest` and bump to the new latest. Pin exact versions in `package.json`; the lockfile is committed.
3. A package stays below its newest release **only when the newest release breaks a peer dependency in this stack.** Every such exception is listed below with its reason and the condition that removes it.
4. **Watch the npm tags.** `prisma@latest` currently points at a Prisma **8 release candidate**, so the Prisma CLI is pinned by version, not by tag.

| Layer | Package | Version | Notes |
|---|---|---|---|
| Runtime | Node.js | **24.21.0 LTS (Krypton)** | Node 26.11.1 is the newest release but is *Current*, not LTS. **Switch to Node 26 the day it is promoted to LTS** (Node's schedule promotes even-numbered releases in late October). CI also runs Node 26 from day one |
| Framework | `next` | **16.4.0**, then its patch release after the **14 Oct 2026** security update | `eslint-config-next` 16.4.0 |
| | `react`, `react-dom` | **19.3.0** | |
| | `babel-plugin-react-compiler` | **1.0.0** | **React Compiler on** (`reactCompiler: true`, stable in Next 16), so manual `useMemo`/`useCallback` aren't needed |
| | Next config | `cacheComponents: true`, `partialPrefetching: true`, `output: 'standalone'`, Turbopack (the default) | This is what Next 16.4 recommends and what new apps get by default; it becomes the default in Next 17. Per-user data is always dynamic and is never cached |
| Language | `typescript` | **6.0.3** | **Exception:** TS 7.0.2 is the newest, but `typescript-eslint` 8.71.1 needs `typescript <6.1.0`, and Next type-checks with TS 7 only behind the experimental `useTypeScriptCli` flag. Move to TS 7 when both support it without flags |
| CSS | `tailwindcss`, `@tailwindcss/postcss` | **4.3.3** | CSS-first `@theme` tokens |
| | `clsx`, `tailwind-merge` | **2.1.1**, **3.7.0** | class composition (`cn()`) |
| | `class-variance-authority` | **0.7.1** | component variants |
| UI primitives | `@base-ui/react` | **1.9.0** | headless, accessible; styled only with Tailwind (D3) |
| Tables | **`@tanstack/react-table`** | **9.2.8** | every list screen: sorting, filtering, pagination, row selection |
| | **`@tanstack/react-virtual`** | **3.14.15** | virtualised rows for big lists (tasks, attendance) |
| Data fetching | **`@tanstack/react-query`** + devtools | **5.104.2** | **all** server state. It replaces 178 axios-in-`useEffect` calls, Redux `currentUser` and the 38 `window.location.reload()` refreshes (mutations invalidate queries instead). Server components prefetch and hydrate with `HydrationBoundary` |
| | `@tanstack/eslint-plugin-query` | **5.104.2** | lint rules for Query |
| | native `fetch` | — | small typed client over fetch. **axios is removed** |
| URL state | `nuqs` | **2.10.2** | table filters, search and pagination live in the URL, so they can be shared and survive a reload |
| Client UI state | **`zustand`** | **5.0.15** | Small stores for app-wide UI state only: sidebar collapsed and mobile drawer; the active sidebar and dashboard preset (playbook R10, persisted); open modal or print preview; task bulk-selection that survives paging. **It replaces Redux.** It never holds server data |
| Forms | **`@tanstack/react-form`** | **1.33.5** | One TanStack family. zod 4 works natively through Standard Schema. The FFR field library wraps it. *Fallback:* react-hook-form 7.90.0 + @hookform/resolvers 5.9.1 |
| Validation | `zod` | **4.6.6** | one rule module per field kind (FFR), shared by client and server |
| Env | `@t3-oss/env-nextjs` | **0.13.11** | env vars validated with zod at startup |
| Dates | `date-fns` + `@date-fns/tz` | **4.4.0** + **1.5.0** | explicit time zone for "today" and "this month" (D8); also the peer set Base UI expects. **moment is removed.** Output formats are reproduced exactly (`DD-MM-YYYY`, `hh:mm:ss A`, `MMMM - YYYY`) |
| Toasts | `sonner` | **2.0.8** | replaces 366 antd `message.*` calls; the toast text is unchanged |
| Icons | `remixicon` (self-hosted) + `lucide-react` | **4.9.1** + **1.55.0** | `ri-*` classes kept (today's app loads 3.2.0 from a CDN; class names are checked in Phase 1) |
| PDF | `jspdf` + `html2canvas-pro` | **4.2.1** + **2.5.2** | html2canvas-pro understands Tailwind v4 `oklch()` colours and needs Node 24 or later |
| Uploads | `firebase` | **13.0.0** | Storage only; same bucket and URLs |
| Auth | `jose` | **6.2.12** | JWT sign/verify (Web Crypto). It replaces `jsonwebtoken`. Existing `token` cookies keep working (HS256) |
| | `bcryptjs` | **3.0.3** | verifies the existing bcrypt hashes. *Optional:* `@node-rs/argon2` 2.2.2 to re-hash to argon2id on the next successful login |
| IDs | `bson` | **7.3.3** | new ObjectId-format ids on PostgreSQL; `crypto.randomUUID()` replaces the `uuid` package |
| MongoDB adapter | `mongoose` + `mongodb` | **9.11.1** + **7.7.0** | Today's 7.5.1 is two majors behind. **The golden suite is the gate.** Any Mongoose 7→9 behaviour difference is reproduced in the normaliser or adapter, never fixed by downgrading |
| PostgreSQL adapter | `prisma`, `@prisma/client`, `@prisma/adapter-pg` | **7.10.0** (pinned exactly) | the newest *stable* Prisma. **Move to Prisma 8 once it is GA *and* its PostgreSQL support is GA**, under this policy |
| | `pg` | **8.23.1** | driver used by the adapter |
| Databases | PostgreSQL | **18.6** | latest major (18), supported until Nov 2030 |
| | MongoDB server | production version **unknown** (§15). Latest is **9.0.2**; 8.3 is still supported; **8.2 reached end of life on 31 Jul 2026** | If production runs an end-of-life MongoDB, upgrade it before Release 1 as a separate infrastructure task |
| Lint / format | `eslint` + `typescript-eslint` + `@eslint/js` | **10.12.0** + **8.71.1** + **10.0.1** | flat config (`next lint` is gone in Next 16) |
| | `prettier` + `prettier-plugin-tailwindcss` | **3.9.10** + **0.8.1** | |
| Tests | `vitest` + `vite` + `@vitejs/plugin-react` | **5.0.3** + **8.3.4** + **6.1.2** | unit and contract tests |
| | `@testing-library/react`, `jsdom` | **16.3.3**, **30.1.2** | |
| | `@playwright/test` | **1.64.0** | E2E and PDF visual checks |
| | `testcontainers` + `@testcontainers/mongodb` + `@testcontainers/postgresql` | **12.2.0** | real MongoDB replica set and PostgreSQL 18 in tests |
| | `msw` | **3.0.3** | fixture-backed API mocks while the UI is built ahead of the API |
| Types | `@types/react`, `@types/react-dom` · `@types/node` · `@types/pg` | **19.3.0** · **24.19.2** (matches the Node 24 runtime; move to 26.x along with Node) · **8.23.1** | |
| Scripts | `tsx` | **4.23.15** | ETL and generator scripts. Node 24 can also run `.ts` files directly through built-in type stripping |
| | `dotenv` | **18.0.7** | only for `prisma.config.ts`; Next loads `.env` itself |

**Removed from today's app:** antd, @ant-design/icons, Redux Toolkit, react-redux, axios, moment, num-words (only used in dead files), jsonwebtoken, uuid, mongoose 7, Tailwind 3, autoprefixer, the unused sharp, aws4, cloudinary, multer and next-connect, the stray `json`, `server`, `encoding` and `supports-color` packages, and html2canvas (replaced by html2canvas-pro).

---

## 5. Target architecture

```
Browser: React 19.3 + React Compiler · Tailwind 4.3 house UI (Base UI) · TanStack Query / Table / Form / Virtual
         · nuqs (URL state) · Zustand (UI state) · zod 4 (FFR field rules)
   │  same REST contract as today: /api/*  →  { message, data }
   ▼
Next.js 16.4.x (App Router, Node runtime; proxy.ts = session check on pages)
   │
   ├─ src/app/api/**/route.ts      ← same URLs/methods/messages; async params; auth guard per route
   │        │
   │        ▼
   ├─ src/server/services/*        ← business rules (task search, attendance windows, payslip flow)
   │        │
   │        ▼
   ├─ src/server/repos/*           ← ONE interface per model: list/count/findById/create/update/delete
   │        │                          + declarative populate specs + typed filter language
   │        ├────────────────────────────┐
   │        ▼                            ▼
   │  adapters/mongo (Mongoose)     adapters/postgres (Prisma 7 + @prisma/adapter-pg)
   │        │                            │
   ▼        ▼                            ▼
       MongoDB (today)              PostgreSQL (after Release 2)

src/server/models/*.model.ts  (canonical registry: the single source of truth)
   └─ generates → zod input normalisers · Mongoose schemas · prisma/postgres/schema.prisma
                 · prisma/mongo/schema.prisma (optional, for D1-B/C) · TS doc types
```

**Proposed folder layout (new app):**

```
src/
  app/                      Next 16 App Router
    (auth)/login, register
    (app)/layout.tsx        shell (sidebar preset by role) + session guard
    (app)/page.tsx          dashboard preset: admin | employee
    (app)/<module>/...      one folder per module (users, attendance, tasks, …)
    api/...                 same URL tree as today
  server/
    models/                 canonical model registry
    normalise/              Mongoose-compatible write casting (generated + hand rules)
    repos/                  repository interfaces, populate specs, filter language
    adapters/mongo/         Mongoose implementation (connection singleton on globalThis)
    adapters/postgres/      Prisma 7 implementation + populate emulator
    services/               business logic called by route handlers
    auth/                   session read, requireUser / requireAdmin guards
    http/                   envelope helpers, byte-identical message catalogue, error mapping
  ui/                       house component library (Tailwind v4 + Base UI)
  stores/                   Zustand stores (UI state only: sidebar, presets, modals, bulk selection)
  queries/                  TanStack Query keys, query and mutation hooks per module
  fields/                   FFR: one rule module per field kind (filter + cap + zod + normaliser)
  features/<module>/        page components, query hooks, forms
  lib/                      dates (date-fns + @date-fns/tz), pdf, firebase upload, fetch client
prisma/postgres/            schema.prisma (generated), prisma.config.ts, migrations/
prisma/mongo/               schema.prisma (generated, optional)
scripts/                    gen-schemas, audit-mongo, record-golden, migrate-mongo-to-pg,
                            verify-parity, reverse-sync
tests/                      contract/, golden/, e2e/, guards/
```

---

## 6. Data layer design

### 6.1 Canonical model registry (single source of truth)

Each model is defined once, in TypeScript, with the *exact* field names (including real typos such as `permanenetAddress`, `statusecondFollowUpDate`, `CurrentOrganisation`, `exEmployement`), defaults, references and storage notes:

```ts
// src/server/models/holiday.model.ts
export const Holiday = defineModel({
  name: "Holiday",
  collection: "holidays",           // = Postgres table name (@@map)
  timestamps: true,
  fields: {
    date:   f.string(),             // naive local "YYYY-MM-DDTHH:mm" — TEXT on purpose (H4)
    reason: f.string(),
    user:   f.ref("User"),          // ObjectId on Mongo, char(24) on Postgres
  },
});
```

**Field kinds** in the registry: `string`, `string({trim, default})`, `bool`, `number`, `date`, `ref`, `refArray`, `stringArray`, `mixedArray`.

**Generators** (`scripts/gen-schemas.ts`, run in CI; a stale-output check fails the build):
1. **Input normaliser** (zod) that reproduces Mongoose write-casting (§6.5).
2. **Mongoose schema** for the MongoDB adapter. A one-time snapshot test proves it is identical to today's model files (paths, types, defaults, `trim`, `unique`, `sparse`).
3. **`prisma/postgres/schema.prisma`** (Prisma 7).
4. **`prisma/mongo/schema.prisma`** (Prisma 6 syntax). Optional: it is validated in CI so options D1-B and D1-C stay ready.
5. **TS document types** (`UserDoc` and so on) used by the API and the UI.

### 6.2 Repository contract

The app uses only what today's code uses: no aggregates, no transactions, all sorts are `createdAt:-1` or natural order, and there are two paginated queries. The contract is small:

```ts
interface Repo<D> {
  list(q: { filter?: Filter<D>; sort?: Sort<D>; skip?: number; limit?: number;
            select?: Select<D>; populate?: PopulateSpec[] }): Promise<D[]>;
  count(filter?: Filter<D>): Promise<number>;
  findById(id: string, o?: ReadOpts): Promise<D | null>;
  findOne(filter: Filter<D>, o?: ReadOpts): Promise<D | null>;
  create(input: unknown): Promise<D>;                       // normalised first
  insertMany(inputs: unknown[]): Promise<D[]>;              // returns docs (as Mongoose does)
  updateById(id: string, input: unknown, o: { returnNew: boolean }): Promise<D | null>;
  updateMany(ids: string[], input: unknown): Promise<UpdateResult>;   // Mongo-shaped result
  deleteById(id: string): Promise<D | null>;                // null on miss, never throws
  deleteMany(ids: string[]): Promise<DeleteResult>;
}
// Filter<D>: eq · in · gte/lt (dates) · contains (case-insensitive) — exactly the operators in use
// PopulateSpec: { path, select?: "firstName lastName email", populate?: PopulateSpec[] }
```

**Populate specs are data.** Each of the 30 populate chains (71 calls plus 11 nested ones) is written once as a spec, so both adapters produce the same shape:
- A populated object replaces the id under the same key.
- `select` returns `_id` plus the selected keys.
- A dangling single reference becomes `null`.
- In arrays, dangling ids are dropped, and stored order and duplicates are kept.

### 6.3 MongoDB adapter (Mongoose)

- Port the 21 live models to TypeScript (generated from the registry, snapshot-verified against the originals).
- **Connection:** a single connection cached on `globalThis` (`await connect()` per request), with `autoIndex: false` in production because the indexes already exist. A read-only `index-diff` script compares the expected indexes with `getIndexes()`.
- **Mongoose version:** **9.11.1** (latest, §4b), up from today's 7.5.1. The golden suite (§12) is the gate. Any behaviour difference between Mongoose 7 and 9 is reproduced in the normaliser or adapter; the fix is never a downgrade.
- **Delete** the 3 client-side `import … from "mongoose"` lines (`ClientForm.js:7`, `SalesTaskAddForm.js:9`, `SalesTaskEditForm.js:9`). They would break the build once Mongoose leaves client bundles.

### 6.4 PostgreSQL adapter (Prisma 7)

**Conventions (all models):**

| Concern | Rule |
|---|---|
| Table / column names | Table = Mongo collection name (`@@map("users")`). Columns keep the **exact Mongo field names** (quoted identifiers), so the ETL, debugging and SQL all read the same as the old data |
| Primary key | `id String @id @map("_id") @db.Char(24)`. New ids come from `new ObjectId().toHexString()` (`bson`) |
| References | `String? @db.Char(24)` scalar columns, **no `@relation`**. The repository populates with `WHERE _id = ANY($ids)`, which is what Mongoose does internally. Non-unique indexes go on hot reference columns |
| Reference arrays (Notice/Event) | `String[]` (Postgres `text[]`). Keeps order, duplicates and dangling-id behaviour |
| Primitive arrays | `String[]` (`documentChecklist`, `photo`, `files`) |
| Mixed arrays | `Json?` (jsonb) for `education` and `exEmployement` |
| Money and string-dates | `String?` (TEXT), per D6 |
| Real dates | `DateTime? @db.Timestamptz(3)` (millisecond precision, the same as a BSON Date) |
| Booleans / numbers | `Boolean?`; `lopPerDay Float?` (double precision) |
| Timestamps | `createdAt DateTime? @default(now())`, `updatedAt DateTime? @updatedAt` (Prisma keeps an explicitly supplied `updatedAt`, which the ETL needs) |
| `__v` | `v Int? @default(0) @map("__v")`. Still emitted in responses, as today |
| Unknown legacy keys | `extra Json? @map("_extra")`. Every key in a Mongo document that is not in the schema is kept here and merged back into the output, the same way Mongoose returns unknown stored fields |
| Unique | `userCode` unique. `email`, `workEmail` and `mobileNumber` unique (Postgres UNIQUE allows many NULLs, which is close to "sparse"). Plain index on `altMobileNumber` |
| Enums | **None.** Status values are free text with mixed case |
| Sorting | `createdAt desc` gets tiebreak `_id desc` and `nulls: 'last'` (matching Mongo's null placement). Unsorted reads use `ORDER BY _id ASC` (ObjectId order ≈ insertion order) |

**Prisma 7 wiring:**

```ts
// prisma/postgres/prisma.config.ts
import "dotenv/config";
import { defineConfig, env } from "prisma/config";
export default defineConfig({
  schema: "prisma/postgres/schema.prisma",
  migrations: { path: "prisma/postgres/migrations" },
  datasource: { url: env("POSTGRES_URL") },
});
```

```prisma
// prisma/postgres/schema.prisma  (GENERATED from the registry — excerpt)
generator client {
  provider = "prisma-client"
  output   = "../../src/generated/prisma-pg"
}
datasource db {
  provider = "postgresql"
}

model Holiday {
  id        String    @id @map("_id") @db.Char(24)
  date      String?                         // naive local string, kept as text (H4)
  reason    String?
  user      String?   @db.Char(24)          // ref → users._id (no FK, see D7)
  createdAt DateTime? @default(now()) @db.Timestamptz(3)
  updatedAt DateTime? @updatedAt      @db.Timestamptz(3)
  v         Int?      @default(0) @map("__v")
  extra     Json?     @map("_extra")
  @@index([user])
  @@map("holidays")
}

model Notice {
  id          String    @id @map("_id") @db.Char(24)
  files       String[]  @default([])
  name        String?
  description String?
  reason      String?
  departments String[]  @default([])        // ordered ref array → departments._id
  clients     String[]  @default([])        // ordered ref array → clients._id
  createdAt   DateTime? @default(now()) @db.Timestamptz(3)
  updatedAt   DateTime? @updatedAt      @db.Timestamptz(3)
  v           Int?      @default(0) @map("__v")
  extra       Json?     @map("_extra")
  @@map("notices")
}
```

```ts
// src/server/adapters/postgres/client.ts
import { PrismaClient } from "@/generated/prisma-pg/client";
import { PrismaPg } from "@prisma/adapter-pg";
const g = globalThis as unknown as { prismaPg?: PrismaClient };
export const prisma = g.prismaPg ??= new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.POSTGRES_URL }),
});
```

**The same model as a Prisma MongoDB schema.** This is generated for options D1-B and C (Prisma 6 syntax) and is not used at runtime under D1-A:

```prisma
model Holiday {
  id        String    @id @default(auto()) @map("_id") @db.ObjectId
  date      String?
  reason    String?
  user      String?   @db.ObjectId
  createdAt DateTime? @default(now())
  updatedAt DateTime? @updatedAt
  v         Int?      @map("__v")
  @@map("holidays")
}
```

**Task search on PostgreSQL:** the 18 `$regex` filters become `ILIKE '%…%'` with the input escaped (§11 #16 recommends literal-substring semantics on *both* backends). If you choose to keep raw-regex semantics, PostgreSQL uses `~*` via `$queryRaw`. That is POSIX, not PCRE, so the differences must be listed.

### 6.5 Mongoose behaviours the PostgreSQL adapter must reproduce

These come from `research/01-data-layer.md` §4. Each one becomes a contract test that runs against both adapters.

1. **Unknown keys are stripped silently** on create and update. Example: PayslipForm posts about 40 user fields. The normaliser uses an allow-list per model.
2. **Write casting:**
   - number → string (`String(n)`, so `NaN` becomes `"NaN"`)
   - `'true'`/`'false'` → boolean
   - `''` → `null` for dates and numbers
   - `"YYYY-MM"` and `"YYYY-MM-DD"` → UTC midnight; `"YYYY-MM-DDTHH:mm"` → **server-local** time
   - `{_id,…}` → id
   - scalar → `[scalar]` for array paths
   - array into a string path → error (same 500 as today)
3. **`trim`** is applied on write *and* to the `email` value in login and register lookups.
4. **Defaults:** on create, schema defaults are applied. On read, defaults for missing fields are **backfilled by the ETL** (§10), so PostgreSQL rows equal what Mongoose returned.
5. **Unknown stored fields are returned** (via `_extra`).
6. **Populate semantics** are covered in §6.2.
7. **Not found:** `findByIdAndUpdate` and `findByIdAndDelete` return `null`, and the routes answer 200 as they do today. Prisma's P2025 is caught inside the adapter.
8. **An invalid id gives a 500** with the same message path as today, unless §11 changes it.
9. **Response shape:** `_id`, `__v`, `createdAt`, `updatedAt`. `insertMany` returns documents. `updateMany` and `deleteMany` return Mongo-shaped result objects.
10. **Timestamps:** `updatedAt` is bumped on every update, including `updateMany`. `createdAt` is immutable on update; a client-supplied `createdAt` is honoured on create.
11. **`undefined` keys** are dropped from updates, and `null` sets null.
12. **Absent vs null:** PostgreSQL cannot tell them apart. The JSON comparison treats "absent ≡ null". A Phase 2 task greps the client for code that tells them apart (`=== undefined`, `'x' in obj`, `hasOwnProperty`) and fixes the comparison if any is found.

### 6.6 Model mapping (PostgreSQL)

| Model → table | Notable columns / handling |
|---|---|
| User → `users` | About 70 TEXT columns. `education`/`exEmployement` jsonb; `documentChecklist`/`photo` text[]; `lopPerDay` double; `activeStatus` TEXT (default `"true"`); unique `userCode` (+ email/workEmail/mobileNumber); self-ref `signedBy` |
| Task → `tasks` | About 50 TEXT columns with `"Nil"` defaults; `files` single TEXT; 5 ref columns; index `(assignedTo, createdAt)` |
| Attendance → `attendances` | Punch times TEXT (mixed formats kept); 6 booleans; `status` default `"Absent"`; index `(user, createdAt)` |
| Payslip → `payslips` | Money TEXT. Plus any legacy columns found by the audit (e.g. `basics`, `hra`), so views keep rendering |
| PayslipRequest → `paysliprequests` | `requestedBy`, `approvedBy`, `payslip` refs; `status` default `"inprocessing"` |
| LeaveRequest → `leaverequests` | Dates timestamptz; `approvalStatus` default `"inprocessing"`; index `requestedBy` |
| SaleTask → `saletasks` | `files` text[]; 4 refs |
| Notice / Event → `notices` / `events` | Ref arrays as text[]. Legacy string items (Notice declared these as `[String]` before) are kept verbatim |
| StatusTracker → `statustrackers` | Index `task` |
| EmployeeLetter / Internship | Refs and `timestamptz` dates |
| Status → `statuses` | `department` TEXT = department **name** (no reference) |
| Client, City, State, Department, Designation, Experience, SaleStatus, Holiday | Simple tables |
| Company, Salaryslip, Admintask (dead) | **Archive** as `_archive_<name>` (jsonb document per row) if the audit finds data; no app code |

---

## 7. API layer (Next.js 16 route handlers)

**Contract freeze.** Same URLs, same HTTP methods, same `{ message, data }` envelope, and **byte-identical message strings, typos included**. Examples: `"All  users fetched successfully"` (two spaces), `"Deptartment created successfully"`, `"All Client Fetched Successfully"` on leave requests. They live in one message catalogue (`src/server/http/messages.ts`) and are checked against the golden recordings.

**Per-route mechanics:**
- `const { id } = await ctx.params`. **22 dynamic routes** read `params` synchronously today, and Next 16 removed synchronous access. `payslip-requests/[payslipReqId]` reads `params.params`.
- No module-level side effects: `connectDB()` at import time goes away.
- `export const dynamic = "force-dynamic"` is **not** needed. GET handlers are uncached by default since Next 15. This *fixes* the three endpoints that are frozen at build time today (§11 #6).
- Auth guard first (§8). Then the service, then the repository.
- Keep the **segment-meaning quirks**: in 8 `[id]` routes the GET takes a *user* id while the DELETE takes the *record* id. Keep `DELETE /api/tasks` with a JSON body.
- Errors use the same `{ message }`/`{ data:null, message }` shapes and status codes (500, plus 400/403 where they exist today). §8 changes the raw database error text that today's catch blocks expose.

**Delete or fix:**
- the non-routed `api/tasks/old_Cloudinay_upload_working.js`
- the `next/font` import in a route (`payslip-requests/[payslipReqId]/route.js:2`)
- the default import of a missing export (`todayattendance/[todayattendanceId]/route.js:4`), which would break a Turbopack build

**Calls to endpoints that don't exist** (`POST /api/uploads`, `PUT /api/task-management//update-task-from-csv`) are listed in §11 #27.

`middleware.js` becomes **`proxy.ts`** (Node runtime only in Next 16). It does a real JWT verification for page navigation. API routes verify inside each handler, as Next's docs recommend.

---

## 8. Security (must-fix; each item is a §11 entry)

### 8.1 Interim protection of the live app (Phase 0, no code change)

Until Release 1 ships, restrict the live site at the reverse proxy or firewall to an office/VPN IP allowlist or basic auth. Then:
- Rotate `jwt_secret` and the Mongo credentials.
- Add `.env` to `.gitignore`. Today only `.env*.local` is ignored.
- Treat the `.next/` folder as sensitive. It contains build-time snapshots of user and task data (about 40 MB for task stats). Exclude it from any zip or share.

### 8.2 In the new app

| Gap today | Fix |
|---|---|
| No API route verifies the JWT (`validateJWT` reads `.userId`, but the token carries `_id`, and the call is never awaited) | `requireUser()` on every route except login, logout and register. `requireAdmin()` (`userType === "employer"`) on admin-only operations, mirroring exactly what the UI already hides from employees |
| Employees can approve their own leave or payslip requests, bulk-edit tasks and delete users | Role checks on the server, derived from today's client-side gating (`userType` checks in about 14 places) |
| Self-registration creates admins (`userType` default `"employer"`) | D9 |
| `PUT /api/users/register` lets anyone reset any password or role | Admins can edit anyone; a user can change only their own password. `userType`, `isActive` and `isAdmin` are admin-only |
| `POST /api/users/allusers` stores plaintext passwords and echoes them back | Hash with bcrypt; never return `password` (no UI caller; or remove the endpoint) |
| PII returned to anonymous callers | Fixed by the guard. Also restrict full-profile reads (bank, Aadhaar, PAN) to admins and the user themselves |
| Mass assignment of raw request bodies | The normaliser allow-list (§6.5 #1); privileged fields only through admin paths |
| Raw user regex (ReDoS) | Literal substring search (§11 #16) |
| Cookie has no `secure`, `sameSite` or `maxAge` | `secure` in production, `sameSite=lax`, `maxAge=86400` |
| Raw database error text returned | Map to the route's existing message; log the detail server-side |
| Employee task list can be widened with `searchAssignedTo` (it overrides the `assignedTo` restriction) | Enforce `assignedTo = session user` for employees |
| Unsigned Cloudinary preset hardcoded in 13 files | Remove the legacy Cloudinary paths (all live uploads already use Firebase); rotate or delete the preset |
| Firebase path `products/${file.name}` overwrites same-named files | New uploads go to `uploads/<module>/<uuid>-<name>`. Existing URLs are untouched |
| Firebase web config is hardcoded twice | Move it to `NEXT_PUBLIC_*` env vars; review the Storage security rules (not in the repo) |
| No login rate limit | Simple per-IP and per-account limiter on `/api/users/login`. Login message wording is unchanged (ICPR) |

---

## 9. Frontend rebuild (Next.js 16 + Tailwind v4)

### 9.1 Stack (exact versions in §4b)

| Concern | Choice |
|---|---|
| Framework | **Next.js 16.4** (the patched release after 14 Oct 2026), React **19.3** with the **React Compiler**, Cache Components, Node **24 LTS** (26 once it becomes LTS), TypeScript **6.0.3** |
| CSS | **Tailwind 4.3.3** + `@tailwindcss/postcss`, CSS-first `@theme` tokens; class-based dark mode via `@custom-variant` (optional) |
| Components | House UI kit in `src/ui/`. Headless **Base UI 1.9** (Dialog, Popover, Select, Menu, Tabs, Tooltip), styled only with Tailwind utilities and tokens |
| Tables | **TanStack Table 9.2.8** + **TanStack Virtual 3.14.15**. Today's antd Table behaviour is replicated per screen: S.No, sorters, column filters, client or server pagination, row selection, fixed action column. Filter, sort and page state lives in the URL via **nuqs** |
| Forms | **TanStack Form 1.33.5** + **zod 4.6.6** (Standard Schema), through the FFR field library (§9.4) |
| Data fetching | **TanStack Query 5.104.2** for *every* read and write. Redux and axios are removed. `currentUser` becomes a `useCurrentUser()` query. Mutations invalidate queries instead of `window.location.reload()`. Server components prefetch the first page and hydrate it into the client cache |
| State rules | One home per kind of state, enforced in code review:<br>• **server data** → TanStack Query<br>• **shareable view state** (filters, search, page, sort) → URL via nuqs<br>• **form state** → TanStack Form<br>• **app-wide UI state** → Zustand 5<br>• everything else → local `useState`<br>Today's Redux `loading` flag goes away; each query and mutation carries its own pending state |
| Dates | **date-fns 4.4.0 + @date-fns/tz 1.5.0** with an explicit time zone. moment is removed (16 files); its output strings (`DD-MM-YYYY`, `hh:mm:ss A`, `MMMM - YYYY`, `DD - MMMM - YYYY, h:mm A`) are reproduced exactly, with a test for each format. Keep **native** date, datetime-local and month inputs, because no antd picker is rendered today. Note that `moment(undefined)` shows *today* on screens where a date is missing; this is ledger #44 |
| Icons | **Remix Icon kept verbatim**, as `ri-*` classes (playbook R7), but **self-hosted** instead of loaded from the CDN. `@ant-design/icons` and the inline Ionicons become one icon set, mapped 1:1 |
| Toasts | One house toast layer replacing 366 static `message.*` calls. **Toast texts are copied byte-for-byte.** Errors show `error.response?.data?.message`; about 25 sites pass the raw error object today (ledger #45) |
| Legacy CSS | **None of today's global stylesheets are imported into the new app.** Tailwind v4 uses cascade layers, so *any* unlayered legacy CSS (`layout.css`, `commonClasses.css`, `antdOverride.css`) would override every utility. The tm_ invoice styling is rebuilt scoped to the print templates only |
| PDF | jsPDF 4.2.1 + **html2canvas-pro 2.5.2** (§9.5) |
| Lint / test | ESLint 10 flat config (`next lint` was removed in Next 16) with typescript-eslint and the TanStack Query lint plugin; Vitest 5, Playwright 1.64, Testcontainers 12, MSW 3 |

### 9.2 Your conversion playbook and where it doesn't fit

Your global rule says Next/Tailwind migrations follow `html-react-bs-to-nextjs-tailwind`.

**What the plan adopts from it:**
- the per-unit loop (read the source → build → gates → dogfood → your "demo-green" sign-off before the next unit)
- R1/R1b pure, canonical Tailwind utilities
- **R5 ICPR**
- R10 modular registries: `sidebarRegistry` for the admin and employee menus, and a `dashboardRegistry` with `admin` and `employee` home-dashboard presets built from the existing widgets (task counts, status counts, attendance register, notices, events)

**Two conflicts, which the playbook says to escalate rather than resolve silently:**
1. **It assumes an existing in-house design system.** This repo has none. Plan: build a minimal one in `src/ui/`, with tokens taken from today's CSS palette and fonts. If you would rather reuse the house kit from another project of yours, say which one; that is a different starting point.
2. **It forbids shadcn and authored CSS component files.** The plan complies (D3-a). The one exception is the **print templates** (payslip and letters). They need fixed A4 layout CSS, and today they use about 3k lines of dedicated CSS. They are rebuilt in Tailwind where pixel-equal, with a scoped print stylesheet only where Tailwind cannot express the layout. Each exception is logged.

### 9.3 Module build order (one unit = one module, each demo-green before the next)

1. **Shell:** root layout (today `LayoutProvider.jsx` renders `<html>`), sidebar (admin vs employee), header, `useCurrentUser`, logout, and the "Please Login Again" flow
2. **Auth:** login, register
3. **Dashboard:** admin and employee presets
4. **Master data:** states, cities, departments, designations, experiences, task statuses, sales statuses, clients, holidays. These share one generic CRUD table and form pattern
5. **Users:** list, create and edit. `UserForm` (1,047 lines) and `UserEditForm` (1,222 lines) are the largest forms; `education` and `exEmployement` are repeaters
6. **Attendance:** punch register, admin form, monthly views, today views
7. **Leave requests**
8. **Tasks** (recruitment pipeline, the largest module): admin and employee lists, search page, task forms (`taskForm.js` 1,885 lines, `taskFormEmployee.js` 1,835), bulk assign, status tracker history, stats
9. **Sales tasks:** list, add/edit, status
10. **Notices and events** (with uploads)
11. **Payslips and payslip requests:** forms, view, PDF
12. **Employee letters and internships:** offer, relieving and internship letters, PDF
13. **Retire** (D15): `/firebaseuploads`, `/tasks/admin`, the `/tasks/Search` route (it stays as the `/tasks` filter panel) and the 19 dead components

**Patterns shared by most modules.** Each is built once in Phase 1 and reused:
- **List page:** table with S.No, sorters and filters as today, an action column (edit, and delete with a Popconfirm-style confirm using **the same confirmation text**), and an "Add …" button that opens a modal form.
- **Modal form:** create and edit modes. Fixes ledger #37 ("Add after Edit"), #40 (reload on cancel) and #34 (attachments and photos are merged, never wiped).
- **Upload field:** Firebase Storage, multiple files, keeps the existing URLs.
- **Tasks:** server-paginated table with row selection (bulk reassign and delete) and the 14-field filter panel.

### 9.4 Form field rules (FFR v1.0, required)

- **Every input declares a kind.** The kinds are: phone, pincode, pan, gstin, ifsc, aadhaar, account-number, upi, amount, percent, integer, year, date, email, name, code, free text, notes, password, url.
- **One rule module per kind** in `src/fields/`: typing filter, length cap, submit normalisation, zod schema and server normaliser. The client input, the client schema and the server all import it.
- **Never `type="number"` for codes or identifiers.** Use `type="text"` with `inputMode`.
- **Normalise whitespace once, at submit.** PAN, IFSC and GSTIN are upper-cased and emails lower-cased. **Passwords and notes are left untouched.**
- A **guard test** fails on `type="number"`, on a native `<input>` outside `src/ui/`, or on a phone, amount or code box without a filter.
- **FFR applies to new writes.** Existing stored values are never rewritten. Stricter validation on new writes is a deliberate behaviour change, recorded in §11 #30.
- The field-by-field inventory with kinds is in **Appendix B**.
- **What the audit found:** 379 live fields; 63 live `type="number"`, at least 17 of them on identifiers; PAN, IFSC, UPI, Aadhaar, ESI, PF and code fields are unfiltered; emails have no email rule; no length caps exist except `maxLength={10000}` on 5 remarks boxes; nothing is normalised at submit; there is no shared rule module.
- **The kind table in Appendix B is agreed with you *before* the forms are built.**
- **Create vs edit drift:** `UserForm` and `UserEditForm` disagree on 39 required flags, 11 number/text types and 13 labels. The rebuild uses **one** user form in create and edit modes. Which flags and labels win is ledger #49.

### 9.5 Print and PDF fidelity

- **Template wording is carried byte-for-byte**, including today's literals ("for 3 months", "Chennai Branch", the `₹2{esi}` prefix, `internship_completion{month}.pdf`). Each one appears in §11, and none changes without your approval.
- **Where the template copy lives** (sha256-verified quotes are in `research/03-frontend.md` Appendices F and G):
  - **Payslip:** `PayslipViewForm.js:103-251`. `PayslipRequestViewForm.js` is an identical copy; the rebuild uses **one** template.
  - **Internship joining letter:** `ViewInternshipLetter/page.js:146-173`. **Completion letter:** lines 189-210 of the same file.
  - **Offer letter + Annexure-1:** `EmployeeOfferLetterView.js:170-370`.
  - **Relieving letter:** `EmployeeRelievingLetterView.js:157-236`.
  - **No experience-letter template exists.** Building one would be new scope.
- **Print** uses `onClick={() => window.print()}` on a dedicated A4 print component with `@page { size: A4 }`. The `javascript:` print links no longer work under React 19. Today's internship Print button does nothing (ledger #38).
- **Logo and asset paths:** fix the case-sensitive and relative paths (`assets/images/signature/sign.svg` vs the real file `Sign.svg`; relative `assets/windzardtech.png`; `/uploads/005-file.png` exists only under `/assets/`). Same images, correct URLs.
- **html2canvas 1.4.1 cannot parse the `oklch()` colours** that Tailwind v4 uses by default. This is a known incompatibility; Spike S3 confirms it. Use `html2canvas-pro` or hex-only tokens inside print templates.
- **Acceptance:** the new PDF for the same record matches the old PDF to within a small pixel tolerance (page size, margins, fonts, logo `/uploads/windzardtech.png`).

---

## 10. Data migration: MongoDB → PostgreSQL

### 10.1 Approach

Use a custom TypeScript ETL, run as a freeze-and-cutover. For an internal HRMS of this size (the largest collection is tasks, about 40 MB as JSON), this is the simplest option with the most control. Airbyte and AWS DMS were considered. They add continuous sync (CDC), which this app doesn't need, and they need a replica set. **pgloader does not support MongoDB.**

### 10.2 Pipeline (`scripts/migrate-mongo-to-pg.ts`, idempotent and resumable)

1. **Snapshot:** `mongodump` of production, restored into a staging MongoDB replica set. All development and rehearsals use the snapshot, never production.
2. **Schema:** `prisma migrate deploy` (Prisma 7) creates the PostgreSQL tables from the generated schema.
3. **Extract** each collection in `_id` order with cursor batches (1,000 at a time). Each document is read **twice**: raw (driver) and hydrated (Mongoose).
4. **Transform** with the registry:
   - Typed columns take the **hydrated** value, which is exactly what the app showed (defaults backfilled, casts applied).
   - Unknown keys and any raw value Mongoose could not cast go to `_extra`, so **nothing is lost**.
   - ObjectIds become hex strings, including inside mixed arrays.
   - Dates are copied as instants; `createdAt` and `updatedAt` are copied explicitly.
   - Missing `createdAt` is backfilled from the ObjectId's timestamp *only if* the app needs it (the audit decides).
   - Every transform warning is written to `migration-report/<collection>.jsonl`.
5. **Load:** batched `INSERT … ON CONFLICT ("_id") DO UPDATE` (re-runnable). `COPY` is used only if timing requires it.
6. **Verify (all must pass):**
   - a. **Counts:** per-collection count equals per-table count.
   - b. **Adapter equality, row by row:** for every id, `findById` through the Mongo adapter deep-equals `findById` through the PostgreSQL adapter. The only allowed difference is absent ≡ null (§6.5 #12). This is the strongest proof of "retrieves the data like before".
   - c. **Golden API diff:** run the API recorder against the new app with `DATA_BACKEND=mongo`, then with `postgres`, on the same snapshot. The diff must be empty.
   - d. **Business checksums:** sum of parseable `netEarnings` per month, count by `taskStatus`, attendance rows per user per month, leave requests by status.
   - e. **Orphan counts:** dangling references per path are identical on both sides. This proves nothing was "repaired" silently.
   - f. **Constraints:** unique indexes created; no duplicate-key failures. Any duplicates found by the Phase 0 audit are resolved *before* migration, with your approval.

### 10.3 Cutover runbook (Release 2)

| When | Step |
|---|---|
| T-14 days | Rehearsal 1 on a fresh snapshot. Time every step and fix failures. Log them in the error log |
| T-3 days | Rehearsal 2 on a newer snapshot. **Must be clean.** Rollback is rehearsed too |
| T-0 | Announce the window. Set `MAINTENANCE_READONLY=true`: the API rejects writes with 503 and the UI shows a banner. Run a final `mongodump`, the ETL, and verification steps a–f. Flip `DATA_BACKEND=postgres` and restart pm2. Run the Playwright smoke subset for both roles. Lift read-only mode |
| Rollback, inside the window | Flip back to `DATA_BACKEND=mongo`. MongoDB has been untouched since the freeze, so **no data is lost** |
| Rollback, after go-live (30-day window) | MongoDB stays read-only and untouched. A tested `reverse-sync` script copies PostgreSQL rows with `updatedAt > T0` back to MongoDB, and replays deletes from a `_deletions` log table the PostgreSQL adapter writes during the window. Then flip back |
| T+30 days | Archive the final MongoDB dump. Remove the reverse-sync job. Phase 8 can begin |

---

## 11. Behaviour parity ledger

**Default rule:** behaviour, data and wording stay identical. Rows marked **Fix** change behaviour. They need your sign-off (D4) and are logged when shipped.

| # | Today (evidence) | Default | Note |
|---|---|---|---|
| 1 | No API route verifies auth (`helpers/validateJWT.js`) | **Fix** | §8 |
| 2 | Self-registration creates admins (`User.js:6`) | **Fix** | D9 |
| 3 | `PUT /api/users/register` resets any user's password or role, unauthenticated | **Fix** | §8 |
| 4 | `POST /api/users/allusers` plaintext password + echo | **Fix** | hash or remove; no UI caller |
| 5 | Full PII to anonymous callers | **Fix** | §8 |
| 6 | `/api/users`, `/api/attendance/todayattendance` and `/api/tasks/taskStats` serve **build-time data** forever | **Fix** | live data is the Next 15+ default; the current behaviour is plainly a bug |
| 7 | `GET /api/sales-tasks/[id]` always 500 (`populate('SalesStatus')`), so employees never see their sales tasks | **Fix** | populate `salesStatus`; *never return the password hash* in the full-user populate |
| 8 | `payslips/CalculatePayslipTotal` always 500, no caller | **Drop** | |
| 9 | `tasks/admin` POST always 500 (dead AdminTask) | **Drop** | |
| 10 | Month attendance excludes the last day of the month (`attendance/[attendanceId]/route.js:46-48`) | **Fix?** | needs your approval |
| 11 | Payslip create counts HRA as 0 (`PayslipForm.js:157`) and edit counts it; telephone allowance always 0 | **Keep** (needs HR sign-off to fix) | changes the salary calculation; historic payslips are never recomputed |
| 12 | Payslip earnings components are dropped on save; views read `basics/hra/conveyance/telephone`, which aren't stored | **Keep** (optional fix: store a snapshot of the earnings parts) | schema change, your call |
| 13 | Payslip view shows a literal `₹2` before ESI (`PayslipViewForm.js:187`) | **Keep (ICPR)** unless you approve the fix | |
| 14 | PDF filename literal `internship_completion{month}.pdf` (4 files) | **Keep (ICPR)** unless approved | |
| 15 | `PUT /api/sales-tasks` returns the *pre-update* document | **Keep** | harmless; fix on request |
| 16 | Task search takes raw user input as a regex (ReDoS; `a.b` matches `axb`) | **Fix** → literal, case-insensitive substring on both backends | identical semantics on MongoDB and PostgreSQL |
| 17 | Status names are lower-cased on create, but the stats widget counts Title-Case literals with trailing spaces (`TaskCountForEmps/page.js:117-319`) | **Keep** | flagged: newer statuses never count |
| 18 | "Today" and "this month" use the server's clock and time zone | **Keep the result, make it explicit** | D8 |
| 19 | Firebase uploads overwrite same-named files | **Fix** for new uploads | old URLs unchanged |
| 20 | Attendance punch time and IP come from the browser | **Keep** (option: server timestamp) | your call |
| 21 | API messages with typos and double spaces | **Keep (ICPR)** | byte-identical catalogue |
| 22 | Update or delete of a missing id → 200 | **Keep** | |
| 23 | Invalid id → 500 | **Keep** | |
| 24 | `__v` in every response | **Keep** | |
| 25 | `experienceInName` always `"Unknown"` in `/api/tasks` | **Keep** | unused by the UI |
| 26 | Employee can list other users' tasks via `searchAssignedTo` | **Fix** | §8 |
| 27 | UI calls endpoints that don't exist (`/api/uploads`, `task-management//update-task-from-csv`) | **Keep the 404**; hide the buttons only if you approve | |
| 28 | Cookie lacks secure/sameSite/maxAge | **Fix** | |
| 29 | Login reveals "User not found" vs "Invalid password" | **Keep wording (ICPR)**, add a rate limit | change the wording only on request |
| 30 | Forms accept any characters in phone, amount and code fields | **Fix for new writes (FFR)** | stored data untouched |
| 31 | Unsorted lists (users, experiences, states) use Mongo natural order | **Make explicit:** `_id` ascending on both backends | effectively the same order |
| 32 | `GET /api/attendance` error path returns nothing (500 "No response…") | **Keep** status, return the envelope | |
| 33 | `notices`/`states` GET catch blocks reference an undeclared `mongoose` | **Fix** (same 500, proper envelope) | |

**Frontend items** (from `research/03-frontend.md` §11):

| # | Today (evidence) | Default | Note |
|---|---|---|---|
| 34 | **Data loss on edit:** the user photo is wiped (`UserEditForm.js:228-242`); event, notice, sales-task and employee-task attachments are replaced by the new pick or `[]`; event audiences are cleared | **Fix** | these silently destroy stored data |
| 35 | Sales-task edit never saves: the client sends `id`, the server reads `_id` | **Fix** | |
| 36 | The admin sales-task list throws `ReferenceError: alltasks` (`sales-tasks/page.js:64`), and the employee endpoint always returns 500 (#7), so **the sales module doesn't load for anyone** | **Fix** | |
| 37 | "Add" after "Edit" re-opens in update mode and **overwrites the previous record** (about 14 list pages) | **Fix** | |
| 38 | Print uses `javascript:` links, which React 19 blocks; the internship Print button does nothing | **Fix the mechanism** (onClick print) for all 4 live viewers | making the internship Print work is new behaviour; recommended |
| 39 | Printed-document copy bugs (this row includes #13 and #14): ESI shown as `₹2…`; "Total Amount Paid" and "Total Earnings" labels swapped; GSTIN `33AACCW5651JIZ7` (likely typo); first name printed twice in offer and relieving letters; literal `(Designation)`; hard-coded "Windzard Ecommerce Private Limited" on the relieving letter; `Rs.NaN/-` in the joining letter (the `stipend` populate is dropped by a stray `"`); titles render as `mr.John` | **Keep (ICPR)**, item by item, until you approve each fix | these are legal and HR documents; give each line a yes or no |
| 40 | Cancel reloads the whole page (38 sites) | **Change:** Cancel closes the modal | same end state, no reload |
| 41 | Debug text `Selected option: {id}` is shown under several selects | **Remove, with your approval** (rendered UI text, so it falls under ICPR) | |
| 42 | An employee who types an admin URL gets the full admin UI; only the menu hides it | **Fix:** route-level role guards in `proxy.ts` and the layout, plus the server checks (§8) | |
| 43 | "View All Events" links to `/notices` (`ShowEvent.js`) | **Keep** (flagged) | change on request |
| 44 | A missing date renders as *today* (`moment(undefined)`) or `NaN-NaN-NaN` | **Fix:** show an empty value | |
| 45 | Error toasts show the raw error object; some errors appear as *success* toasts | **Fix:** show the server `message` as an error toast | toast wording stays the same |
| 46 | Leave-request edit stamps the approver as the current user, even when an employee edits their own request | **Keep for admins; for employees, keep the original approver** | needs your OK |
| 47 | Employee task edit reassigns the task to the editing user | **Fix** | treat as data loss |
| 48 | Export CSV produces a header-only file; the CSV/XLSX importer calls a missing endpoint and is not wired to the UI | **Keep the export as is; drop the importer** (D15) | fix the export on request |
| 49 | `UserForm` and `UserEditForm` disagree on 39 required flags, 11 input types and 13 labels | **Decision needed:** default is the create form's flags, with the edit form's labels where they differ | one form, two modes |
| 50 | The native `required` on Relieved Date also blocks Offer letters | **Fix:** required only when the letter type is Relieving | |
| 51 | Letter dates use the viewer's browser locale (`toLocaleDateString(undefined, …)`) | **Keep**; pin a locale only on request | |
| 52 | Relative API URLs (`"api/users/register"` etc.) work only one segment deep | **Fix** (absolute `/api/...`) | no visible change |

---

## 12. Testing and verification

| Layer | What | When it runs |
|---|---|---|
| **Golden recordings** (the parity oracle) | `scripts/record-golden.ts` calls every GET endpoint, plus scripted write scenarios (create → update → delete per resource), against **today's app on the staging snapshot**. It stores the JSON responses and status codes. Volatile fields (`createdAt` on newly created rows, generated ids) are normalised | Phase 0, once; re-recorded only by explicit decision |
| **Adapter contract tests** | One Vitest suite × 2 adapters (Testcontainers: MongoDB replica set + PostgreSQL 18). Covers every repository method, every populate spec, every §6.5 behaviour, and the task-search filters | Every commit from Phase 2 |
| **API golden diff** | New app vs recordings, for `DATA_BACKEND=mongo` and for `postgres` | Every commit from Phase 3 |
| **Migration verification** | §10.2 step 6 a–f | Every rehearsal and the cutover |
| **E2E journeys** | Playwright, admin and employee. Login, punch in/out, apply for and approve leave, create a task and change its status, bulk assign, request and approve a payslip, generate each letter and payslip PDF, CRUD on each master | From Phase 4, per module |
| **PDF / visual** | Pixel comparison of old vs new PDFs for fixed records | Modules 11–12 |
| **Guards** | FFR guard; no `mongoose` import in client bundles; no `type="number"`; no Bootstrap-style class names (playbook R1b lint); ICPR string-hash check on the message catalogue and print templates | Every commit |
| **Release gate** | `shipgate` skill: full certification before Release 1 and Release 2 | Before each release |

---

## 13. Phased roadmap

Sizes are relative (S, M, L, XL), not calendar promises. The critical path runs **0 → 1 → 2 → 3 → 5 → 6 → 7**. Phase 4 runs in parallel with Phases 2–3 once Phase 1 and the golden fixtures exist, with the UI developed against fixture-backed mocks until the new API lands.

### Phase 0: Safety and ground truth (M)
- **0.1** Interim protection of the live app (§8.1); rotate secrets; fix `.gitignore`.
- **0.2** `git init`, then a baseline commit of the current code (no `.env`, no `.next`), then the `modernise` branch (D2).
- **0.3** Collect production facts (§15).
- **0.4** `mongodump`, then restore to a **staging replica set**. This is the dev and rehearsal data source.
- **0.5** **Read-only data audit** (`scripts/audit-mongo.ts`):
  - field-key census and BSON `$type` census per field (strings in Date/ObjectId fields, int vs double)
  - missing-field counts for defaulted paths
  - dangling-reference counts per path
  - duplicate checks (`email`/`workEmail`/`mobileNumber`/`userCode`, including case-insensitive collisions)
  - `getIndexes()`, real collection names, dead-collection sizes, plaintext-password rows

  Output: `research/05-data-audit.md`. **This audit can change the schema. Any surprise is escalated, not patched.**
- **0.6** **Golden recordings** (§12).
- **0.7** Start `blueprints/build-logs/` (progress and error logs).
- **Exit:** live app protected; snapshot restored; audit report reviewed by you; golden set recorded; parity-ledger decisions (D4) signed off.

### Phase 1: Foundation (M)
- **1.1** Re-check every version in §4b (version policy), then scaffold the app in the branch with exactly those versions: Next 16.4 (patched) + React 19.3 + React Compiler + TS 6.0.3 + Tailwind 4.3.3 + Base UI + TanStack Query, Table, Virtual and Form + nuqs + Zustand + zod 4, ESLint 10 flat config, Vitest 5, Playwright 1.64, `output: 'standalone'`. Start from **Appendix D** (`package.json` and `next.config.ts`).
- **1.2 Spikes. Each one is answered before Phase 2 depends on it:**
  - **S1:** Prisma 7 + adapter-pg + generated client under a Turbopack production build.
  - **S2:** Mongoose (current major) under Turbopack; the golden subset passes.
  - **S3:** PDF render with Tailwind v4 colours (html2canvas vs html2canvas-pro).
  - **S4 (only if D1-B):** Prisma 6 and 7 side by side.
- **1.3** Design tokens (`@theme`) extracted from today's CSS. House UI kit primitives: Button, Input (FFR-aware), Select, DatePicker, Dialog, Drawer, Tabs, Table, Upload, Toast, Badge, Card, Layout.
- **1.4** FFR field library + guard test.
- **1.5** Shell: `sidebarRegistry` (admin/employee), `dashboardRegistry` skeleton, `proxy.ts`.
- **Exit:** spikes answered; build, typecheck and lint green; the shell renders for both roles against mocks.

### Phase 2: Data layer (L)
- **2.1** Canonical model registry (21 live models) + generators (§6.1) + the snapshot test against today's Mongoose models.
- **2.2** Repository interfaces, filter language, the 30 populate specs.
- **2.3** MongoDB adapter.
- **2.4** PostgreSQL adapter + generated schema + first migration.
- **2.5** Contract suite on both adapters (Testcontainers).
- **Exit:** contract suite green on **both** adapters; the generated Prisma schemas pass `prisma validate`.

### Phase 3: API port (M–L)
- **3.1** Auth: session, guards, login/logout/register/currentuser, cookie hardening, rate limit.
- **3.2–3.6** Route groups, each a parallel agent: attendance · master data · HR documents and requests · tasks (search, bulk, tracker, stats) · sales tasks. Async params, message catalogue, §11 decisions.
- **Exit:** golden diff empty on `DATA_BACKEND=mongo` (except approved §11 fixes); auth tests green.

### Phase 4: Frontend rebuild (XL, parallel with 2–3)
- Modules in the §9.3 order. Per module: read the source, build it, pass the gates (typecheck, lint, 0 console errors, FFR guard), dogfood with screenshots against the old screen, then **your demo-green**.
- Agent waves of at most 3 modules where they don't share components.
- **Exit:** all modules demo-green; E2E journeys green for both roles; PDF comparisons pass.

### Phase 5: Release 1, new app on MongoDB (M)
- shipgate certification.
- Deploy to the same host (Node 24, pm2, port 3003, TZ pinned). Keep the old build runnable for instant rollback.
- **Exit:** production on the new app; 2 weeks without a P0/P1 issue.

### Phase 6: PostgreSQL readiness (L)
- Provision PostgreSQL (D10).
- Write the ETL, verification, `_deletions` log and reverse-sync.
- Rehearsals 1 and 2 (§10.3).
- **Exit:** rehearsal 2 clean; rollback rehearsed.

### Phase 7: Release 2, PostgreSQL cutover (S)
- Run the runbook (§10.3). 30-day rollback window.

### Phase 8: Post-cutover hardening (optional, M)
- Typed columns (money → `numeric(12,2)`, string dates → `date`/`timestamptz`) with an explicit data-cleanup plan.
- Orphan clean-up, then real foreign keys (`@relation`).
- Remove Mongoose and the MongoDB adapter if MongoDB is permanently retired.
- Adopt Prisma 8 when it is GA, if useful.

### Parallel agent waves (per your Agent Execution Protocol)

| Wave | Agents (one message, in parallel) |
|---|---|
| Phase 0 | audit script · golden recorder · repo hygiene (git init, gitignore) |
| Phase 1 | scaffold + tooling · design tokens + UI kit · FFR library · spikes S1–S3 |
| Phase 2 | registry + generators · MongoDB adapter · PostgreSQL adapter · contract-test harness |
| Phase 3 | auth · attendance · master data · HR documents · tasks · sales (≤ 3 per wave if they touch shared services) |
| Phase 4 | ≤ 3 modules per wave (playbook rule) |
| Phase 6 | ETL · verifier · reverse-sync + `_deletions` |

---

## 14. Risks

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Legacy data doesn't match the schema (strings in Date fields, unknown keys) | High | Medium | Phase 0 audit; `_extra` column; ETL warnings report; escalate, never auto-repair |
| Silent behaviour drift on PostgreSQL | Medium | High | Golden diff + row-by-row adapter equality + contract suite on both adapters |
| Time-zone shift when moving hosts | Medium | High | D8: pinned TZ + explicit-zone window computation + tests at day and month boundaries |
| Next 16 / Turbopack incompatibility (Prisma or Mongoose) | Medium | Medium | Spikes S1–S2; `--webpack` fallback is documented |
| PDF output differs (oklch, fonts) | Medium | Medium | Spike S3; pixel comparison gate |
| Duplicate emails or mobile numbers break unique indexes | Low–Medium | Medium | Audit duplicate checks; resolve before migration with your approval |
| Security exposure of the live app before Release 1 | **High (today)** | **High** | §8.1 interim protection now |
| Prisma 8 / MongoDB direction changes | Low | Low | D1-A keeps Prisma off the MongoDB path; the registry keeps that option generated |
| Scope creep from fixing quirks | Medium | Medium | §11 ledger; every fix needs sign-off; new scope = new task and log entry |

---

## 15. Facts to collect from production before Phase 1

1. MongoDB server version and topology (standalone or replica set; Atlas?). Data size per collection.
2. Host OS time zone (`date`, `echo $TZ`) and Node version used by pm2.
3. Real collection names (`db.getCollectionNames()`) and indexes (`getIndexes()` per collection).
4. Whether the dead collections (`companies`, `salaryslips`, `admintasks`) hold data.
5. Firebase Storage rules, and whether the Cloudinary account and preset are still used.
6. Reverse proxy and TLS setup in front of port 3003 (needed for the interim guard and for the `secure` cookie).
7. Who signs off parity-ledger items: HR for payslip calculations, you for the rest.

---

## 16. Process (applies to every phase)

- **Logging loop**, per your global protocol:
  - read the progress log and the error log
  - re-read this plan's relevant section verbatim
  - grep the code to verify the claimed state
  - do the work (parallel agents)
  - append a session block to `blueprints/build-logs/build-log-<date>.md`
  - append `ERR-N` entries to `blueprints/build-logs/errors/error-log-<date>.md` for any failure, retry or mismatch
  - commit
- **One commit per task**, Conventional Commits, never `--no-verify`. This becomes possible once D2 (`git init`) is approved.
- **Blueprint precedence:** this plan, once approved, is the spec. Where code and plan disagree, stop and escalate.
- **ICPR:** every UI string, message, label, template and letter text is carried byte-for-byte, with hash checks in CI (§12).
- **FFR:** every form field has a declared kind (Appendix B).
- **Per-phase implementation plans** are written with the `writing-plans` method at the start of each phase. They break each work package into test-first tasks.

---

## Appendix A: API surface summary

53 `route.js` files and 102 handlers. Full table: `research/02-api-auth-files.md` §1.

| Group | Routes |
|---|---|
| Users / auth | `users` GET · `users/allusers` GET, POST · `users/[userId]` DELETE · `users/currentuser` GET · `users/login` POST · `users/logout` POST · `users/register` POST, PUT |
| Attendance | `attendance` GET, POST, PUT · `attendance/[attendanceId]` GET (user id), DELETE · `attendance/todayattendance` GET · `attendance/todayattendance/[todayattendanceId]` GET (user id) |
| Master data (CRUD + `[id]` DELETE) | cities · clients · departments · designations · experiences · holidays · states · status · sales-tasks/status · events · notices |
| HR documents | employee-letters · internships · leave-requests (+ `[id]` GET by user) · payslips (+ CalculatePayslipTotal) · payslip-requests (+ `[id]` GET by user) |
| Tasks | `tasks` GET (search + pagination), POST (one task per file), PUT (single / bulk), DELETE (body) · `tasks/[taskId]` GET (user id), DELETE · `tasks/admin` POST (dead) · `tasks/employee-tasks` POST · `tasks/taskStats` GET · `tasks/taskStats/[taskId]` GET · `tasks/tracker` GET, POST, PUT · `tasks/tracker/[taskId]` GET |
| Sales | `sales-tasks` GET, POST, PUT · `sales-tasks/[salesTaskId]` GET (user id; broken), DELETE |

## Appendix B: Form field inventory (FFR)

The full per-field tables are in `research/03-frontend.md` §4 and Appendices A, C, D, E, F and G. Each row gives the form, label (byte-exact), name, component, current validation, declared kind and red flags. The rebuild of each form starts from that table, and the kind of every field is fixed there before any form is built.

| Area | Live forms | Live fields | Kinds present |
|---|---|---|---|
| Auth (login, register) | 2 | 5 | email, password, name |
| Users, attendance, master data | 12 | 169 (UserForm 67, UserEditForm 68) | phone, email, pan, aadhaar, ifsc, account-number, upi, amount, percent, integer, year, date, name, code, free text, notes, select, file |
| Tasks | 4 | 79 | select, date, free text, notes, phone, integer, name, email, code, file |
| Sales, status, events, notices, leave | 7 | 35 | select, free text, date, file, notes |
| Payslips | 2 | 45 | amount, percent, integer, account-number, pan, ifsc, code (ESI/PF), date (month), select |
| Letters, internships | 4 | 46 | select, name, date, notes, email, phone, code, free text |
| Page filters | — | 25 | AutoComplete text, date, select |

**Red flags to clear in the rebuild:**

- **Phones on `type="number"`:** `UserForm.js:345,351`, `ClientForm.js:202`, `taskForm.js:758,783`, `taskFormEmployee.js:729,754`.
- **Pincode on `type="number"`:** `ClientForm.js:217`.
- **Bank account number on `type="number"`:** `UserForm.js:913`, `UserEditForm.js:1053,1087`, `PayslipForm.js:394`.
- **ESI, PF and Aadhaar numbers on `type="number"`:** `PayslipForm.js:409,414,419`. PF numbers are alphanumeric, so they render blank today.
- **Register number on `type="number"`:** `InternshipForm.js:375`, `InternshipEditForm.js:438`.
- **About 45 amount, percent and year boxes** use `type="number"` without a strict-numeral filter, so `1e5` is accepted.
- **Codes with no filter, cap or upper-casing:** PAN, IFSC, Aadhaar, UPI, ESI, PF, `userCode` and `deptCode`.
- **Passwords are `console.log`ged** at `UserForm.js:150` and `UserEditForm.js:210`. Remove this (security).

## Appendix C: Sources (checked 2026-10-11)

- Prisma release status (6.x security support ends 19 Nov 2026; Prisma 8 RC): https://www.prisma.io/docs/orm/release-status
- "MongoDB support will come through Prisma 8, not Prisma 7" (4 Mar 2026): https://www.prisma.io/blog/the-next-evolution-of-prisma-orm
- Prisma 8 supported databases (MongoDB early access): https://www.prisma.io/docs/orm/supported-databases
- Prisma 6 → 8 MongoDB guide: https://www.prisma.io/docs/guides/upgrade-prisma-orm/mongodb
- Mongoose → Prisma (pins 6.19.3 for MongoDB): https://www.prisma.io/docs/guides/v7/switch-to-prisma-orm/from-mongoose
- Prisma 7 upgrade (driver adapters, `prisma.config.ts`, ESM): https://www.prisma.io/docs/guides/upgrade-prisma-orm/v7
- Multiple databases with Prisma: https://www.prisma.io/docs/guides/v7/database/multiple-databases
- Provider arrays removed in 2.22.0: https://github.com/prisma/prisma/issues/3834
- Next.js 16 upgrade guide: https://nextjs.org/docs/app/guides/upgrading/version-16
- Next.js 16.4 release: https://nextjs.org/blog/next-16-4
- Next.js security update (14 Oct 2026): https://nextjs.org/blog/upcoming-nextjs-security-update-october-2026
- Next.js support policy (14.x unsupported): https://nextjs.org/support-policy
- Tailwind CSS v4 upgrade guide: https://tailwindcss.com/docs/upgrade-guide
- Tailwind + Next.js install: https://tailwindcss.com/docs/installation/framework-guides/nextjs
- pgloader sources (no MongoDB): https://pgloader.readthedocs.io/en/latest/
- MongoDB ObjectId (timestamp component): https://www.mongodb.com/docs/manual/reference/method/ObjectId/
- antd v6 migration (React 19 without patch): https://ant.design/docs/react/migration-v6
- shadcn/ui Base UI default (Jul 2026): https://ui.shadcn.com/docs/changelog/2026-07-base-ui-default
- TanStack Table v9: https://tanstack.com/blog/announcing-tanstack-table-v9

## Appendix D: Target `package.json` and `next.config.ts` (latest stable, checked on npm 2026-10-12)

Exact pins, no `^`/`~` ranges. **Re-run the version check (§4b policy) at the start of Phase 1** and bump anything that has moved, especially `next`, which gets a patch release after the 14 Oct 2026 security update.

```json
{
  "name": "windzard-hrms",
  "version": "2.0.0",
  "private": true,
  "type": "module",
  "engines": { "node": ">=24.21.0" },
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "node .next/standalone/server.js",
    "typecheck": "tsc --noEmit",
    "lint": "eslint .",
    "format": "prettier --write .",
    "test": "vitest run",
    "test:e2e": "playwright test",
    "gen:schemas": "tsx scripts/gen-schemas.ts",
    "db:pg:generate": "prisma generate --config prisma/postgres/prisma.config.ts",
    "db:pg:migrate": "prisma migrate deploy --config prisma/postgres/prisma.config.ts",
    "audit:mongo": "tsx scripts/audit-mongo.ts",
    "golden:record": "tsx scripts/record-golden.ts",
    "migrate:mongo-to-pg": "tsx scripts/migrate-mongo-to-pg.ts",
    "verify:parity": "tsx scripts/verify-parity.ts"
  },
  "dependencies": {
    "next": "16.4.0",
    "react": "19.3.0",
    "react-dom": "19.3.0",

    "@base-ui/react": "1.9.0",
    "clsx": "2.1.1",
    "tailwind-merge": "3.7.0",
    "class-variance-authority": "0.7.1",
    "sonner": "2.0.8",
    "remixicon": "4.9.1",
    "lucide-react": "1.55.0",

    "@tanstack/react-query": "5.104.2",
    "@tanstack/react-query-devtools": "5.104.2",
    "@tanstack/react-table": "9.2.8",
    "@tanstack/react-virtual": "3.14.15",
    "@tanstack/react-form": "1.33.5",
    "nuqs": "2.10.2",
    "zustand": "5.0.15",
    "zod": "4.6.6",
    "@t3-oss/env-nextjs": "0.13.11",

    "date-fns": "4.4.0",
    "@date-fns/tz": "1.5.0",
    "jspdf": "4.2.1",
    "html2canvas-pro": "2.5.2",
    "firebase": "13.0.0",

    "jose": "6.2.12",
    "bcryptjs": "3.0.3",
    "server-only": "0.0.1",

    "bson": "7.3.3",
    "mongoose": "9.11.1",
    "mongodb": "7.7.0",
    "@prisma/client": "7.10.0",
    "@prisma/adapter-pg": "7.10.0",
    "pg": "8.23.1"
  },
  "devDependencies": {
    "typescript": "6.0.3",
    "@types/react": "19.3.0",
    "@types/react-dom": "19.3.0",
    "@types/node": "24.19.2",
    "@types/pg": "8.23.1",

    "prisma": "7.10.0",

    "tailwindcss": "4.3.3",
    "@tailwindcss/postcss": "4.3.3",
    "babel-plugin-react-compiler": "1.0.0",

    "eslint": "10.12.0",
    "@eslint/js": "10.0.1",
    "typescript-eslint": "8.71.1",
    "eslint-config-next": "16.4.0",
    "@tanstack/eslint-plugin-query": "5.104.2",
    "prettier": "3.9.10",
    "prettier-plugin-tailwindcss": "0.8.1",

    "vitest": "5.0.3",
    "vite": "8.3.4",
    "@vitejs/plugin-react": "6.1.2",
    "@testing-library/react": "16.3.3",
    "jsdom": "30.1.2",
    "@playwright/test": "1.64.0",
    "testcontainers": "12.2.0",
    "@testcontainers/mongodb": "12.2.0",
    "@testcontainers/postgresql": "12.2.0",
    "msw": "3.0.3",

    "tsx": "4.23.15",
    "dotenv": "18.0.7"
  }
}
```

The blank lines inside the dependency blocks are for reading here only; the real file is plain JSON.

**Why some pins are not the newest release:**
- **`typescript` 6.0.3 (not 7.0.2):** `typescript-eslint` 8.71.1 requires `<6.1.0`.
- **`@types/node` 24.x:** it matches the Node 24 LTS runtime.
- **`prisma` 7.10.0:** the npm `latest` tag is an 8.0 release candidate.

Mongoose 9 bundles its own `mongodb` driver. `mongodb` is listed directly because the ETL reads raw documents with it.

```ts
// next.config.ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",      // pm2 runs .next/standalone/server.js (copy public/ and .next/static at deploy)
  reactCompiler: true,       // stable in Next 16
  cacheComponents: true,     // Next 16.4 default for new apps; per-user data stays dynamic
  typedRoutes: true,         // typed <Link href> and router.push
  // Next 16.4 also recommends partial prefetching. Confirm the exact config key against the
  // 16.4 docs in Phase 1 (Spike S1) before enabling it.
};

export default nextConfig;
```

**Settings that sit outside these files:**
- **Runtime:** `TZ` is pinned to the production zone (D8), and pm2 still serves port 3003 (D11).
- **Env vars:** `DATA_BACKEND=mongo|postgres`, `MONGO_URL`, `POSTGRES_URL`, `JWT_SECRET` and the `NEXT_PUBLIC_FIREBASE_*` vars, all validated at startup by `src/env.ts` (`@t3-oss/env-nextjs` + zod).
