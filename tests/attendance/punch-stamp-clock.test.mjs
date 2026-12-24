/*
 * The timer runs on serverNow(); the stamp a punch puts in the cache on the
 * click is what freezes it. Both must come from the same clock, or on a PC
 * whose clock is off the timer jumps by the skew when Break In / Lunch In is
 * clicked, and again when the server's own stamp comes back.
 */
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const code = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

describe("punch stamps use the server-aligned clock", () => {
  for (const path of ["src/queries/dashboard.ts", "src/features/attendance/punch-register.tsx"]) {
    test(`${path} stamps with serverNow(), never the local clock`, () => {
      const source = code(path);
      assert.ok(!/new Date\(\)\.toISOString\(\)/.test(source), "a punch stamp from new Date() makes the timer jump");
      assert.match(source, /serverNow\(\)\.toISOString\(\)/);
    });
  }
});
