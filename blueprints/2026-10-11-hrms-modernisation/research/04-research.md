# 04 — Stack migration research (Next.js 14 + Mongoose + antd + Tailwind 3 → latest Next, Tailwind v4, Prisma for MongoDB now / PostgreSQL later)

Research date: **2026-10-11**. Method: npm registry (`npm view <pkg> dist-tags/time/peerDependencies/engines`, run 2026-10-11), Context7 (`/websites/nextjs`, `/prisma/web`, `/websites/tailwindcss`), then WebFetch of the official pages to confirm wording and dates. Every claim carries a source. Where something is my inference rather than a documented statement, it is labelled **[inference]**.

---

## 0. Version snapshot (npm registry, queried 2026-10-11)

| Package | `latest` dist-tag | Notes |
|---|---|---|
| `next` | **16.4.0** (published 2026-10-06) | `next-14` tag = 14.2.35; `backport` = 15.5.27; canary 16.5.0-canary.8 |
| `react` / `react-dom` | **19.3.0** (2026-09-09) | 19.2.0 was 2025-10-01 |
| `tailwindcss` / `@tailwindcss/postcss` | **4.3.3** (2026-10-09) | `v3-lts` tag = 3.4.19 |
| `prisma` (CLI) | **8.0.0-rc.22** (2026-10-08) ← `latest` now points at an RC | `prev` = 7.10.0 |
| `@prisma/client` | **7.10.0** (2026-08-25) | `prev` = **6.19.3** (2026-04-01, last 6.x) |
| `@prisma/adapter-pg` | 7.10.0 | |
| `@prisma/orm-postgres` / `@prisma/orm-mongo` | 8.0.0-rc.17 | Prisma 8 runtime packages |
| `@prisma/prisma7` | 7.10.0 | "Compatibility wrapper for running the Prisma 7 CLI" |
| `@prisma/adapter-mongodb` | **does not exist (npm 404)** | no MongoDB driver adapter for Prisma 7 |
| `antd` | **6.6.5** | `latest-5` = 5.29.3; 6.0.0 published 2025-11-21 |
| `@ant-design/v5-patch-for-react-19` | 1.0.3 | only for antd v5 |
| `@ant-design/nextjs-registry` | 1.3.0 | peer `next >=14`, `antd >=5` |
| `shadcn` (CLI) | 4.21.4 | |
| `@base-ui/react` | **1.9.0** (2026-10-09) | old name `@base-ui-components/react` stuck at 1.0.0-rc.0 |
| `radix-ui` (unified) | 1.7.0 | peer React ^16.8–^19 |
| `@tanstack/react-table` | **9.2.8** (9.0.0 published 2026-08-04) | peer `react >=18` |
| `react-hook-form` | **7.90.0** | peer React ^16.8–^19 |
| `@hookform/resolvers` | **5.9.1** | peer `zod ^3.25.0 \|\| ^4.0.0`, `react-hook-form ^7.55.0` |
| `zod` | **4.6.5** (4.0.0 published 2025-07-09) | |
| `typescript` | **7.0.2** (Go-native compiler) | `rc` 7.0.1-rc |
| `mongodb` / `mongoose` | 7.7.0 / 9.11.1 | |

Engines / peers checked:
- `next@16.4.0`: `engines.node >=20.9.0`; peer `react ^18.2.0 || ^19.0.0`.
- `@prisma/client@7.10.0` and `prisma@7.10.0`: `node ^20.19 || ^22.12 || >=24.0`; peer `typescript >=5.4.0`.
- `@prisma/client@6.19.3`: `node >=18.18`; peer `typescript >=5.1.0`.
- `prisma@8.0.0-rc.22`: `node >=22.18.0`. `@prisma/orm-mongo@8.0.0-rc.17`: peer `mongodb ^7.0.0`, `typescript >=5.9`.
- `antd@6.6.5`: peer `react >=18.0.0`; `antd@5.29.3`: peer `react >=16.9.0`.

Node.js release status (https://nodejs.org/en/about/previous-releases, fetched 2026-10-11): v26 Current; **v24 LTS (latest 24.21.0)**; v22 LTS (latest 22.23.3); **v20 EOL**; v25 EOL. → Node 24 LTS satisfies Next 16 (≥20.9), Prisma 7 (≥24.0 branch), Prisma 8 (22.18+ / 24.11+).

---

## A. Next.js

### A1. Latest stable
- **Next.js 16.4.0**, released **October 6, 2026** — https://nextjs.org/blog/next-16-4 ("publishedAt: October 6th 2026"). npm `latest` = 16.4.0.
- Support policy — https://nextjs.org/support-policy : **16.x = Active LTS** (released Oct 21, 2025); **15.x = Maintenance LTS** (two years from Oct 21, 2024 → ~Oct 21, 2026 **[inference from the 2-year rule]**); **14.x and earlier = Unsupported**. → The current Next 14 app is on an unsupported line.
- Pending security release: "Next Wednesday, **October 14, 2026**, we plan to publish an out-of-band Next.js security update… two **Critical** and one **High**" — https://nextjs.org/blog/upcoming-nextjs-security-update-october-2026 (published Oct 8, 2026). Plan to pin to the patched 16.4.x once released.

### A2. React requirement
- "The App Router in **Next.js 16** uses the latest React Canary release, which includes the newly released React 19.2 features" — https://nextjs.org/docs/app/guides/upgrading/version-16 (lastUpdated 2026-10-02).
- "Next.js 16.4 ships with React 19.3" — https://nextjs.org/blog/next-16-4. React 19.3 announcement: https://react.dev/blog/2026/09/09/react-19-3.
- From the 15 upgrade guide: "The minimum versions of `react` and `react-dom` is now 19" (App Router) — https://nextjs.org/docs/app/guides/upgrading/version-15. (`next` peer range still lists `^18.2.0` for Pages Router.)

### A3. Node.js / TypeScript / browsers (16 upgrade guide)
| Requirement | Value |
|---|---|
| Node.js | **20.9+** ("Node.js 18 no longer supported") |
| TypeScript | **5.1.0** minimum |
| Browsers | Chrome 111+, Edge 111+, Firefox 111+, Safari 16.4+ |
Source: https://nextjs.org/docs/app/guides/upgrading/version-16
- TypeScript 7 (Go compiler, released July 2026) works with `next build` only behind `experimental.useTypeScriptCli: true`, because "TypeScript 7 does not currently provide the JavaScript compiler API that Next.js uses for type checking by default"; flag labelled experimental — https://nextjs.org/docs/app/api-reference/config/next-config-js/useTypeScriptCli . **Recommendation-relevant:** pin TypeScript **5.9.x** (also satisfies Prisma 7 ≥5.4 and Prisma 8 ≥5.9) unless you opt into the experimental flag.

### A4. Breaking changes 14 → 16 that affect an App Router app
1. **Async Request APIs** — introduced in 15 with temporary sync compatibility; "Starting with **Next.js 16**, synchronous access is fully removed." Applies to `cookies`, `headers`, `draftMode`, `params` (layout/page/route/default/opengraph-image/twitter-image/icon/apple-icon), `searchParams` (page). Codemod: `npx @next/codemod@canary next-async-request-api .` (the `upgrade` codemod does **not** run it automatically). Type helpers via `npx next typegen` → `PageProps<'/x/[id]'>`, `LayoutProps`, `RouteContext`. Image-generation functions now receive `params`/`id` as Promises; sitemap `id` is a Promise. — https://nextjs.org/docs/app/guides/upgrading/version-16 , https://nextjs.org/docs/app/guides/upgrading/version-15
2. **Caching defaults (changed in 15)** — "`fetch` requests are no longer cached by default" (opt in with `cache: 'force-cache'` or `export const fetchCache = 'default-cache'`); "`GET` functions in Route Handlers are no longer cached by default" (opt in with `export const dynamic = 'force-static'`); Client Router Cache no longer reuses page segments on `<Link>` navigation (configure `experimental.staleTimes`). — https://nextjs.org/docs/app/guides/upgrading/version-15
3. **Caching APIs in 16** — `revalidateTag(tag, profile)` now requires a second `cacheLife` profile argument (single-arg form deprecated → TS error); new `updateTag` (Server-Actions-only, read-your-writes) and `refresh()`; `cacheLife`/`cacheTag` stable (drop `unstable_`). `experimental.ppr`, `experimental.dynamicIO`, `experimental.useCache` removed → top-level `cacheComponents: true` (opt-in; "not a rename-only change"). — version-16 guide. Next 16.4: "Cache Components… will become the default in Next.js 17"; new `create-next-app` apps have it on by default; recommended config `cacheComponents: true, partialPrefetching: true` — https://nextjs.org/blog/next-16-4
4. **`middleware.ts` → `proxy.ts`** — "The `middleware` filename is deprecated, and has been renamed to `proxy`"; named export `middleware` → `proxy`; config flags renamed (e.g. `skipMiddlewareUrlNormalize` → `skipProxyUrlNormalize`). "The `edge` runtime is **NOT** supported in `proxy`. The `proxy` runtime is `nodejs`, and it cannot be configured. If you want to continue using the `edge` runtime, keep using `middleware`." — version-16 guide. Proxy API reference (lastUpdated 2026-09-04): "Proxy defaults to using the Node.js runtime. The `runtime` config option is not available in Proxy files. Setting the `runtime` config option in Proxy will throw an error." Codemod: `npx @next/codemod@canary middleware-to-proxy .`. Docs also warn: always re-verify auth inside each Server Function, don't rely on Proxy alone. — https://nextjs.org/docs/app/api-reference/file-conventions/proxy
   - Practical upside: proxy on Node runtime can use Node libs (e.g. DB/session libs) — Node runtime for middleware went stable in 15.5.0 (version-history table, same page).
5. **Turbopack default** — "Starting with **Next.js 16**, Turbopack is stable and used by default with `next dev` and `next build`." A custom `webpack` config makes `next build` **fail**; options: `next build --turbopack` (ignore webpack config), migrate to `turbopack` options, or `--webpack` to opt out. `experimental.turbopack` → top-level `turbopack`. Sass `~` imports unsupported. FS caching on by default for dev and build. — version-16 guide.
6. **`next lint` removed** — "The `next lint` command has been removed. Use Biome or ESLint directly. `next build` no longer runs linting." The `eslint` key in next.config is removed. Codemod: `npx @next/codemod@canary next-lint-to-eslint-cli .`. `@next/eslint-plugin-next` defaults to Flat Config; `eslint-config-next@16` requires ESLint 9. — version-16 guide.
7. **`next/image` changes (16)** — local images with query strings need `images.localPatterns[].search`; `minimumCacheTTL` default 60 s → **4 h (14400 s)**; `16` removed from default `imageSizes`; `qualities` default → **`[75]`** only (other values coerced; unsupported `q` → 400); local-IP optimization blocked unless `images.dangerouslyAllowLocalIP: true`; `maximumRedirects` default unlimited → **3**; `next/legacy/image` deprecated; **`images.domains` deprecated → use `images.remotePatterns`**. — version-16 guide.
8. **Other 16 changes** — parallel-route slots require explicit `default.js` (build fails otherwise); Next no longer overrides `scroll-behavior: smooth` (add `data-scroll-behavior="smooth"` on `<html>` to restore); `next dev` outputs to `.next/dev` (concurrent dev/build + lockfile); AMP removed; `serverRuntimeConfig`/`publicRuntimeConfig` removed (use env vars / `connection()`); `devIndicators` options removed; `unstable_rootParams` removed; React Compiler support stable (`reactCompiler: true`, not default). — version-16 guide.
9. **Other 15 changes still relevant from 14** — `useFormState` → `useActionState`; `experimental-edge` runtime value errors; `@next/font` removed → `next/font`; `serverComponentsExternalPackages` → `serverExternalPackages`; `NextRequest.geo/ip` removed. — version-15 guide.
10. `@prisma/client`, `prisma`, `mongodb`, `mongoose`, `pg` are in Next's built-in `serverExternalPackages` list (auto-externalised) — https://nextjs.org/docs/app/api-reference/config/next-config-js/serverExternalPackages (lastUpdated 2025-12-05).

### A5. Official upgrade tooling / guides
- `npx @next/codemod@canary upgrade latest` — updates turbopack config, `next lint`→ESLint CLI, middleware→proxy, removes `unstable_` prefixes, removes `experimental_ppr`. — https://nextjs.org/docs/app/guides/upgrading/version-16
- Agent-driven: `npx next@canary upgrade --agent=latest` (new in 16.4) — https://nextjs.org/blog/next-16-4 , https://nextjs.org/docs/app/guides/upgrading/agent-upgrade
- Codemod catalogue: https://nextjs.org/docs/app/guides/upgrading/codemods
- Guides: 14→15 https://nextjs.org/docs/app/guides/upgrading/version-15 ; 15→16 https://nextjs.org/docs/app/guides/upgrading/version-16 ; Cache Components migration https://nextjs.org/docs/app/guides/migrating-to-cache-components
- Risk note (community, not official): reports of Prisma-client resolution / engine-copy failures under Turbopack builds in Next 16 (mostly monorepo setups); workaround reported was `next build --webpack` — https://community.vercel.com/t/cant-deploy-my-turborepo-could-not-resolve-prisma-client/26864 . **Spike Prisma 6 + MongoDB + Next 16 Turbopack build early.**

---

## B. Tailwind CSS

- **Latest: v4.3.3** (npm, published 2026-10-09). v4.0.0 2025-01-21; v4.1.0 2025-04-01; v4.2.0 2026-02-18; v4.3.0 2026-05-08. v4.3 blog (May 8, 2026): scrollbar utilities, `@container-size`, `zoom-*`, `tab-*`, stacked/compound `@variant`, `--default(…)`; v4.2: new palettes (mauve/olive/mist/taupe), first-class `@tailwindcss/webpack` plugin, logical-property utilities; `start-*`/`end-*` deprecated in favour of `inset-s-*`/`inset-e-*`. No browser-floor change announced. — https://tailwindcss.com/blog/tailwindcss-v4-3
- **Next.js install** — `npm install tailwindcss @tailwindcss/postcss postcss`; `postcss.config.mjs`: `const config = { plugins: { "@tailwindcss/postcss": {}, }, }; export default config;`; `app/globals.css`: `@import "tailwindcss";` — https://tailwindcss.com/docs/installation/framework-guides/nextjs
- **CSS-first config** — `@theme { --color-…: … }` defines tokens that generate utilities + CSS variables; `@theme inline` to reference external CSS variables (e.g. `@theme inline { --color-canvas: var(--acme-canvas-color); }`) — https://tailwindcss.com/docs/colors (Context7 `/websites/tailwindcss`)
- **Upgrade tool** — `npx @tailwindcss/upgrade` ("requires Node.js 20 or higher"; run in a new branch, review the diff). Automates deps, config→CSS migration, template changes. — https://tailwindcss.com/docs/upgrade-guide
- **Key v3→v4 breaking changes** (same page): PostCSS plugin moved to `@tailwindcss/postcss`, drop `postcss-import`/`autoprefixer`; `@tailwind base/components/utilities` → `@import "tailwindcss"`; JS config no longer auto-detected (load explicitly with `@config "../../tailwind.config.js"`); renamed scale: `shadow-sm→shadow-xs`, `shadow→shadow-sm`, `blur-sm→blur-xs`, `rounded-sm→rounded-xs`, `rounded→rounded-sm`, `outline-none→outline-hidden`, `ring→ring-3`; default `ring` width 3px → 1px; default border/divide colour `gray-200` → `currentColor`; placeholder = current text colour at 50%; buttons `cursor: default`; important modifier now trailing (`flex!`); prefix now variant-style (`tw:flex`); variants stack left→right; `space-x/y` selector changed to `> :not(:last-child)`; prefer `var(--color-red-500)` over `theme()`; `hover:` only under `@media (hover: hover)`.
- **Browser floor** — "**Tailwind CSS v4.0 is designed for Safari 16.4+, Chrome 111+, and Firefox 128+.** If you need to support older browsers, stick with v3.4" (relies on `@property`, `color-mix()`). — https://tailwindcss.com/docs/upgrade-guide . (Note Firefox floor 128 is stricter than Next 16's Firefox 111.)
- **Dark mode via `@custom-variant`** — default uses `prefers-color-scheme`; class toggle: `@custom-variant dark (&:where(.dark, .dark *));`; data attribute: `@custom-variant dark (&:where([data-theme=dark], [data-theme=dark] *));` — https://tailwindcss.com/docs/dark-mode
- **antd + Tailwind v4 coexistence (if antd retained during transition)** — antd supports `@layer` via `<StyleProvider layer>` (since 5.17.0; child must wrap `ConfigProvider`); recommended v4 order in global.css: `@layer theme, base, antd, components, utilities;` then `@import 'tailwindcss';` — https://ant.design/docs/react/compatible-style

---

## C. Prisma ORM (most important)

### C1. Latest version and MongoDB support status — the decision-critical facts

**Three Prisma majors are live today:**

| Major | Status today | MongoDB | PostgreSQL | Support window |
|---|---|---|---|---|
| **6.x** (last: **6.19.3**, 2026-04-01) | Previous major | **Yes — the only stable Prisma with MongoDB** | Yes | "Prisma ORM 6 receives security patches, but no other updates, for 12 months after the release of Prisma ORM 7," which "ends on **19 November 2026**." |
| **7.x** (latest: **7.10.0**, 2026-08-25) | Latest **stable**; npm `prev` tag for CLI | **No — never will.** | Yes (driver adapters) | "keeps receiving bug fixes and security updates for 18 months" counted from Prisma 8 GA |
| **8.x** (8.0.0-rc.22, 2026-10-08) | **Release candidate**; npm `latest` tag for `prisma` CLI points to it since ~Oct 2, 2026 | **Early access** (`@prisma/orm-mongo`) | **Release candidate** (`@prisma/orm-postgres`) | "General availability is expected in **October 2026**." |

Sources and verbatim quotes:
- Release status page — https://www.prisma.io/docs/orm/release-status : "Prisma ORM 8 is a **release candidate**: you can install it and build with it today." "Until the final release, some details of the API may still change, so code you write now may need small edits later." "General availability is expected in October 2026." "Prisma ORM 6 receives security patches, but no other updates, for 12 months after the release of Prisma ORM 7" — "ends on 19 November 2026". "Prisma ORM 7 keeps receiving bug fixes and security updates for 18 months" (from Prisma 8 GA). Pin to 7: `"prisma": "^7"`, `"@prisma/client": "^7"`, and use `npx prisma@7`. Requirements for 8: "Node.js 22.18 or newer and TypeScript 5.9 or newer." Missing in 8 vs 7: `$extends`, filtering inside JSON columns, atomic `increment`, most nested writes, transaction isolation levels, `P2002`-style error codes (https://www.prisma.io/docs/prisma-orm/release-status).
- Supported databases in Prisma 8 — https://www.prisma.io/docs/orm/supported-databases : PostgreSQL (incl. Prisma Postgres) = **Release candidate**; **MongoDB = Early access**; SQLite = Experimental; MySQL = Coming soon (planned next); MariaDB/SQL Server/CockroachDB = Coming soon.
- **Prisma 7 will not get MongoDB** — blog "The Next Evolution of Prisma ORM" (March 4, 2026, Will Madden & Ankur Datta) — https://www.prisma.io/blog/the-next-evolution-of-prisma-orm (verified by downloading the HTML): "That's why Prisma 7 shipped without MongoDB support. We committed to bring bring MongoDB support to Prisma 7 in the months that followed, but the work was larger and riskier than we could responsibly ship on that timeline… So we've made a clear call: **MongoDB support will come through Prisma 8, not Prisma 7**." Same post (March 2026): Prisma 7 "remains the recommended version of Prisma for production applications."
- Prisma 6→8 MongoDB upgrade guide — https://www.prisma.io/docs/guides/upgrade-prisma-orm/mongodb : "Prisma ORM 7 has no MongoDB connector, so Prisma ORM 8 is the successor path." Guide "was written as of `8.0.0-rc.16`" and warns "MongoDB support in Prisma ORM 8 still changes between release candidates."
- **Stale/contradictory official text to be aware of**: the Prisma 7 upgrade guide still says "If you are using MongoDB, please note that Prisma ORM v7 does not yet support MongoDB. You should continue using Prisma ORM v6 for now. Support for MongoDB is coming soon in v7." (https://www.prisma.io/docs/guides/upgrade-prisma-orm/v7) and the v7 MongoDB page says "MongoDB support for Prisma ORM v7 is coming in the near future… please use **Prisma ORM v6.19** (the latest v6 release)" (https://www.prisma.io/docs/orm/v7/core-concepts/supported-databases/mongodb). The Feb 13, 2026 AMA said "MongoDB is not supported yet… Bringing MongoDB support back is a priority" (https://www.prisma.io/blog/prisma-7-ama-clearing-up-the-why-behind-the-changes). These pre-date the March 4, 2026 decision; the newer statements (blog + 6→8 Mongo guide) supersede them.
- Prisma 8 MongoDB early-access scope — "MongoDB Without Compromise" blog (Apr 13, 2026, Will Madden) — https://www.prisma.io/blog/mongodb-without-compromise : "MongoDB support in Prisma 8 is in early access." Works today: "Prisma contract for MongoDB with embedded types, cross-collection references, and polymorphism"; "Typed ORM client: CRUD, `$lookup`-based includes, `.variant()` queries, filters, and ordering"; "Schema migrations: indexes, JSON Schema validators, and collection options deployed through CI/CD"; "Typed aggregation pipeline builder". Coming: "Data migrations for MongoDB"; "Configurable referential integrity: cascade, restrict, and setNull"; "Extension packs for Atlas Search and geospatial queries". No dates given.
- Prisma 8 RC timing — "Is Prisma 8 ready for long-lived production apps" (Sep 9, 2026, Will Madden) — https://www.prisma.io/blog/is-prisma-8-ready-for-long-lived-production-apps : "Prisma 8 is a release candidate today, and the final 8.0.0 release is four to eight weeks out." "Prisma 8 and earlier versions can run in parallel against the same database."
- Changelog Oct 2, 2026 — https://www.prisma.io/changelog/2026-10-02 : Prisma 8 is now what `prisma@latest` installs; Prisma 7 is `prisma@prev`; "CI jobs that install `prisma@latest` should be changed to `prisma@7`." Prisma 8 Mongo schema changes: `@default`, `@updatedAt`, `@db.*` no longer accepted on MongoDB (use `temporal.createdAt()`/`temporal.updatedAt()`); `Int/Float/Boolean/DateTime` deprecated → `Int32/Double/Bool/Date`; new `Int64`, `Decimal128`, `Binary`, `Json`, `Bson`.

**Exact guidance for MongoDB users today:** pin **`prisma@6.19.3` + `@prisma/client@6.19.3`** — the official v7-era Mongoose guide pins exactly these ("This guide uses Prisma ORM v6.19 to ensure full compatibility with MongoDB"; install commands pin `prisma@6.19.3` and `@prisma/client@6.19.3`) — https://www.prisma.io/docs/guides/v7/switch-to-prisma-orm/from-mongoose . Successor path is Prisma 8 (`@prisma/orm-mongo`), currently early access.

**Implications for this project [inference]:**
- Prisma 6 for MongoDB has only ~5 weeks of security patching left (ends 2026-11-19).
- Prisma 8 Mongo is early-access with API churn between RCs and has hard prerequisites (MongoDB **8.0+** server, `mongodb` driver **7.x**, Node 22.18+/24.11+, TS 5.9+, replica set for transactions) and no `$transaction` wrapper — see C3b.
- There is no Prisma major where MongoDB and PostgreSQL are both stable at the same time today: 6.x has both but is end-of-life soon; 7.x is Postgres-only; 8.x has Postgres RC + Mongo early access.

### C2. Prisma 7 changes (relevant for the eventual PostgreSQL side)
Source: https://www.prisma.io/docs/guides/upgrade-prisma-orm/v7 (also Context7 `/prisma/web`):
- **Minimums:** Node.js **20.19.0** (22.x recommended), TypeScript **5.4.0** (5.9.x recommended).
- **ESM-only:** set `"type": "module"`; tsconfig `module: ESNext`, `moduleResolution: bundler`, `target: ES2023`.
- **New generator** `prisma-client` (Rust-free) replaces `prisma-client-js`; **`output` is required**; client no longer generated into `node_modules`:
  ```prisma
  generator client {
    provider = "prisma-client"
    output   = "./generated/prisma"
  }
  ```
- **Driver adapters required** for every database (e.g. `@prisma/adapter-pg`); old `datasources`/`datasourceUrl` constructor options no longer apply:
  ```ts
  import { PrismaClient } from "./generated/prisma/client";
  import { PrismaPg } from "@prisma/adapter-pg";
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
  export const prisma = new PrismaClient({ adapter });
  ```
- **`prisma.config.ts`** holds schema path, migrations path, seed, datasource URL for the CLI:
  ```ts
  import "dotenv/config";
  import { defineConfig, env } from "prisma/config";
  export default defineConfig({
    schema: "prisma/schema.prisma",
    migrations: { path: "prisma/migrations", seed: "tsx prisma/seed.ts" },
    datasource: { url: env("DATABASE_URL") },
  });
  ```
- `url`, `directUrl`, `shadowDatabaseUrl` in the schema `datasource` block are deprecated → move to `prisma.config.ts`.
- `.env` no longer auto-loaded (use `dotenv`).
- Pool defaults now come from the driver (`pg` has no connection timeout by default vs 5 s in v6); `node-pg` validates TLS certs (may surface `P1010`).
- `prisma.$use()` middleware removed → Client Extensions; Metrics preview removed; seeding no longer auto-runs on `migrate dev/reset`; `--skip-generate`/`--skip-seed` removed.
- Rust-free client + `prisma-client` generator were already GA in **6.16.0** (Sep 10, 2025) as opt-in (`engineType = "client"`) — https://www.prisma.io/blog/rust-free-prisma-orm-is-ready-for-production , https://www.prisma.io/changelog/2025-09-10
- **[inference]** Because no MongoDB driver adapter exists (npm 404 for `@prisma/adapter-mongodb`; v6 quickstart notes MongoDB "doesn't require driver adapters since Prisma ORM connects directly"), Prisma 6 + MongoDB runs on the classic Rust query engine, not the Rust-free client.

### C3. Prisma 6 MongoDB specifics (what you would use now)
Sources: https://www.prisma.io/docs/v6/orm/overview/databases/mongodb , https://www.prisma.io/docs/orm/v7/core-concepts/supported-databases/mongodb , https://www.prisma.io/docs/v6/orm/prisma-client/special-fields-and-types/composite-types , https://www.prisma.io/docs/v6/orm/prisma-client/using-raw-sql/raw-queries , https://www.prisma.io/docs/v6/orm/reference/prisma-cli-reference
- **IDs:** `id String @id @default(auto()) @map("_id") @db.ObjectId`. Fields mapping to ObjectId must be `String` or `Bytes` + `@db.ObjectId`; `@default(auto())` optional; `_id` must be `@map`ped (Prisma does not support fields starting with `_`); `@@id` (composite ids) and `autoincrement()` not supported; generate ObjectIds manually with `bson`.
- **Composite types** (MongoDB only, "embedded documents"): `type Photo { height Int @default(200) width Int @default(100) url String }`. Limits: "`findUnique()` can't filter on composite types"; "`aggregate`, `groupBy()`, `count` don't support composite operations"; defaults on composite fields are inserted into results, not into the DB. Filters: `is`, `equals`, `isNot`, `isSet` (single); `equals`, `isEmpty`, `every`, `some`, `none` (lists). Updates: `set`, `unset`, `update`, `upsert` (single); `set`, `push`, `updateMany`, `deleteMany` (lists).
- **Relations:** no FKs in MongoDB; emulate with ObjectId reference fields + `@relation(fields, references)`; many-to-many via `String[] @db.ObjectId` id arrays on both sides; for cyclic references set referential action `NoAction`.
- **Schema sync:** `prisma db push` (also manages `@unique` indexes). "Currently, there are no plans to add support for Prisma Migrate" for MongoDB.
- **Replica set required:** "MongoDB only allows you to start a transaction on a replica set." Prisma uses transactions internally for nested writes, so a replica set is required even single-node; error otherwise: "Transactions are not supported by this deployment." Atlas is a replica set already.
- **Introspection:** `prisma db pull` — "Introspection with the `db pull` command on the MongoDB connector samples the data instead of reading a schema"; DB must contain sample data; you get "a schema with no relations and will need to add the missing relations in manually". Mongoose's `__v` comes through as `v Int @map("__v")`. Unsupported BSON types become `Unsupported(...)` (e.g. regex).
- **Null vs missing:** Prisma returns `null` for both; `where: { f: null }` matches only explicit nulls; use `isSet` to match unset.
- **Types:** `Decimal` "Currently unsupported" on MongoDB; unsupported BSON: Decimal128, Undefined, DBPointer, Null, Symbol, MinKey, MaxKey, Object, Javascript, JavascriptWithScope, Regex.
- **Raw APIs:** `prisma.$runCommandRaw(command)` (any command **except** `find`/`aggregate` — cursor/session issues); `<model>.findRaw({ filter, options })`; `<model>.aggregateRaw({ pipeline, options })`. ObjectId/Date must be passed as MongoDB Extended JSON (e.g. `{ $oid: id }`). Return types are raw JSON. Use `$runCommandRaw` for `estimatedDocumentCount` on large collections.
- **Connection URL:** standard `mongodb://` / `mongodb+srv://`; percent-encode special chars; no Prisma-specific URL args.

### C3b. Prisma 8 MongoDB specifics (for comparison; early access)
Source: https://www.prisma.io/docs/guides/upgrade-prisma-orm/mongodb , https://www.prisma.io/docs/guides/switch-to-prisma-orm/from-mongoose , Context7 `/prisma/web` (cli/configuration.mdx)
- Prereqs: Node 22.18+ (24.11+ on 24 line, Node 24 recommended); TS 5.9+; **MongoDB 8.0+**; `mongodb` driver 7.x peer; replica set if using transactions. (`mongodb@^7` no longer accepts AWS credentials in the connection string.)
- No `prisma generate`: `prisma contract emit` writes `contract.json` + `contract.d.ts`; contract file first line `// use prisma-8`. Can read a **v6 schema directly**: `contract: prisma6Schema("prisma/schema.prisma")` from `@prisma/orm-mongo/config` (some types like `DateTime @db.Timestamp` not readable).
- API differs from v6: collections by storage name (`db.orm.users`, not `db.orm.User`); chained queries `.where(...).first()`; `updateMany/deleteMany` → `updateAll/deleteAll`; `.include(...)`; `groupBy/aggregate` → `db.query` pipeline; `findRaw/aggregateRaw` → `db.raw`; `$runCommandRaw` → shared `MongoClient`; lazy connect, `db.close()`.
- "The ORM API in Prisma ORM 8 doesn't wrap `$transaction` yet" → use driver sessions. Adds **strict `$jsonSchema` validators** (existing docs must conform; Mongoose `__v` must be removed or declared). ObjectId-as-string in pipeline builder "silently matches nothing". `contract infer` not supported for MongoDB (write contract by hand).

### C4. One schema for both MongoDB and PostgreSQL?
- **No.** One provider per datasource. Prisma removed multi-provider arrays: issue #3834 "Deprecation of provider array notation" (opened Oct 1, 2020): "We want to deprecate this use and only allow a single provider per datasource"; closed May 5, 2021: "Provider arrays were removed as of 2.22.0." — https://github.com/prisma/prisma/issues/3834 (via https://pris.ly/multi-provider-deprecation). Native types differ (`@db.ObjectId` Mongo-only; composite `type` blocks Mongo-only; `@db.Uuid`, `@db.VarChar(n)`, enums/arrays semantics differ).
- In Prisma 8 the split is even sharper: MongoDB is selected "by importing the `@prisma/orm-mongo` facade, not by a `provider` string"; Postgres uses `@prisma/orm-postgres` — https://www.prisma.io/docs/guides/upgrade-prisma-orm/mongodb
- **Official multi-database pattern (Prisma 7):** separate schema folders (e.g. `prisma-user-database/`, `prisma-post-database/`), each generator with its own `output` (`../prisma-user-database/user-database-client-types`), one `prisma.config.ts` per DB, two `lib/*-prisma-client.ts` modules, package.json scripts running `generate`/`migrate` per config, Studio on different ports. Covers PostgreSQL only; does not mention MongoDB. — https://www.prisma.io/docs/guides/v7/database/multiple-databases
- **Prisma 8 pattern:** "You give each database its own data contract, its own `prisma.config.ts`, and its own Prisma ORM client"; "Each Prisma ORM command works on one config" (`--config ./prisma.users.config.ts`); "A contract describes one database… cannot enforce a foreign key into another database." Examples Postgres-only. — https://www.prisma.io/docs/guides/database/multiple-databases
- **Mixing major versions side by side:** officially documented for Prisma 7 + 8 on PostgreSQL (`@prisma/prisma7@7.10.0` wrapper provides a `prisma7` binary; `npx prisma@latest orm init --from-prisma7-schema …`) — https://www.prisma.io/docs/guides/upgrade-prisma-orm/postgresql , https://www.prisma.io/changelog/2026-10-02 . **No official doc found** for running Prisma 6 (Mongo) and Prisma 7 (Postgres) clients in one app; it would require npm aliases for two `prisma`/`@prisma/client` versions **[inference — unverified, spike required]**.
- **Recommended patterns [inference, standard practice; no single official "dual-provider" guide exists]:**
  1. **Repository / data-access layer** (`lib/repos/employee.repo.ts` etc.) exposing domain-shaped functions and DTOs (ids as `string`, dates as `Date`), so pages/actions never import a Prisma client directly. Swap the implementation at cutover.
  2. **Two schema files + two generated clients** (`prisma/mongo/schema.prisma` → `generated/mongo`, `prisma/pg/schema.prisma` → `generated/pg`), each with its own config, per the official multi-database guide.
  3. **Design the Mongo schema "relationally" from day one** (references over deep embedding, `createdAt/updatedAt` on every model, avoid Mongo-only types like `Unsupported`, keep composite types shallow so they map to `jsonb` or child tables) to minimise the later translation.
  4. Community schema generators: no maintained tool was found that emits both a MongoDB and a PostgreSQL Prisma schema from one source (searches 2026-10-11). ZenStack's ZModel is a Prisma-schema superset (https://zenstack.dev/docs/migrate-prisma) but no evidence it targets MongoDB. A small in-repo script that derives the PG schema from the Mongo schema is the realistic option **[inference]**.
- **Official "migrate MongoDB → PostgreSQL" guide:** **none found** in Prisma docs (searches 2026-10-11). Only community write-ups (e.g. https://dev.to/christian_birego_e9b83eaa/migration-from-nosql-to-sql-mongodb-to-postgresql-with-prisma-dem).

### C5. Mongoose → Prisma official migration guide
- **Prisma 6.19 version (stable path for MongoDB):** https://www.prisma.io/docs/guides/v7/switch-to-prisma-orm/from-mongoose — "This guide uses Prisma ORM v6.19 to ensure full compatibility with MongoDB"; prerequisites "MongoDB database (4.2+ with replica set deployment recommended)"; steps: 1) "Install the Prisma CLI" 2) "Introspect your database" (`prisma db pull`, DB must be populated, schema is inferred by sampling) 3) "Install and generate Prisma Client" (generated into `generated/prisma`) 4) "Gradually replace your Mongoose queries with Prisma Client". Gotchas: relations not inferred — rename reference fields, add `@relation` and back-relation lists manually; introspection yields `v Int @map("__v")` per model; model names come out as collection names (`users`, `posts`) unless renamed + `@@map`; unique index names preserved (`@unique(map: "email_1")`); refs typed `String @db.ObjectId` with `@map("author")` for the stored field name.
- **Prisma 8 version (current docs default):** https://www.prisma.io/docs/guides/switch-to-prisma-orm/from-mongoose — Node 24+, replica set; hand-written `contract.prisma` (`contract infer` unsupported for Mongo); `populate` on single refs → `.include(...)`, on arrays → `.lookup(...)` pipeline ("has no `.include` equivalent yet"); remove `__v` before `db update` (or declare `v Int? @map("__v")`); strict validators make leftover Mongoose writes fail; no `db.transaction(...)` (use `session.withTransaction`); "Field names are storage names". Side-by-side: "Mongoose and Prisma ORM can read and write the same collections while you work through the app" — hold `db update`/`db sign` until the end.
- **Additional gotchas [inference from Mongoose semantics vs Prisma docs]:** Mongoose `timestamps: true` → declare `createdAt DateTime @default(now())` / `updatedAt DateTime @updatedAt` in Prisma 6 (Prisma sets `@updatedAt` only "If you do not supply a time yourself" — https://www.prisma.io/docs/orm/v7/reference/prisma-schema-reference); Mongoose defaults/validators/hooks/virtuals don't transfer (move to zod + service layer); `populate` → `include`; Mongoose casts strings to ObjectId automatically, Prisma 6 requires valid 24-hex strings for `@db.ObjectId`.

---

## D. Data migration MongoDB → PostgreSQL

### D1. Tools / approaches (verified)
1. **Custom ETL script (TypeScript)** reading with the Mongo client (Prisma 6 `findMany` with cursor pagination, or the raw `mongodb` driver for speed/full BSON fidelity) and writing with the PG client (Prisma `createMany` in batches, or `pg` + `COPY`). Most control (ID remap, normalisation of embedded docs, validation). No official Prisma guide for this exact flow (see C4). **[inference: most common choice for an app-level migration of modest size]**
2. **`mongoexport` → staging `jsonb` → SQL transform**: `mongoexport` (Database Tools 100.19.1) supports `--jsonFormat=<canonical|relaxed>` Extended JSON v2 (default relaxed), `--jsonArray`, and `--type=csv` (requires `--fields`/`--fieldFile`); "`mongoexport` is not a tool for backing up deployments." — https://www.mongodb.com/docs/database-tools/mongoexport/ . Load NDJSON into a staging table with PostgreSQL `COPY` and transform with `INSERT … SELECT` over `jsonb` **[inference]**.
3. **pgloader — does NOT support MongoDB.** Official docs list sources: "the CSV family, fixed columns formats, dBase files (db3), and IBM IXF files", plus SQLite, MySQL (and MS SQL / PostgreSQL); MongoDB not mentioned — https://pgloader.readthedocs.io/en/latest/
4. **Airbyte** (MongoDB source → Postgres destination), guide published Aug 26, 2026 — https://airbyte.com/data-engineering-resources/mongodb-to-postgresql : CDC via change streams that "only exist on a replica set" (Atlas M10+); TLS required; every document in a collection must share the same `_id` type; schema-enforced mode ("Top-level fields become typed Postgres columns") or schemaless (`_id` + data object → unpack with JSONB); Postgres destination recommended for "roughly 10GB or less"; 63-byte identifier truncation can break deeply flattened fields; run pipeline alongside the live system until cutover.
5. **AWS DMS** — MongoDB source (DMS 3.5.4+ supports MongoDB 7.0 and 8.0), PostgreSQL target (versions 10–18; 17/18 need DMS 3.5.4+). **Document mode** = whole doc in a `_doc` column (+ optional `_id` column); **table mode** = top-level fields → columns, nested values flattened to dot-named columns (`a.b.c`), scanning 1000 docs by default; CDC needs oplog/replica set (size oplog for ≥24 h). — https://docs.aws.amazon.com/dms/latest/userguide/CHAP_Source.MongoDB.html , https://docs.aws.amazon.com/dms/latest/userguide/CHAP_Introduction.Targets.html
6. Other: Omniload lists MongoDB as a source (https://omniload.readthedocs.io/supported-sources/mongodb.html) — not evaluated.

### D2. Standard practices
- **IDs (pick one, decide before writing the PG schema):**
  - (a) **Keep the 24-char hex ObjectId as the text PK** (`String @id @db.VarChar(24)` / `@db.Char(24)`): zero FK remapping, URLs/bookmarks/external refs unchanged; ObjectId embeds "A 4-byte timestamp… measured in seconds since the Unix epoch" so ids sort roughly by creation (1-second granularity, not strictly monotonic) — https://www.mongodb.com/docs/manual/reference/method/ObjectId/ . New rows can keep generating ObjectId-format strings (e.g. `bson`) for consistency **[inference]**.
  - (b) **New UUID PK + legacy column**: precedent GOV.UK Publisher ADR-013 (2025-04-23): PK changed to UUID and "add a `mongo_id` column that stores each existing edition's original MongoDB ID" for correlation/backup; consequence: URLs and email subjects change — https://docs.publishing.service.gov.uk/repos/publisher/arch/adr-013-mongo-to-postgres-edition-uuid-foriegn-key.html . Prefer time-ordered **UUIDv7**: Prisma `@default(uuid(7))` (since 5.18.0; "Prisma ORM supports versions 4 (default) and 7") — https://www.prisma.io/docs/orm/v7/reference/prisma-schema-reference ; PostgreSQL 18 (released Sep 25, 2025) has native `uuidv7()` — https://thenile.dev/blog/uuidv7 (third-party; via search summary). Requires an id-map pass to rewrite every reference field.
  - (c) `cuid(2)` string ids (Prisma `@default(cuid(2))`).
- **Timestamps:** copy `createdAt`/`updatedAt` explicitly; Prisma honours an explicitly supplied `@updatedAt` value ("If you do not supply a time yourself, Prisma Client will automatically set the value") — https://www.prisma.io/docs/orm/v7/reference/prisma-schema-reference . Backfill missing `createdAt` from `ObjectId.getTimestamp()` ("Returns the timestamp portion of the object as a Date") — MongoDB ObjectId docs above. Store as `timestamptz` **[inference]**.
- **Embedded docs / arrays:** normalise into child tables or keep as `jsonb` (both options described in https://oneuptime.com/blog/post/2026-03-31-mongodb-migrate-mongodb-to-postgresql/markdown ; third-party, seen via search summary only).
- **Verification [standard practice, inference]:** per-collection vs per-table row counts; per-record hash of a canonicalised projection (e.g. sha256 of sorted-key JSON of migrated fields) compared both sides; aggregate checks (sums of money fields, counts per status/department); FK orphan queries in PG; spot-diff random samples; rerunnable idempotent script (upsert by legacy id) so failures can resume.
- **Cutover options:** (1) **freeze-and-cutover** — maintenance window, app read-only, final full copy, verify, switch `DATABASE_URL`/repository implementation; simplest for an internal HRMS **[inference]**; (2) **CDC-assisted** — Airbyte/DMS keeps PG current "until traffic is switched" (Airbyte guide); (3) **dual-write** through the repository layer then backfill + verify + flip reads — most complex. Prisma's own guides favour incremental side-by-side running (Mongoose+Prisma on the same collections; Prisma 7+8 on the same Postgres).

---

## E. antd vs alternatives for a Tailwind v4 rebuild

### E1. antd status
- **antd 6.x** (latest **6.6.5**; 6.0.0 published 2025-11-21): "`antd@6` requires React >= 18 and no longer supports React 17 or earlier." "You no longer need the `@ant-design/v5-patch-for-react-19` package to support React 19; you can remove it if present." "`antd@6` requires `@ant-design/icons` version >= 6.0.0" (icons 6 incompatible with antd 5). "CSS variables are enabled by default and only modern browsers are supported." "IE is no longer supported." — https://ant.design/docs/react/migration-v6
- **antd 5.x** (latest-5 = 5.29.3): "antd v5 is compatible with React 16 ~ 18 by default, and most features are also compatible with React 19." → requires `npm install @ant-design/v5-patch-for-react-19` + `import '@ant-design/v5-patch-for-react-19';` at the app entry (or `unstableSetRender` for UMD/micro-apps) — https://5x.ant.design/docs/react/v5-for-19 . Since Next 15+ App Router requires React 19, **antd 5 on Next 16 needs the patch; antd 6 does not.**
- **Next.js App Router:** `@ant-design/nextjs-registry` (`<AntdRegistry>{children}</AntdRegistry>` in `app/layout.tsx`); "Next.js App Router currently not support using sub-components via `.` like `<Select.Option />`" — https://ant.design/docs/react/use-with-next . No explicit Next 15/16 version notes on that page; registry peer is `next >=14`.
- **Tailwind v4 interop:** `@layer theme, base, antd, components, utilities;` + `<StyleProvider layer>` — https://ant.design/docs/react/compatible-style

### E2. Tailwind-native / headless approach (current state)
- **shadcn/ui** — Tailwind v4 + React 19: "It's here! Tailwind v4 and React 19." New projects start on Tailwind v4 + React 19; `forwardRef` removed; `data-slot` on every primitive; HSL → **OKLCH**; `toast` deprecated → `sonner`; `tailwindcss-animate` → `tw-animate-css` (Mar 19, 2025); `default` style deprecated → `new-york` — https://ui.shadcn.com/docs/tailwind-v4
- **Base UI is now shadcn's default primitive layer (July 2026):** "New projects now use Base UI by default." "Radix is not being deprecated." Choose Radix with `pnpm dlx shadcn init -b radix`; existing projects "do not need to migrate" — https://ui.shadcn.com/docs/changelog/2026-07-base-ui-default . React Aria also selectable (July 2026). Latest changelog (Sep 2026): components import `cn` from a standalone package — https://ui.shadcn.com/docs/changelog
- **Base UI** — package `@base-ui/react`, latest **1.9.0** (Oct 9, 2026); v1.0.0 stable Dec 11, 2025 — https://base-ui.com/react/overview/releases
- **Radix** — unified `radix-ui` 1.7.0; peers include React 19 (npm).
- **TanStack Table v9** — stable **Aug 4, 2026** ("TanStack Table V9 is finally here and stable"); React ≥18, works under React Compiler; explicit tree-shakeable features (`tableFeatures()`, `useTable`), state on TanStack Store; v8 code needs migration (guide `/table/latest/docs/framework/react/guide/migrating`) — https://tanstack.com/blog/announcing-tanstack-table-v9 . Latest 9.2.8.
- **Forms** — `react-hook-form` **7.90.0**; `@hookform/resolvers` **5.9.1** (peer `zod ^3.25.0 || ^4.0.0`, `react-hook-form ^7.55.0`; Zod 4 support since 5.1.0); `zod` **4.6.5** (4.0.0 on 2025-07-09). — npm registry peerDependencies (queried 2026-10-11); Zod-4-since-5.1.0 per search summary of the resolvers changelog (not opened directly)
- For a Tailwind-v4-native rebuild, shadcn/ui (Base UI or Radix) + TanStack Table v9 + react-hook-form + zod v4 is the documented, version-compatible stack today; antd 6 remains viable if a large component surface (DatePicker/Table/Form/Upload) must be kept, with the `@layer` ordering above **[inference — trade-off, not a documented recommendation]**.

---

## Open questions / spikes recommended
1. Prisma 6.19.3 + MongoDB under Next 16.4 **Turbopack** build (generated client resolution, engine binary copy) — community reports of failures; fallback `next build --webpack`.
2. Whether Prisma 6 (Mongo) and Prisma 7 (PG) can coexist in one package via npm aliases — not officially documented.
3. Prisma 8 GA date (expected Oct 2026) and whether MongoDB leaves "early access" at GA — no published date.
4. Production MongoDB server version (Prisma 8 Mongo requires 8.0+) and whether it is a replica set (required by Prisma 6 nested writes/transactions and by any CDC tool).
5. Final Next.js 16.4.x patch number after the Oct 14, 2026 security release.
