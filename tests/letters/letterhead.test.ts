/*
 * Uploaded letterheads: what a template may store, and which upload it takes.
 *
 *   node --import ./tests/auth/lib/alias-hook.mjs --test tests/letters/letterhead.test.ts
 *
 * Offline: the schema and the upload limits only. The API and the demo routes
 * parse with the same schema, so these are the rules a save is held to.
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { customLetterhead, letterheadSchema, newLetterhead } from "@/features/letters/letterhead";
import { uploadRejection } from "@/lib/upload-limits";

const KEY = "letterheads/0123456789abcdef01234567/2026/12/0f8fad5b-d9cb-469f-a165-70867728950e-letterhead.png";
const parse = (value: unknown) => letterheadSchema.safeParse(value);

/*
 * The template-level rules ("custom" needs an image, a built-in design drops
 * one) live in template-schemas.ts, which imports the .tsx designs and so
 * cannot load under plain node; they are covered by the type check and by use.
 */
describe("an uploaded letterhead", () => {
  test("saves with the image and its margins", () => {
    const parsed = parse(newLetterhead(KEY));
    assert.equal(parsed.success, true);
    assert.equal(parsed.data?.file, KEY);
  });

  test("needs an image", () => {
    assert.equal(parse({ top: 200, bottom: 180, x: 56 }).success, false);
  });

  test("takes only a key from the letterheads module", () => {
    assert.equal(parse(newLetterhead(KEY.replace("letterheads/", "tasks/"))).success, false);
    assert.equal(parse(newLetterhead("../../etc/passwd")).success, false);
  });

  test("a demo upload (data: URL) is accepted", () => {
    assert.equal(parse(newLetterhead("data:image/png;base64,iVBORw0KGgo=")).success, true);
  });

  test("keeps margins inside their range", () => {
    assert.equal(parse({ ...newLetterhead(KEY), top: 900 }).success, false);
    assert.equal(parse({ ...newLetterhead(KEY), x: 0 }).success, false);
    assert.equal(parse({ ...newLetterhead(KEY), bottom: 12.5 }).success, false);
  });
});

describe("which letterhead the sheet prints on", () => {
  test("the image only when the design is custom", () => {
    const letterhead = newLetterhead(KEY);
    assert.equal(customLetterhead("custom", letterhead), letterhead);
    assert.equal(customLetterhead("wave", letterhead), null);
    assert.equal(customLetterhead("custom", null), null);
  });
});

describe("the letterhead upload", () => {
  const file = (name: string, type: string, size = 1000) => ({ name, type, size });

  test("PNG and JPG are taken", () => {
    assert.equal(uploadRejection(file("head.png", "image/png"), "letterheads"), undefined);
    assert.equal(uploadRejection(file("head.jpg", "image/jpeg"), "letterheads"), undefined);
    assert.equal(uploadRejection(file("head.jpeg", "image/jpeg"), "letterheads"), undefined);
  });

  test("other types and anything over 5 MB are refused", () => {
    assert.ok(uploadRejection(file("head.pdf", "application/pdf"), "letterheads"));
    assert.ok(uploadRejection(file("head.webp", "image/webp"), "letterheads"));
    assert.ok(uploadRejection(file("head.png", "image/png", 6 * 1024 * 1024), "letterheads"));
  });
});
