/**
 * Lets a plain-Node script import the app's TypeScript modules.
 *
 *   node --import ./scripts/lib/ts-hook.mjs scripts/rbac-migrate.mjs
 *
 * Node strips the types itself; this only resolves what Node cannot:
 *  1. the `@/…` tsconfig alias (→ src/…);
 *  2. TypeScript's extensionless relative imports (`./catalogue`).
 * node_modules is left to Node's own resolution.
 */
import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { existsSync } from "node:fs";
import { dirname, resolve as resolvePath } from "node:path";

const ROOT = process.cwd();

function withExtension(absolutePath) {
  if (existsSync(absolutePath) && !absolutePath.endsWith("/")) {
    for (const extension of [".ts", ".tsx"]) {
      // a directory that also has a sibling .ts file: prefer the file
      if (existsSync(absolutePath + extension)) return absolutePath + extension;
    }
    if (/\.[cm]?[jt]sx?$/.test(absolutePath)) return absolutePath;
  }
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
    if (specifier.startsWith("@/")) {
      return { url: pathToFileURL(withExtension(resolvePath(ROOT, "src", specifier.slice(2)))).href, shortCircuit: true };
    }
    if (specifier.startsWith(".") && context.parentURL?.startsWith("file:") && !context.parentURL.includes("/node_modules/")) {
      const candidate = withExtension(resolvePath(dirname(fileURLToPath(context.parentURL)), specifier));
      if (existsSync(candidate)) return { url: pathToFileURL(candidate).href, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});
