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

describe("both menus that use it", () => {
  /*
   * Neither passes the prop, so both rely on the default above — which is the
   * point of defaulting it in one place rather than patching two call sites.
   */
  for (const path of ["src/features/tasks/components/work-status-report.tsx", "src/features/theme/theme-toggle.tsx"]) {
    test(`${path} is a single-choice menu`, () => {
      const source = code(path);
      assert.match(source, /DropdownMenuRadioGroup/, "a radio group is one choice");
      assert.ok(!source.includes("closeOnClick={false}"), "it must not opt back out of closing");
    });
  }
});

describe("the report collapses on a phone", () => {
  const source = () => code("src/features/tasks/components/work-status-report.tsx");

  /*
   * CSS decides what is visible, not a media query read in JavaScript: the
   * body keeps `lg:grid`, so from `lg` it shows whatever the state says, and
   * the server and the browser cannot render different things.
   */
  test("the body is hidden only below lg", () => {
    assert.match(source(), /hidden lg:grid/, "collapsed on a phone, always open from lg");
    assert.match(source(), /hidden lg:block/, "the loading line follows the same rule");
  });

  test("the toggle is not a dead control on a wide screen", () => {
    assert.match(source(), /lg:hidden/, "the button must not survive into the always-open layout");
  });

  /* A disclosure the assistive tree can follow: it says it is a toggle, and what it opens. */
  test("the toggle is announced properly", () => {
    const text = source();
    assert.match(text, /aria-expanded=\{open\}/);
    assert.match(text, /aria-controls=\{BODY_ID\}/);
    assert.match(text, /id=\{BODY_ID\}/, "the body must carry the id the button names");
    assert.match(text, /Show the report|Hide the report/, "the icon-only button needs a name");
  });
});
