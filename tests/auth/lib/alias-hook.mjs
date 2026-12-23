/**
 * Module resolution hooks so plain Node can import the app's TypeScript modules.
 *
 *   node --import ./tests/auth/lib/alias-hook.mjs tests/auth/file-acl.test.mjs
 *
 * Two things stand in the way of unit-testing a module out of `src/`, and this
 * fixes both without a bundler or a new dependency:
 *
 *  1. `@/...` is a tsconfig path alias Node knows nothing about.
 *  2. TypeScript's extensionless relative imports (`./paths`) are not valid
 *     ESM specifiers, so Node cannot resolve them either.
 *
 * Node 24 strips the types itself, so no transpiler is involved.
 *
 * Specific modules are redirected to stubs — see STUBS. That is deliberate and
 * narrow: it keeps a test about the file-access matrix from booting NextAuth.
 */

import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { existsSync, statSync } from "node:fs";
import { dirname, resolve as resolvePath } from "node:path";

const ROOT = process.cwd();

/** Exact specifiers answered by a stub instead of the real module. */
const STUBS = {
  // the real one imports next-auth and builds an instance at module scope
  "@/server/auth/session": "tests/auth/stubs/session.mjs",
  // Next's guard; its default export throws outside a React Server context
  "server-only": "tests/auth/stubs/empty.mjs",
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
    if (STUBS[specifier]) {
      return { url: asUrl(STUBS[specifier]), shortCircuit: true };
    }

    if (specifier.startsWith("@/")) {
      return { url: pathToFileURL(withExtension(resolvePath(ROOT, "src", specifier.slice(2)))).href, shortCircuit: true };
    }

    /*
     * Extensionless relative import from inside a .ts module.
     *
     * Deliberately NOT applied inside node_modules. Packages there are already
     * valid CJS/ESM and rely on Node's own directory/index resolution; rewriting
     * their `./x` to a path this helper guessed resolved a directory and broke
     * the load with EISDIR for packages that rely on index resolution.
     */
    if (
      specifier.startsWith(".") &&
      context.parentURL?.startsWith("file:") &&
      !context.parentURL.includes("/node_modules/")
    ) {
      // fileURLToPath, not `.pathname`: this repo's path contains a space, and
      // a raw pathname keeps it percent-encoded, so every existsSync missed
      const parentDir = dirname(fileURLToPath(context.parentURL));
      const candidate = withExtension(resolvePath(parentDir, specifier));
      if (existsSync(candidate)) {
        return { url: pathToFileURL(candidate).href, shortCircuit: true };
      }
    }

    return nextResolve(specifier, context);
  },
});
