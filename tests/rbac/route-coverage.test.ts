/*
 * RBAC — every API route is declared, and every declaration is a route.
 *
 *   node --import ./tests/auth/lib/alias-hook.mjs --test tests/rbac/route-coverage.test.ts
 *
 * Walks src/app/api/** for route.ts files, derives each one's key (its folder
 * under src/app, keeping `[x]` and `[...x]` segments, exactly as
 * src/server/rbac/route-permissions.ts spells them) and the HTTP methods it
 * exports, in both forms the codebase uses:
 *
 *   export async function GET(…)            export function POST(…)
 *   export const { GET, POST, PUT } = …     export const DELETE = …
 *
 * and asserts ROUTE_PERMISSIONS matches EXACTLY, both ways. A handler with no
 * declaration would be refused by the proxy (deny by default) — a silent
 * outage; a declaration with no handler is a stale grant. Either fails here.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

import { ROUTE_PERMISSIONS } from "../../src/server/rbac/route-permissions.ts";

const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"] as const;
const APP = join(process.cwd(), "src", "app");
const API = join(APP, "api");

function routeFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...routeFiles(full));
    else if (name === "route.ts" || name === "route.js") out.push(full);
  }
  return out;
}

/** "src/app/api/users/[userId]/route.ts" → "/api/users/[userId]" */
const keyOf = (file: string) => "/" + relative(APP, file).split(sep).slice(0, -1).join("/");

/** The HTTP methods a route module exports, read from its source. */
export function exportedMethods(source: string): string[] {
  const found = new Set<string>();
  // export async function GET( / export function GET(
  for (const m of source.matchAll(/export\s+(?:async\s+)?function\s+([A-Z]+)\s*\(/g)) found.add(m[1]);
  // export const { GET, POST: post, PUT } = …
  for (const m of source.matchAll(/export\s+const\s*\{([^}]*)\}\s*=/g)) {
    for (const part of m[1].split(",")) {
      const name = part.split(":")[0].trim();
      if (name) found.add(name);
    }
  }
  // export const GET = …
  for (const m of source.matchAll(/export\s+const\s+([A-Z]+)\s*=/g)) found.add(m[1]);
  // export { GET, POST } (re-export)
  for (const m of source.matchAll(/export\s*\{([^}]*)\}(?!\s*=)/g)) {
    for (const part of m[1].split(",")) {
      const name = (part.split(/\s+as\s+/)[1] ?? part).trim();
      if (name) found.add(name);
    }
  }
  return [...found].filter((name) => (METHODS as readonly string[]).includes(name)).sort();
}

const actual = new Map<string, string[]>(routeFiles(API).map((file) => [keyOf(file), exportedMethods(readFileSync(file, "utf8"))]));
const declared = new Map<string, string[]>(
  Object.entries(ROUTE_PERMISSIONS).map(([key, declaration]) => [key, Object.keys(declaration).sort()])
);

test("the walker finds the routes (sanity)", () => {
  assert.ok(actual.size > 50, `found only ${actual.size} route files`);
  assert.deepEqual(actual.get("/api/states"), ["GET", "POST", "PUT"], "the `export const { … } =` form");
  assert.deepEqual(actual.get("/api/users/[userId]"), ["DELETE", "GET"], "the `export async function` form");
  assert.deepEqual(actual.get("/api/files/[...key]"), ["DELETE"], "a catch-all segment keeps its spelling");
});

test("the method parser reads every export form", () => {
  assert.deepEqual(exportedMethods("export async function GET() {}\nexport function POST() {}"), ["GET", "POST"]);
  assert.deepEqual(exportedMethods("export const { GET, POST, PUT } = factory(x);"), ["GET", "POST", "PUT"]);
  assert.deepEqual(exportedMethods("export const { DELETE } = a;\nexport const { GET } = b;"), ["DELETE", "GET"]);
  assert.deepEqual(exportedMethods("export const PATCH = handler;\nexport const dynamic = 'force-dynamic';"), ["PATCH"]);
  assert.deepEqual(exportedMethods("const helper = 1;\nexport function notAMethod() {}"), []);
});

test("every route file is declared in ROUTE_PERMISSIONS", () => {
  const missing = [...actual.keys()].filter((key) => !declared.has(key));
  assert.deepEqual(missing, [], `routes with no declaration (the proxy would refuse them): ${missing.join(", ")}`);
});

test("every declared route has a route file", () => {
  const stale = [...declared.keys()].filter((key) => !actual.has(key));
  assert.deepEqual(stale, [], `declarations with no route.ts: ${stale.join(", ")}`);
});

test("every route's exported methods match its declaration exactly", () => {
  const mismatches: string[] = [];
  for (const [key, methods] of actual) {
    const want = declared.get(key);
    if (!want) continue;
    if (methods.join(",") !== want.join(",")) mismatches.push(`${key}: exports [${methods}] but declares [${want}]`);
  }
  assert.deepEqual(mismatches, []);
});
