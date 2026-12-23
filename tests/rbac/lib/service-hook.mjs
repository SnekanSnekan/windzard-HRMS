/**
 * Module resolution for the RBAC service tests.
 *
 *   node --import ./tests/rbac/lib/service-hook.mjs --test tests/rbac/roles-service.test.ts
 *
 * The same `@/…` and extensionless-import resolution as
 * tests/auth/lib/alias-hook.mjs, with @/server/auth/session answered by a stub
 * that carries the RBAC HttpError (code, details). Models and the database are
 * never reached: the service runs over an in-memory store.
 */
import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { existsSync, statSync } from "node:fs";
import { dirname, resolve as resolvePath } from "node:path";

const ROOT = process.cwd();
const STUBS = {
  "@/server/auth/session": "tests/rbac/lib/session-stub.mjs",
  "server-only": "tests/auth/stubs/empty.mjs",
};
const asUrl = (relative) => pathToFileURL(resolvePath(ROOT, relative)).href;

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
    if (specifier.startsWith("@/")) {
      return { url: pathToFileURL(withExtension(resolvePath(ROOT, "src", specifier.slice(2)))).href, shortCircuit: true };
    }
    if (specifier.startsWith(".") && context.parentURL?.startsWith("file:") && !context.parentURL.includes("/node_modules/")) {
      const parentDir = dirname(fileURLToPath(context.parentURL));
      const candidate = withExtension(resolvePath(parentDir, specifier));
      if (existsSync(candidate)) return { url: pathToFileURL(candidate).href, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});
