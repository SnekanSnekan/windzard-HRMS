/*
 * No company logo is rendered through the image optimiser, and every logo the
 * app points at is really on disk.
 *
 *   node --import ./tests/auth/lib/alias-hook.mjs --test tests/ui/brand-logo.test.ts
 *
 * Offline: `getImageProps` is Next's own pure helper for "what src would this
 * <Image> render", and the rest is reading files. No server, no network.
 *
 * Why this test exists. The brand files have always been bundled in `public/`,
 * so the logo never depended on a database or an outside host — and it still
 * vanished from the sidebar. `next/image` does not point the browser at the
 * bundled file: by default it renders `/_next/image?url=…`, which the server
 * answers by transforming the asset. That endpoint is a second dependency
 * alongside the static file, and when it failed there was no logo at all.
 *
 * Two things are therefore asserted: the URL, which is the part that regressed
 * and that one dropped prop can silently undo; and the call sites, because the
 * fix is only worth anything while every logo in the repo goes through
 * BrandMark. A new `<Image src="/brand/…">` anywhere reintroduces the bug, and
 * that is what the last suite here is for.
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";

/* `next/image` is CJS and its subpath export is not reachable by a bare ESM
   import from here; Node's own require resolves it fine. */
const { getImageProps } = createRequire(import.meta.url)("next/image");

const ROOT = process.cwd();
const SRC = resolve(ROOT, "src");

/**
 * The bundled assets, mirroring BrandMark's own BUNDLED map in
 * src/ui/brand-mark.tsx — which this test cannot import, because the test
 * runner strips types but does not compile JSX.
 */
const BUNDLED = {
  mark: "/brand/windzard-mark.webp",
  wordmark: "/brand/windzard-logo.webp",
  letterhead: "/assets/windzardtech.png",
};

/** every logo path the app references, bundled or configured */
const REFERENCED = [...Object.values(BUNDLED), "/uploads/windzardtech.png"];

/** the declared sizes across the call sites, largest and smallest included */
const DECLARED_SIZES = [
  { width: 900, height: 900 }, // the auth and careers watermarks
  { width: 600, height: 480 }, // the login and marketing watermarks
  { width: 160, height: 44 }, // the auth card and careers headers
  { width: 104, height: 54 }, // the site nav and sidebar panel
  { width: 28, height: 22 }, // the sidebar rail chip
  { width: 20, height: 16 }, // the dashboard header chip
];

const srcOf = (props: Record<string, unknown>) =>
  getImageProps(props as Parameters<typeof getImageProps>[0]).props;

function tsxFiles(dir: string, found: string[] = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) tsxFiles(path, found);
    else if (entry.name.endsWith(".tsx")) found.push(path);
  }
  return found;
}

const posix = (file: string) => relative(ROOT, file).split("\\").join("/");

describe("the logo is served as a static file, not transformed on request", () => {
  for (const size of DECLARED_SIZES) {
    test(`${size.width}x${size.height} — the browser is sent to the file itself`, () => {
      const { src, srcSet } = srcOf({ ...size, src: BUNDLED.wordmark, alt: "", unoptimized: true });
      assert.equal(src, BUNDLED.wordmark, "the src must be the bundled path, unchanged");
      assert.doesNotMatch(src, /_next\/image/, "the optimiser must not stand between the page and the logo");
      assert.equal(srcSet, undefined, "one request, no candidate set to negotiate");
    });
  }

  /*
   * The sensitivity check: the same call without the prop, which is what every
   * logo did before. If this ever stops being the optimiser URL then the
   * assertions above have stopped meaning anything, because both branches
   * would be passing for the same reason.
   */
  test("without the prop it is the optimiser URL — so the assertions above bite", () => {
    const { src, srcSet } = srcOf({ ...DECLARED_SIZES[4], src: BUNDLED.mark, alt: "" });
    assert.match(src, /^\/_next\/image\?url=%2Fbrand%2Fwindzard-mark\.webp/);
    assert.ok(srcSet, "and a candidate set, every entry of it another optimiser request");
  });

  /*
   * The same two files were being fetched once per rendered width, each width a
   * separate cache entry. Served direct there is one entry per file, shared by
   * every screen. This counts that rather than asserting it in prose.
   */
  test("the declared sizes collapse from many transform URLs to one file each", () => {
    const urls = (unoptimized: boolean) =>
      new Set(
        DECLARED_SIZES.flatMap((size) =>
          [BUNDLED.mark, BUNDLED.wordmark].map((src) => srcOf({ ...size, src, alt: "", unoptimized }).src)
        )
      );
    const optimised = urls(false);
    const direct = urls(true);
    assert.equal(direct.size, 2, "one URL per bundled file, whatever size it is drawn at");
    assert.ok(
      optimised.size > direct.size,
      `the optimiser produced ${optimised.size} distinct URLs for the same 2 files`
    );
  });
});

describe("every logo the app points at is on disk", () => {
  for (const path of REFERENCED) {
    test(path, () => {
      const onDisk = resolve(ROOT, "public", path.replace(/^\//, ""));
      assert.ok(existsSync(onDisk), `${path} must exist in public/`);
      assert.ok(statSync(onDisk).size > 0, `${path} must not be empty`);
    });
  }

  /*
   * The watermarks declare 900x900 and are drawn up to 780px wide, from a
   * 575x299 source. The optimiser cannot upscale, so it was handing those
   * screens the source file unchanged — which is why serving it direct costs
   * nothing. If a bigger asset is ever dropped in that reasoning changes, and
   * this is the test that should be revisited rather than quietly outgrown.
   */
  test("the wordmark is still smaller than the largest place it is drawn", () => {
    const bytes = readFileSync(resolve(ROOT, "public", BUNDLED.wordmark.replace(/^\//, "")));
    assert.equal(bytes.toString("ascii", 12, 16), "VP8L", "expected a lossless WebP");
    // VP8L packs width-1 into the low 14 bits of the header word
    const intrinsicWidth = (bytes.readUInt32LE(21) & 0x3fff) + 1;
    assert.equal(intrinsicWidth, 575);
    assert.ok(intrinsicWidth < 780, "a source wider than the render would make optimising worth re-measuring");
  });
});

describe("no logo in the repo bypasses BrandMark", () => {
  /* a logo asset path, or the configured letterhead value */
  const LOGO_REFERENCE = /\/brand\/windzard-[a-z]+\.webp|\/(?:assets|uploads)\/windzardtech\.png|LETTERHEAD\.logo/g;
  /* the component itself names the paths; it is the thing being enforced */
  const EXEMPT = ["src/ui/brand-mark.tsx"];

  /** every logo reference in one file that something other than BrandMark renders */
  function offendersIn(source: string, where: string) {
    const out: string[] = [];
    for (const match of source.matchAll(LOGO_REFERENCE)) {
      const before = source.slice(0, match.index);
      /* the nearest opening tag before the reference is what renders it */
      const tag = [...before.matchAll(/<([A-Za-z][A-Za-z0-9]*)/g)].at(-1)?.[1] ?? "(none)";
      if (tag === "BrandMark") continue;
      out.push(`${where}:${before.split("\n").length} — <${tag}> renders ${match[0]}`);
    }
    return out;
  }

  const files = tsxFiles(SRC).filter((file) => !EXEMPT.includes(posix(file)));
  const sources = files.map((file) => ({ where: posix(file), text: readFileSync(file, "utf8") }));

  test("every reference in src/ is rendered by BrandMark", () => {
    const offenders = sources.flatMap(({ where, text }) => offendersIn(text, where));
    assert.deepEqual(offenders, [], `a logo rendered outside BrandMark has no fallback:\n${offenders.join("\n")}`);
  });

  /*
   * Most call sites now name a `variant` instead of a path, so the clean result
   * above is partly just the paths being gone. These two stop the scan passing
   * for no reason: it has to still see the references that do remain, and it
   * has to still catch the thing it exists to catch.
   */
  test("it still sees the paths that are left, in the printed documents", () => {
    /* `match` with a /g regex is stateless, unlike `test` */
    const withReference = sources.filter(({ text }) => text.match(LOGO_REFERENCE)).map(({ where }) => where);
    assert.deepEqual(withReference.sort(), [
      "src/features/letters/designs.tsx",
      "src/features/letters/letter-sheet.tsx",
      "src/features/payslips/payslip-template.tsx",
    ]);
  });

  test("and it catches a logo put back behind next/image", () => {
    const relapse = [
      "export function Header() {",
      '  return <Image src="/brand/windzard-logo.webp" alt="Windzard" width={160} height={44} />;',
      "}",
    ].join("\n");
    assert.deepEqual(offendersIn(relapse, "relapse.tsx"), [
      "relapse.tsx:2 — <Image> renders /brand/windzard-logo.webp",
    ]);
  });

  test("the sweep covered the whole of src/", () => {
    assert.ok(files.length > 150, `expected every .tsx in src, visited ${files.length}`);
  });
});
