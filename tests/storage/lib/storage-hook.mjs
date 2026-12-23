/**
 * Module resolution hooks for the STORAGE route handlers.
 *
 * Derived from tests/api/lib/route-hook.mjs — a separate file for the same
 * reason that one is separate from the auth hook: widening an existing hook's
 * stub list changes what the suites already loading it exercise.
 *
 *   node --import ./tests/storage/lib/storage-hook.mjs --test tests/storage/<file>.test.mjs
 *
 * Same resolution rules as `tests/auth/lib/alias-hook.mjs` — `@/…` aliases and
 * TypeScript's extensionless relative imports, with Node 24 stripping the
 * types — and a wider stub list, because a route handler reaches further than a
 * single helper does:
 *
 *   @/config/dbConfig        connectDB would open a MongoDB connection
 *   @/server/auth/session    the real module builds a NextAuth instance at
 *                            module scope
 *   @/models/*               a Mongoose model whose query would need that
 *                            connection to resolve
 *
 * Everything else is the real thing: the route files themselves, the CRUD
 * factory, the message catalogue, the attendance and task services, the id
 * helper under test. That is the point — the ORDER in which a handler answers
 * 401, 403, 400 and 404 is what these tests are about, and it only exists in
 * the real code.
 *
 * A separate file from the auth hook rather than an edit to it: that one is
 * loaded by the identity suites, and widening its stub list would change what
 * they exercise.
 */

import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { existsSync, statSync } from "node:fs";
import { dirname, resolve as resolvePath } from "node:path";

const ROOT = process.cwd();

/** Exact specifiers answered by a stub instead of the real module. */
const STUBS = {
  "@/config/dbConfig": "tests/api/lib/stubs/db-config.mjs",
  "@/server/auth/session": "tests/api/lib/stubs/session.mjs",
  // Next's guard; its default export throws outside a React Server context
  "server-only": "tests/auth/stubs/empty.mjs",
  /* the ONLY storage stub: an in-memory bucket, so no cloud request is possible.
     service.ts, paths.ts, authorize.ts and config.ts stay real. */
  "./supabase": "tests/storage/lib/stubs/supabase.mjs",
  "@/server/storage/supabase": "tests/storage/lib/stubs/supabase.mjs",
};

/** Specifier prefixes answered by one stub, whatever follows them. */
const STUB_PREFIXES = {
  "@/models/": "tests/api/lib/stubs/model.mjs",
};

const asUrl = (relative) => pathToFileURL(resolvePath(ROOT, relative)).href;

/** Adds the extension TypeScript lets you omit. */
function withExtension(absolutePath) {
  // a folder (`@/server/repositories/attendance`) falls through to its index file
  if (existsSync(absolutePath) && statSync(absolutePath).isFile()) return absolutePath;
  for (const extension of [".ts", ".tsx", ".mjs", ".js"]) {
    if (existsSync(absolutePath + extension)) return absolutePath + extension;
  }
  for (const extension of [".ts", ".tsx", ".js"]) {
    const asIndex = resolvePath(absolutePath, `index${extension}`);
    if (existsSync(asIndex)) return asIndex;
  }
  return absolutePath;
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (STUBS[specifier]) return { url: asUrl(STUBS[specifier]), shortCircuit: true };

    /*
     * `next/server` is extensionless, and the package's export map does not
     * answer it for a plain Node ESM resolve — Node itself suggests
     * `next/server.js`, which is the same module the bundler reaches.
     * NextResponse.json() there builds a standard web Response, which is all
     * these tests read.
     */
    if (specifier === "next/server") return nextResolve("next/server.js", context);

    for (const [prefix, stub] of Object.entries(STUB_PREFIXES)) {
      if (specifier.startsWith(prefix)) return { url: asUrl(stub), shortCircuit: true };
    }

    if (specifier.startsWith("@/")) {
      return { url: pathToFileURL(withExtension(resolvePath(ROOT, "src", specifier.slice(2)))).href, shortCircuit: true };
    }

    /*
     * Extensionless relative import from inside a .ts module. Not applied
     * inside node_modules: packages there already resolve correctly, and
     * rewriting their `./x` breaks index resolution.
     */
    if (specifier.startsWith(".") && context.parentURL?.startsWith("file:") && !context.parentURL.includes("/node_modules/")) {
      // fileURLToPath, not `.pathname`: this repo's path contains a space
      const parentDir = dirname(fileURLToPath(context.parentURL));
      const candidate = withExtension(resolvePath(parentDir, specifier));
      if (existsSync(candidate)) return { url: pathToFileURL(candidate).href, shortCircuit: true };
    }

    return nextResolve(specifier, context);
  },
});
