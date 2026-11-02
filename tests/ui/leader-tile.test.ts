/**
 * The dashboard's leading tile must never be a blank rectangle.
 *
 *   node --import ./tests/auth/lib/alias-hook.mjs --test tests/ui/leader-tile.test.ts
 *
 * Offline: the shape the page hands the row, and a source check. No rendering.
 *
 * WHAT WENT WRONG
 * `leader` was built as `topRecruiter && {...}`, so a period with no tasks to
 * rank produced `undefined`, and the row's fallback for that was
 * `<div className="rounded-2xl bg-well" />` — an empty grey card sitting
 * between Tasks and the punch card. It read as a tile that had failed to load.
 * An admin signing in to a fresh month saw it immediately.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test, { describe } from "node:test";

import { EMPTY_DISPLAY } from "@/lib/display";
import { formatNumber, shortName } from "@/features/dashboard/lib/metrics";
import type { LeaderTile } from "@/features/dashboard/components/stats-cards";

/** Exactly how dashboard-page.tsx builds the tile, for both roles. */
const buildLeader = (
  isAdmin: boolean,
  topRecruiter?: { tasks: unknown[]; meta: { _id: string; firstName?: string; lastName?: string } },
  topClient?: { tasks: unknown[]; label: string }
): LeaderTile =>
  isAdmin
    ? {
        title: "Top recruiter",
        href: "/tasks",
        ...(topRecruiter && {
          value: formatNumber(topRecruiter.tasks.length),
          person: topRecruiter.meta,
          name: shortName(topRecruiter.meta),
        }),
      }
    : {
        title: "Top client",
        href: "/tasks",
        ...(topClient && { value: formatNumber(topClient.tasks.length), name: topClient.label }),
      };

describe("a period with nothing to rank", () => {
  /*
   * The tile has to keep saying what it is. A title is what turns an empty
   * card into an empty RESULT, which is the whole difference between "no
   * tasks this month" and "something is broken".
   */
  test("an admin with no tasks still gets a titled tile", () => {
    const leader = buildLeader(true, undefined, undefined);
    assert.equal(leader.title, "Top recruiter");
    assert.equal(leader.href, "/tasks");
    assert.equal(leader.value, undefined, "no figure, which is what makes the row render the empty state");
  });

  test("an employee with no clients gets their own title", () => {
    assert.equal(buildLeader(false, undefined, undefined).title, "Top client");
  });

  test("the tile is never null, whatever the role", () => {
    for (const isAdmin of [true, false]) {
      const leader = buildLeader(isAdmin, undefined, undefined);
      assert.ok(leader, "the page must not hand the row a null tile again");
      assert.ok(leader.title, "and it must carry a title");
    }
  });
});

describe("a period with something to rank", () => {
  test("the admin tile carries the count and the person", () => {
    const meta = { _id: "u1", firstName: "Arun", lastName: "Selvam" };
    const leader = buildLeader(true, { tasks: [1, 2, 3], meta }, undefined);
    assert.equal(leader.value, "3");
    assert.equal(leader.person, meta);
    assert.ok(leader.name);
  });

  test("the employee tile carries the client's own label", () => {
    const leader = buildLeader(false, undefined, { tasks: [1, 2], label: "Acme Ltd" });
    assert.equal(leader.value, "2");
    assert.equal(leader.name, "Acme Ltd");
  });

  /* Zero is a result, not an absence: a ranked recruiter with no tasks shows 0. */
  test("a ranked entry with zero tasks still shows a figure", () => {
    const leader = buildLeader(true, { tasks: [], meta: { _id: "u1", firstName: "A" } }, undefined);
    assert.equal(leader.value, "0", "0 is not the same as nothing to rank");
    assert.notEqual(leader.value, undefined);
  });
});

describe("the blank rectangle is gone", () => {
  const BLOCK = new RegExp("/\\*[\\s\\S]*?\\*/", "g");
  const source = () =>
    readFileSync(new URL("../../src/features/dashboard/components/stats-cards.tsx", import.meta.url), "utf8").replace(BLOCK, "");

  test("no empty placeholder div is rendered for a missing leader", () => {
    assert.ok(!source().includes('<div className="rounded-2xl bg-well" />'));
  });

  /* The empty state uses the app's one empty marker, not a second spelling. */
  test("the empty tile shows the same dash every table shows", () => {
    assert.equal(EMPTY_DISPLAY, "-");
    assert.ok(source().includes("EMPTY_DISPLAY"), "the tile should use the shared marker, not a literal");
  });
});
