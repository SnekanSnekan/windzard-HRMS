/*
 * Mobile bearer tokens (src/server/auth/mobile-token.ts, MOBILE-APP-PLAN.md B1/B2).
 * Offline: no server, no database.
 *
 *   node --import ./tests/auth/lib/alias-hook.mjs --test tests/auth/mobile-token.test.ts
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { encode } from "next-auth/jwt";

process.env.AUTH_SECRET = "test-secret-for-mobile-token-suite-0123456789";

const { bearerFrom, issueMobileToken, verifyMobileToken } = await import("@/server/auth/mobile-token");

test("a token issued for a user verifies back to that user", async () => {
  const token = await issueMobileToken("66a1f0c2b7e4a1d2c3f40001");
  assert.equal(await verifyMobileToken(token), "66a1f0c2b7e4a1d2c3f40001");
});

test("a web session cookie value is not accepted as a bearer token", async () => {
  const cookie = await encode({ salt: "authjs.session-token", secret: process.env.AUTH_SECRET!, token: { sub: "x" } });
  assert.equal(await verifyMobileToken(cookie), null);
});

test("a token signed with another secret is refused", async () => {
  const token = await issueMobileToken("u1");
  process.env.AUTH_SECRET = "a-completely-different-secret-value-9876543210";
  try {
    assert.equal(await verifyMobileToken(token), null);
  } finally {
    process.env.AUTH_SECRET = "test-secret-for-mobile-token-suite-0123456789";
  }
});

test("garbage never throws", async () => {
  assert.equal(await verifyMobileToken("not-a-token"), null);
  assert.equal(await verifyMobileToken(""), null);
});

test("bearerFrom reads only a Bearer header", () => {
  assert.equal(bearerFrom("Bearer abc.def"), "abc.def");
  assert.equal(bearerFrom("bearer abc"), "abc");
  assert.equal(bearerFrom("Basic abc"), null);
  assert.equal(bearerFrom(null), null);
  assert.equal(bearerFrom("Bearer"), null);
});
