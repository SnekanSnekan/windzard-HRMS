/**
 * A wrong password must not be logged as an application error.
 *
 *   node --import ./tests/auth/lib/alias-hook.mjs --test tests/auth/auth-logger.test.mjs
 *
 * Offline: the logger is deliberately free of imports, so it loads without
 * next-auth, Mongoose or bcrypt. The errors below are built by shape, exactly
 * as @auth/core builds them (`type` from AuthError, `code` from the subclass in
 * src/server/auth/credentials.ts) — checked against that file at the bottom.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test, { describe, beforeEach, afterEach } from "node:test";

import { REFUSAL_CODES, logAuthError } from "@/server/auth/auth-logger.ts";

/** A CredentialsSignin as Auth.js hands it to logger.error. */
const refusal = (code) => {
  const error = new Error("Read more at https://errors.authjs.dev#credentialssignin");
  error.name = "CredentialsSignin";
  error.type = "CredentialsSignin";
  error.code = code;
  return error;
};

let seen;
const real = { info: console.info, warn: console.warn, error: console.error };

beforeEach(() => {
  seen = { info: [], warn: [], error: [] };
  console.info = (...args) => seen.info.push(args);
  console.warn = (...args) => seen.warn.push(args);
  console.error = (...args) => seen.error.push(args);
});

afterEach(() => Object.assign(console, real));

describe("an ordinary refusal", () => {
  test("a wrong password never reaches console.error", () => {
    logAuthError(refusal("invalid_credentials"));
    assert.deepEqual(seen.error, [], "nothing may be logged at error level");
    assert.equal(seen.info.length, 1);
  });

  /*
   * Quiet, not silent: the attempt has to stay countable in the log. What is
   * dropped is the stack, which only ever pointed at this app's own by-design
   * throw.
   */
  test("it still prints one line naming the code", () => {
    logAuthError(refusal("invalid_credentials"));
    const line = seen.info[0].join(" ");
    assert.match(line, /invalid_credentials/);
    assert.ok(!line.includes("at authorizeCredentials"), "no stack");
  });

  test("a malformed body is just as quiet", () => {
    logAuthError(refusal("invalid_request"));
    assert.deepEqual(seen.error, []);
    assert.equal(seen.info.length, 1);
  });
});

describe("a refusal worth seeing", () => {
  for (const code of ["inactive_account", "rate_limited"]) {
    test(`${code} is a warning, not an error`, () => {
      logAuthError(refusal(code));
      assert.deepEqual(seen.error, [], `${code} is expected, so not an error`);
      assert.equal(seen.warn.length, 1);
      assert.match(seen.warn[0].join(" "), new RegExp(code));
    });
  }
});

describe("anything else stays loud", () => {
  test("a real error keeps the full object", () => {
    const boom = new Error("connect ECONNREFUSED 127.0.0.1:27017");
    logAuthError(boom);
    assert.equal(seen.error.length, 1);
    assert.ok(seen.error[0].includes(boom), "the error object itself is logged, stack and all");
    assert.deepEqual(seen.info, []);
  });

  /* A failure mode nobody has seen before must not be swallowed. */
  test("an unrecognised CredentialsSignin code is an error", () => {
    logAuthError(refusal("something_new"));
    assert.equal(seen.error.length, 1);
  });

  test("a CredentialsSignin with no code at all is an error", () => {
    const error = new Error("x");
    error.type = "CredentialsSignin";
    logAuthError(error);
    assert.equal(seen.error.length, 1);
  });
});

describe("the wrapping signIn() adds", () => {
  /*
   * `signIn` wraps a provider error and `cause` is often `{ err, provider }` —
   * an object, not an Error. The login route walks the same chain
   * (signInFailure), so the two cannot disagree about what was refused.
   */
  test("a refusal nested under cause.err is found", () => {
    const outer = new Error("CallbackRouteError");
    outer.type = "CallbackRouteError";
    outer.cause = { err: refusal("invalid_credentials"), provider: "credentials" };
    logAuthError(outer);
    assert.deepEqual(seen.error, []);
    assert.equal(seen.info.length, 1);
  });

  test("a cycle cannot hang the walk", () => {
    const a = new Error("a");
    const b = new Error("b");
    a.cause = b;
    b.cause = a;
    logAuthError(a);
    assert.equal(seen.error.length, 1);
  });
});

describe("the allow-list matches what authorize throws", () => {
  /*
   * The shape check is only honest while this list is the real set of codes.
   * credentials.ts declares them as `code = "…"` class fields.
   */
  test("every code in credentials.ts is accounted for", () => {
    const source = readFileSync(new URL("../../src/server/auth/credentials.ts", import.meta.url), "utf8");
    const declared = [...source.matchAll(/^\s*code = "([a-z_]+)";/gm)].map((match) => match[1]);
    assert.ok(declared.length > 0, "no code fields found — did credentials.ts change shape?");
    assert.deepEqual([...declared].sort(), [...REFUSAL_CODES].sort());
  });
});
