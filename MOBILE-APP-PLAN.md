# Windzard HRMS Mobile App Plan

An Android + iOS app for Windzard HRMS, built with **React Native + Expo**.

- **Layout, components and navigation** come from the Windzard Enterprise Operations Management mobile app
  (`test-dummy-windzard-enterprise-operations-management/apps/mobile`): floating dock, hero card, bottom sheets,
  cards, pills, More drawer.
- **Colours, fonts and text** come from this repo's web app ([src/app/globals.css](src/app/globals.css)), so the
  app looks like HRMS web, not like the Enterprise app.
- **Code lives in this repo**, in a `mobile/` folder (Option B), and talks to this repo's API.

Status (2026-12-23): plan only, nothing built yet.

---

## 1. Decisions

| # | Decision | Choice |
|---|---|---|
| D1 | Framework | Expo SDK 58, React Native 0.88, React 19.3, expo-router: the same versions as the Enterprise app, and the same React as HRMS web |
| D2 | Where | `mobile/` in this repo, a **standalone** pnpm project (own `package.json` and lockfile, not a workspace member, §6) |
| D3 | Look | Enterprise app layout and components (§3) + HRMS web theme (§2) |
| D4 | Backend | This repo's existing `/api/**` routes, plus a bearer-token login for mobile (§7) |
| D5 | App identity | Name "Windzard HRMS", bundle / package id `in.windzard.hrms` (the Enterprise app is `in.windzard.operator`) |

---

## 2. Theme: HRMS web values

### 2.1 How it is wired

The Enterprise components paint with **role names** (`ink`, `ink-muted`, `line`, `surface`, `canvas`, `primary`,
`on-primary`, `muted`, `accent`, `accent-ink`, `hero`, …), not with hex values. The HRMS app keeps **the same role
names** and fills them with **HRMS web values**. The copied components then show the HRMS look without being rewritten.

- `mobile/src/theme/tokens.ts`: the role table below, light + dark. It is **generated** from
  [src/app/globals.css](src/app/globals.css) by `scripts/gen-mobile-tokens.mjs`. A test fails if the two drift, so a
  colour change on the web reaches the app.
- About 15 places in the copied code use `brand[…]`, `charcoal[…]` or `status.…` directly instead of a role (for
  example the dock colour). Each is changed to a role while copying (§3.2).

### 2.2 Colour roles

| Role | Used for | Light | Dark | Web source |
|---|---|---|---|---|
| `canvas` | Screen background | `#faf8f9` | `#121214` | `--color-canvas` |
| `surface` | Cards, sheets, inputs | `#ffffff` | `#1b1b1f` | `--color-surface` |
| `muted` | Tinted fills, segmented track, skeleton | `#f4f2f3` | `#26262b` | `--color-well` |
| `line` | Borders, dividers | `#eeecef` | `#2e2e34` | `--color-line` |
| `input` | Input borders | `#e4e1e6` | `#34343b` | `--input` |
| `ink` | Main text | `#1c1c20` | `#f2f1f3` | `--color-ink` |
| `ink-2` | Secondary text that must stay readable | `#4b4a52` | `#c9c7cf` | `--color-ink-2` |
| `ink-muted` | Meta text, labels | `#8d8b93` | `#9b99a2` | `--color-muted` |
| `subtle` | Placeholders, disabled icons | `#bdbbc2` | `#6b6972` | `--color-subtle` |
| `primary` | The one main action, active dock tab | `#e6494c` | `#e6494c` | `--color-brand` / `--primary` |
| `primary-hover` | Pressed primary | `#cf3a3d` | `#f0595c` | `--color-brand-600` |
| `on-primary` | Text on primary | `#ffffff` | `#ffffff` | `--primary-foreground` |
| `accent` | Selected row, soft brand chip | `#fdeeee` | `#2b191b` | `--color-brand-50` |
| `accent-ink` | Red text on light surfaces | `#cf3a3d` | `#f0595c` | `--color-brand-600` |
| `hero` | Hero card (punch card), dock | `#1c1c20` | `#2c2c33` | `--color-inverse` |
| `destructive` | Delete / errors | `#cf3a3d` | `#f26467` | `--destructive` |
| `holiday` / `holiday-bg` | Holidays on calendars | `#cf3a3d` on `#fdeeee` | `#f0595c` on `#2b191b` | brand-600 / brand-50 |
| `chart-1…5` | Charts | `#e6494c` `#404040` `#8d8b93` `#cf3a3d` `#bdbbc2` | `#f26467` `#c9c7cf` `#9b99a2` `#e6494c` `#6b6972` | `--chart-*` |

Dock: `hero` background (`#1c1c20`, and `#000000` in dark, as in the Enterprise dock). Inactive icons are white at
62%; the active tab is a **`#e6494c` pill**.

### 2.3 Status colours

They follow the web exactly. A coloured dot sits before the label, and the label text is the web's:

| Web label | Tone | Light (text / bg) | Dark (text / bg) | Web |
|---|---|---|---|---|
| Approved | success | `#059669` / `#d1fae5` | `#34d399` / `rgba(16,185,129,.15)` | emerald dot |
| In Processing | info | `#0284c7` / `#e0f2fe` | `#38bdf8` / `rgba(14,165,233,.15)` | sky dot, pulsing |
| Not Approved | danger | `#cf3a3d` / `#fdeeee` | `#f26467` / `#2b191b` | brand dot |
| Pending / due soon | warning | `#d97706` / `#fef3c7` | `#fbbf24` / `rgba(245,158,11,.15)` | amber |
| Draft / closed | neutral | `#4b4a52` / `#f4f2f3` | `#c9c7cf` / `#26262b` | well |

Punch steps keep the web's dot colours from
[punch-register.tsx](src/features/attendance/punch-register.tsx): Office In `#52c41a` · Lunch In / Out `#13c2c2` ·
Break In / Out `#722ed1` · Office Out `#f5222d`.

> Unlike the Enterprise rule (a separate crimson for errors), HRMS web uses its brand red for "Not Approved". The app
> follows the web, and always pairs the colour with the label, so the status is never shown by colour alone.

### 2.4 Typography

The web uses **Poppins only** (Inter is used only in printed letters). The app does the same:

- Font: `@expo-google-fonts/poppins`, weights 400 / 500 / 600 / 700, loaded behind the splash screen.
- React Native needs one font family per weight (`Poppins_700Bold`, …). The copied components only set
  `fontWeight` today, so each text style gets a `fontFamily` (§3.2).
- Numbers (hours, ₹ amounts, leave balance) use `fontVariant: ['tabular-nums']`.

| Style | Size / line height | Weight | Matches web |
|---|---|---|---|
| `title` | 28 / 34, tracking −0.5 | 700 | Page `h1` (`text-[28px] font-bold tracking-tight`) |
| `hero` | 32 / 38 | 700 | Punch timer on the hero card |
| `section` | 18 / 26 | 600 | Card titles |
| `body` | 15 / 22 | 400 | Body text |
| `meta` | 13 / 18 | 500 | The web's common `text-[13px] font-medium` |
| `caption` | 12 / 16 | 500 | Timestamps |
| `overline` | 11 / 16, uppercase, tracking +1.5 | 600 | Stepper / KPI labels (`text-[11px] uppercase tracking-widest`) |
| `button` | 15 / 20 | 600 | Buttons |

### 2.5 Radius and spacing

The web's `--radius` is 12px, and its cards are `rounded-3xl`.

| Token | Value | Use |
|---|---|---|
| `sm` | 8 | Small badges |
| `md` | 12 | Buttons, inputs, list items |
| `lg` | 16 | Small cards, dialogs |
| `xl` | 24 | Cards and hero card (web `rounded-3xl`), bottom sheets |
| `pill` | 999 | Status pills, chips, dock |

Spacing: 4-pt scale (`4, 8, 12, 16, 20, 24, 32, 40, 48`). Screen gutter 16, card padding 16.

### 2.6 Text and wording

Every label, status and module name uses the web's wording, so employees see the same words on the phone and on
the web:

- Punch: "Office In", "Lunch In", "Lunch Out", "Break In", "Break Out", "Office Out".
- Leave status: "Approved", "Not Approved", "In Processing".
- Module names as in the web menu: "Leave Requests", "Payslip Requests", "Payslips", "Tasks", "Notices",
  "Holidays", "Employee Letters", "Profile".
- Dates in `en-IN`, IST: `23 Dec 2026`, `23 Dec 2026, 4:30 PM`. ₹ amounts in Indian grouping: `₹ 1,25,000.00`.

### 2.7 Brand assets

- App icon and adaptive icon: from [public/brand/windzard-mark.webp](public/brand/windzard-mark.webp), exported to
  PNG at 1024px.
- Splash and login: [public/brand/windzard-logo.webp](public/brand/windzard-logo.webp) on `#faf8f9` (dark `#121214`).
- Payslip / letter PDFs keep the web's letterhead ([public/assets/windzardtech.png](public/assets/windzardtech.png)).

---

## 3. What comes from the Enterprise app

### 3.1 Copied, then re-themed

| From the Enterprise repo | Used for |
|---|---|
| `packages/ui-native` (Card, Badge, Button, TextField, ListItem, Sheet, ConfirmDialog, Skeleton, EmptyState, Toast, DateField, Stepper, PhotoGrid) | Every screen |
| `apps/mobile/components/bottom-bar.tsx` | Floating dock, role-based tabs, spring animation |
| `nav-drawer.tsx`, `more-button.tsx` | The More menu |
| `bell-button.tsx`, `notifications.tsx` screen | Notifications |
| `theme-switch.tsx`, `lib/theme.ts` | Light / Dark / System choice |
| `change-password.tsx`, `change-pin.tsx`, `secret-input.tsx` | Account security |
| `approval-details.tsx`, `approvals.tsx` screen | Manager / HR approvals |
| `leave.tsx`, `leave/new.tsx`, `leave/[leaveId].tsx` | Leave Requests |
| `document-upload.tsx`, `photo-capture.tsx` | Leave attachments, selfie punch |
| `boot-screen.tsx`, `keyboard-scroll.tsx`, `record-parts.tsx` | App shell helpers |
| `lib/api.ts` (bearer token in secure store, `mock` / `real` mode), `lib/auth-guard.ts` | API access |
| `@windzard/locale-in` (`formatPaise`, dates) | ₹ and IST formatting |

Not copied: the scanner, floor, procurement, vendor and project screens, and `@windzard/contracts` (HRMS has its
own API shapes).

### 3.2 Changes made while copying

1. `@windzard/tokens` imports → `mobile/src/theme/tokens.ts` (§2.1).
2. Every direct `brand[…]`, `charcoal[…]` or `status.…` use (about 15) → a role from §2.2.
3. Every text style gets a Poppins `fontFamily` (§2.4).
4. The `TONE` table in `ui-native/theme.tsx` → the §2.3 status colours.
5. Enterprise wording ("Workspace", module codes such as `M14`) → HRMS wording (§2.6) and HRMS permission keys.
6. Each copied file keeps a header comment naming the Enterprise file and commit it came from, so later fixes can be
   carried over by hand.

---

## 4. Screens

### 4.1 Dock (maximum 4 tabs, as in the Enterprise app)

| Role | Tabs |
|---|---|
| Employee | Home · Attendance · Requests · Profile |
| Manager / HR / Admin | Dashboard · Approvals · Team · Profile |

Everything else (Payslips, Tasks, Notices, Events, Holidays, Employee Letters, Settings) is in the **More** drawer,
opened from each screen's header. Tabs and drawer items follow `/api/me/permissions`, the same RBAC as the web.

### 4.2 Screen list

| Screen | Content | Enterprise pattern |
|---|---|---|
| Login | Windzard logo, email / password, "Forgot password?" | `login.tsx` |
| Unlock | PIN or fingerprint / Face ID after the first login | `change-pin`, `expo-local-authentication` |
| **Home** | Greeting + designation · **hero card** (`hero` colour): live timer, punch-step dots, progress ring to 9 h, one red CTA ("Office In" / "Office Out") · tiles: leave balance, open tasks, latest payslip · Notices · next holiday | Hero card + tiles (`home.tsx`) |
| Attendance | Month calendar (present / absent / leave / holiday) · day list: In, Out, total hours, breaks | `DateField`, `ListItem` |
| Requests | Segmented tabs: Leave Requests / Payslip Requests · list with status pills · "+ New" | `leave.tsx`, segmented tabs |
| New leave | Type, dates (half-day tiles), reason, attachment, sticky "Submit" | `leave/new.tsx`, sticky CTA |
| Payslips | List by month · detail with earnings / deductions in ₹ · "Download PDF" / "Share" | `Card`, `expo-print`, `expo-sharing` |
| Tasks | My tasks, status change, comments | `ListItem`, `Sheet` |
| Notices / Events / Holidays | Lists; holidays on the calendar | `ListItem`, holiday tokens |
| Employee Letters | View / download letters | `document-upload` viewer |
| Approvals (manager) | Pending / Completed tabs · request detail · Approve (red) / Reject (outline) | `approvals.tsx`, `approval-details.tsx` |
| Team (manager) | Today: who is in, on leave, absent | `ListItem` + pills |
| Profile / Settings | Details, theme, password, PIN, logout | `account.tsx`, `theme-switch` |

---

## 5. Building in mock mode first

As in the Enterprise app, `EXPO_PUBLIC_API_MODE` selects the data source:

- `mock` (default in development): in-app demo data for attendance, leave, payslips, tasks and notices, with
  the same shapes the API returns. All screens can be built and reviewed before the backend work in §7 is done.
- `real`: the HRMS API at `EXPO_PUBLIC_API_URL`, with the bearer token from §7.

The mock data lives in `mobile/src/mock/` and is never bundled into store builds (checked in CI).

---

## 6. Folder layout (Option B)

```
Windzard-hrms/
  src/ …                         ← Next.js web, unchanged
  mobile/                        ← Expo app (new, standalone)
    package.json, pnpm-lock.yaml ← its own; not a workspace member
    app.json, eas.json
    app/                         ← expo-router screens (§4)
    src/components/              ← copied + re-themed (§3)
    src/ui/                      ← copied ui-native primitives
    src/theme/tokens.ts          ← GENERATED from src/app/globals.css (§2.1)
    src/api/                     ← client, mock adapter, types
    src/mock/
  scripts/gen-mobile-tokens.mjs  ← globals.css → mobile/src/theme/tokens.ts
```

Why standalone instead of a pnpm workspace: the web's Vercel install and build stay exactly as they are, and React
Native packages never enter the web's lockfile.

Changes the web repo needs so it ignores `mobile/`:

- [tsconfig.json](tsconfig.json): add `"mobile"` to `exclude`. Its `include` has `**/*.ts`, which would otherwise
  type-check the app with the web's settings.
- [.vercelignore](.vercelignore): add `mobile/`.
- ESLint and the test runners: ignore `mobile/`.

---

## 7. Backend changes in this repo

| # | Change | Why |
|---|---|---|
| B1 | **Mobile login:** `POST /api/mobile/auth/login`, `/refresh`, `/logout`. Short access token (15 min) + rotating refresh token, stored hashed with a device id. | NextAuth issues a **cookie** ([src/auth.config.ts](src/auth.config.ts)); a phone app needs a bearer token. |
| B2 | [src/server/auth/session.ts](src/server/auth/session.ts) also accepts `Authorization: Bearer`, giving the same session shape and RBAC as the cookie. | Every existing route works for mobile unchanged. |
| — | **Status (2026-12-23):** B1/B2 built — `src/app/api/mobile/{auth/login,auth/logout,session}`, `src/server/auth/mobile-token.ts`, bearer accepted in `readSession`. Simplified for now: one 30-day token (no refresh / rotation, no per-device revoke — that is B3). B8 punch time done: self-service lunch / break punches are server-stamped in `PUT /api/attendance`. | |
| B3 | Device list + revoke (admin and self). Login rate limiting. | A lost phone must be cut off. |
| B4 | **Mobile punch rules:** geofence (office lat/lng + radius), optional selfie, one bound device per employee, server time only. | The web's IP rule does not fit phones. |
| B5 | **Push notifications:** `device_tokens` table + Expo Push. Sent on leave approved / not approved, task assigned, new notice, payslip ready, and an Office Out reminder. | |
| B6 | `GET /api/mobile/version` → minimum supported app version; the app shows a force-update screen below it. | Old app versions stay on phones for weeks. |
| B7 | Keep API response shapes stable. The Postgres migration plan ([MONGO-POSTGRES-HYBRID-DB-PLAN.md](MONGO-POSTGRES-HYBRID-DB-PLAN.md)) already keeps them unchanged, so both can proceed in parallel. | |
| B8 | Small gaps found while building: `PUT /api/attendance` must stamp punch times on the server (today it takes them from the body); single-record GETs for notices, leave / payslip requests and tasks (the app reads the list and picks one); a change-password route for the profile screen. | The app works around each today; these make it correct and lighter. |

File uploads reuse the existing signed-URL flow (`/api/files/sign`).

---

## 8. Phases

| # | Phase | Work | Done when |
|---|---|---|---|
| 0 | Setup | `mobile/` Expo app, EAS project, icons / splash, tsconfig / Vercel / ESLint exclusions, `gen-mobile-tokens.mjs` + drift test | App opens on a phone with the HRMS theme; web build unchanged |
| 1 | Shell | Copy + re-theme components (§3), Poppins, dock, More drawer, light / dark | Side-by-side check against HRMS web: colours, fonts and labels match |
| 2 | Employee screens, mock mode | Login, Home, Attendance, Requests, New leave, Payslips, Tasks, Notices / Holidays, Profile | All screens work on mock data |
| 3 | Backend B1–B3, B6 | Mobile login, bearer sessions, devices, version check | Real mode works with an employee login |
| 4 | Real data + B4, B5 | Punch rules, push notifications, PDFs | Internal testing (TestFlight / Play internal track) |
| 5 | Manager screens | Approvals, Team, Dashboard | Managers approve leave from the phone |
| 6 | Store release | Store listings, privacy policy, demo account for Apple review | Live on App Store and Play Store |

Estimate (1–2 developers): phase 0–1 about 1.5 weeks, phase 2 about 3 weeks, phase 3 about 2 weeks (can run in
parallel with phase 2), phase 4 about 2 weeks, phase 5 about 2 weeks, phase 6 1–2 weeks (depends on Apple review).

---

## 9. Risks and open points

| Risk | Mitigation |
|---|---|
| **Contrast of the HRMS red.** White text on `#e6494c` is about 3.9:1, under the 4.5:1 that WCAG AA asks for normal-size text. Grey `#8d8b93` on `#faf8f9` is about 3.2:1. The web has the same values. | Keep the web values for parity. Use `ink-2` (not `ink-muted`) for small text that matters, and 16px+ semibold button labels. Open decision: darken button fills to `#cf3a3d` (4.9:1) on mobile only? |
| Copied components drift from the Enterprise app | Header comment with source file and commit (§3.2); carry fixes over by hand. |
| Web colour changes not reaching the app | Generated tokens + drift test (§2.1). |
| New auth path (bearer tokens) | Rotation, hashed storage, revoke, rate limit; security review before phase 4. |
| Fake GPS for punches | Geofence + device binding + optional selfie. |
| Store review | Demo login for Apple, privacy policy, clear permission texts (location, camera). |
| Store accounts | Apple Developer $99 / year, Google Play $25 once. |

**Decisions to confirm:**
- App name "Windzard HRMS" and id `in.windzard.hrms`?
- Mobile punch rule: geofence, selfie, or both?
- Button red: web `#e6494c` (parity), or `#cf3a3d` on mobile for contrast?
- Public stores, or private distribution to employees only?
