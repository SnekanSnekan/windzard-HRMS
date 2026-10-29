/**
 * The login page must not hand out credentials.
 *
 *   node --test tests/auth/login-no-demo-credentials.test.mjs
 *
 * Offline: it reads the source files. No database, no network, no bundler.
 *
 * A source-level guard, not a rendering test — deliberately, because what has
 * to be true is that the strings are not in the file at all.
 *
 * The page used to carry a "Use Demo Account" button, ungated, in production
 * builds as much as demo ones. It filled the form with admin@demo.com /
 * Admin@123, and `scripts/seed.mjs` creates that exact pair as a real
 * administrator (userCode SEED0001, userType "employer"). On any seeded
 * deployment the login page therefore published working admin credentials to
 * every visitor.
 *
 * Demo mode itself is not what this guards: `isDemoMode` may still be read,
 * and a demo build still accepts those accounts when somebody types them.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test, { describe } from "node:test";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

/** Everything a visitor can see before signing in. */
const PUBLIC_AUTH_SOURCES = [
  "src/features/auth/login-form.tsx",
  "src/features/auth/login-layout.tsx",
  "src/features/auth/auth-layout.tsx",
  "src/features/auth/register-form.tsx",
  "src/app/login/page.tsx",
];

describe("no credential reaches a public auth screen", () => {
  const withoutComments = (source) => source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");

  /*
   * The password is checked against the WHOLE file, comments included.
   *
   * A dev build does not minify, so comment text is served to the browser
   * verbatim: a chunk scan of the running dev server found the seeded
   * password in this very module - inside the comment that recorded the
   * fix. A production build strips comments, but a password nobody should
   * have does not belong in a file that is shipped at all.
   *
   * The addresses are checked against the code only. They are not
   * credentials, they are what the seeded users are called, and the
   * explanation has to be able to say what was removed.
   */
  for (const path of PUBLIC_AUTH_SOURCES) {
    test(`${path} carries no seeded password, in code or in a comment`, () => {
      const whole = read(path);
      for (const secret of ["Admin@123", "Employee@123"]) {
        assert.ok(!whole.includes(secret), `${path} must not contain ${secret}`);
      }
    });

    test(`${path} renders no seeded address`, () => {
      const code = withoutComments(read(path));
      for (const secret of ["admin@demo.com", "employee@demo.com"]) {
        assert.ok(!code.includes(secret), `${path} must not contain ${secret}`);
      }
    });
  }

  /*
   * `demoAccounts` is the array that holds the passwords. Importing it into a
   * page a visitor can open is how the credentials got on screen, and it is
   * the one import that cannot be there whatever the markup does with it.
   */
  test("no public auth screen imports the account list", () => {
    for (const path of PUBLIC_AUTH_SOURCES) {
      assert.ok(!/\bdemoAccounts\b/.test(withoutComments(read(path))), `${path} must not import demoAccounts`);
    }
  });

  /* The comment that replaced it names the button, so strip comments here too. */
  test("the button itself is gone, by its own label", () => {
    assert.ok(!withoutComments(read("src/features/auth/login-form.tsx")).includes("Use Demo Account"));
  });
});

describe("the fix is only about the login page", () => {
  /*
   * The accounts are still defined, and `findDemoAccount` still works: a demo
   * build (NEXT_PUBLIC_DASHBOARD_DEMO=true) signs in with them when they are
   * typed. Deleting them was not the ask, and `src/mocks/` is built on them.
   */
  test("demo mode is untouched", () => {
    const demo = read("src/lib/demo.ts");
    assert.match(demo, /export const demoAccounts/);
    assert.match(demo, /NEXT_PUBLIC_DASHBOARD_DEMO === "true"/);
    assert.match(read("src/features/auth/login-form.tsx"), /isDemoMode/, "the demo sign-in path stays");
  });

  /*
   * The accounts keep their email, label and user; what left is the plaintext
   * `password` field. It was compared only inside findDemoAccount, under
   * isDemoMode, where everything is mock data — and it was public in the
   * bundle, so it secured nothing while it was there.
   */
  test("the accounts carry no password field at all", () => {
    const demo = read("src/lib/demo.ts");
    /*
     * demo.ts is reached from the root layout, so whatever it holds is in the
     * chunk /login loads. The addresses may stay — the mock users are keyed on
     * them and an address is not a credential — but no password may.
     */
    for (const secret of ["Admin@123", "Employee@123"]) {
      assert.ok(!demo.includes(secret), `src/lib/demo.ts must not contain ${secret}`);
    }
    assert.ok(!/^\s*password:/m.test(demo), "a password field is back on DemoAccount");
    assert.match(demo, /export function findDemoAccount\(email: string\)/, "the lookup takes the email alone");
  });
});
