/**
 * A single-choice menu has to close when you choose.
 *
 *   node --test tests/ui/dropdown-radio-close.test.ts
 *
 * Offline: a source check against the component and the vendor's own types.
 * No rendering — what is asserted is the default this wrapper sets, which is
 * exactly what was wrong.
 *
 * WHAT WENT WRONG
 * `Menu.RadioItem` in Base UI documents `closeOnClick` as `@default false`,
 * because a menu you tick several things in should stay open. Every radio
 * group in this app is one choice — the Work Status Report period and the
 * theme — so picking an option left the menu sitting open as though the tap
 * had not registered. Both screens had it; neither passed the prop.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test, { describe } from "node:test";

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const BLOCK = new RegExp("/\\*[\\s\\S]*?\\*/", "g");
const code = (path: string) => read(path).replace(BLOCK, "");

describe("the wrapper's default", () => {
  test("the radio item closes the menu unless told otherwise", () => {
    const source = code("src/components/ui/dropdown-menu.tsx");
    assert.match(source, /closeOnClick = true/, "the wrapper must default it, not inherit false");
    assert.match(source, /closeOnClick=\{closeOnClick\}/, "and must actually pass it through");
  });

  /*
   * Read from the installed package rather than trusted from memory: if a
   * future version flips the default to true, this prop becomes redundant and
   * the comment above it becomes wrong.
   */
  test("the vendor default really is false, which is why this exists", () => {
    const types = readFileSync(
      new URL("../../node_modules/@base-ui/react/menu/radio-item/MenuRadioItem.d.ts", import.meta.url),
      "utf8"
    );
    assert.match(types, /@default false[\s\S]{0,80}closeOnClick/, "Base UI no longer defaults closeOnClick to false");
  });

  /* A caller that wants a menu to stay open must still be able to say so. */
  test("a caller can still override it", () => {
    assert.match(code("src/components/ui/dropdown-menu.tsx"), /closeOnClick = true,\s*\.\.\.props/);
  });
});

describe("the menu that uses it", () => {
  /*
   * Neither passes the prop, so both rely on the default above — which is the
   * point of defaulting it in one place rather than patching two call sites.
   */
  // the theme toggle used to be the second one; it is now a one-click button, not a menu
  for (const path of ["src/features/tasks/components/work-status-report.tsx"]) {
    test(`${path} is a single-choice menu`, () => {
      const source = code(path);
      assert.match(source, /DropdownMenuRadioGroup/, "a radio group is one choice");
      assert.ok(!source.includes("closeOnClick={false}"), "it must not opt back out of closing");
    });
  }
});

/*
 * This used to describe one toggle over the whole report. It is now one per
 * column: five headings with their totals, and you open the one you came for,
 * instead of a single control that either hid the report or dropped fifty-two
 * rows of counters under everything else.
 */
describe("each column collapses on a phone, on its own", () => {
  const source = () => code("src/features/tasks/components/work-status-report.tsx");

  /*
   * CSS decides what is visible, not a media query read in JavaScript: each
   * list keeps `lg:flex`, so from `lg` every column shows whatever the state
   * says, and the server and the browser cannot render different things.
   */
  test("a closed column is hidden only below lg", () => {
    assert.match(source(), /hidden lg:flex/, "collapsed on a phone, always open from lg");
  });

  test("the whole-report toggle is gone, state and all", () => {
    const text = source();
    assert.ok(!/BODY_ID/.test(text), "the single body id went with the single toggle");
    assert.ok(!/Show the report|Hide the report/.test(text), "and so did its label");
  });

  test("neither header is a dead control at its own width", () => {
    const text = source();
    /* the HEADER's own class, not any `lg:hidden` in the file: the phone-only
       row below carries one too, and matching that would pass either way */
    assert.match(
      text,
      /text-left[^"`]*lg:hidden \$\{palette\.header\}/,
      "the toggling header must not survive into the always-open layout"
    );
    assert.match(text, /lg:flex \$\{palette\.header\}/, "and the link only appears where nothing folds");
  });

  /* A disclosure the assistive tree can follow: it says it is a toggle, and what it opens. */
  test("each toggle is announced properly", () => {
    const text = source();
    assert.match(text, /aria-expanded=\{isOpen\(index\)\}/);
    assert.match(text, /aria-controls=\{columnBodyId\(index\)\}/);
    assert.match(text, /id=\{columnBodyId\(index\)\}/, "the list must carry the id its button names");
  });

  /*
   * From `lg` the header is a link and the first status of columns 2-5 is
   * promoted into it, so that row is not listed. Below `lg` the header is a
   * button instead, which would leave that status with no link anywhere.
   */
  test("the promoted status keeps a link on a phone", () => {
    assert.match(
      source(),
      /index > 0 && \(\s*<li className="border-b border-line lg:hidden">/,
      "columns 2-5 list their header's own status below lg"
    );
  });
});
