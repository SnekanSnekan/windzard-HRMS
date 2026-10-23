/**
 * Identity, role and revocation verification against a running server.
 *
 *   node tests/auth/verify-identity.mjs --base-url http://127.0.0.1:3100 \
 *     --server-db "mongodb://127.0.0.1:27017/windzard_auth_baseline"
 *
 * This covers what the 63-case baseline cannot: the cases that need a user's
 * state CHANGED mid-session (the `lifecycle` tier) and the ones that create
 * rows (the `write` tier). It therefore mutates data and refuses to run against
 * anything but a local disposable database.
 *
 * It creates its own throwaway users rather than mutating the seeded
 * admin@demo.com / employee@demo.com, so the baseline fixtures stay intact and
 * the 63-case capture can still be re-run afterwards.
 *
 * Case ordering is deliberate: the rate-limit case runs LAST, on a dedicated
 * account, because the limiter is in-memory with a 15-minute window and would
 * otherwise starve the logins the earlier cases need.
 */

import { Client, anonymous } from "./lib/http.mjs";
import { assertSafeForTiers } from "./lib/preflight.mjs";
import { FIXTURE_ACCOUNTS } from "./cases.mjs";

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : fallback;
}

const baseUrl = arg("base-url", "http://127.0.0.1:3100");
const serverDb = arg("server-db", process.env.BASELINE_SERVER_MONGO_URL);

// mutating tiers: refuses unless the server's database is local
assertSafeForTiers({ tiers: ["write", "lifecycle"], ...(serverDb ? { mongoUrl: serverDb } : {}) });

const results = [];
let ipCounter = 0;
const freshIp = () => `198.51.100.${(ipCounter++ % 200) + 20}`;

function check(id, title, passed, detail = "") {
  results.push({ id, title, passed, detail });
  console.log(`${passed ? "PASS" : "FAIL"}  ${id.padEnd(5)} ${title}${detail ? `\n           ${detail}` : ""}`);
}

const stamp = Date.now();
const pwd = "Verify@12345";

async function adminClient() {
  const c = new Client(baseUrl, { ip: freshIp() });
  const r = await c.login(FIXTURE_ACCOUNTS.admin.email, FIXTURE_ACCOUNTS.admin.password);
  if (r.status !== 200) throw new Error(`cannot sign in as admin: ${r.status} ${JSON.stringify(r.json)}`);
  return c;
}

/** Creates a user through the admin API and returns its record. */
async function createUser(admin, overrides) {
  const body = { email: `v${stamp}.${overrides.tag}@windzard.test`, password: pwd, firstName: "Verify", lastName: overrides.tag, ...overrides.fields };
  const created = await admin.post("/api/users/register", body);
  if (created.status !== 200) throw new Error(`createUser(${overrides.tag}) → ${created.status} ${JSON.stringify(created.json)}`);
  // the create response carries no record, so read it back from the list
  const list = await admin.get(`/api/users/allusers?q=${encodeURIComponent(body.email)}`);
  const found = (list.json?.data ?? []).find((u) => u.email === body.email);
  if (!found) throw new Error(`createUser(${overrides.tag}): created but not found in the list`);
  return { ...found, email: body.email, password: pwd };
}

const admin = await adminClient();

/* ---------------------------------------------------------------- *
 * Credential errors — the §6.4 message mapping, end to end
 * ---------------------------------------------------------------- */

{
  /*
   * A freshly created account, not the shared probe one.
   *
   * The limiter counts 5 failures per account in a 15-minute in-memory window,
   * so pointing a wrong-password case at a fixed account makes the script
   * non-idempotent: a second run inside the window answers 429 instead of 401
   * and "fails" for a reason that has nothing to do with the code. Every
   * negative case here gets its own account.
   */
  const target = await createUser(admin, { tag: "wrongpassword", fields: {} });
  const c = anonymous(baseUrl, freshIp());
  const r = await c.login(target.email, "WrongPassword!1");
  check("V1", "wrong password → 401 'Invalid email or password'",
    r.status === 401 && r.json?.message === "Invalid email or password",
    `got ${r.status} ${JSON.stringify(r.json?.message)}`);
}

{
  const c = anonymous(baseUrl, freshIp());
  const r = await c.login(`no-such-user-${stamp}@windzard.test`, "WrongPassword!1");
  check("V2", "unknown email → identical 401 (no account enumeration)",
    r.status === 401 && r.json?.message === "Invalid email or password",
    `got ${r.status} ${JSON.stringify(r.json?.message)}`);
}

/* ---------------------------------------------------------------- *
 * Inactive accounts cannot sign in, and self sign-up lands inactive
 * ---------------------------------------------------------------- */

const selfSignup = `v${stamp}.selfsignup@windzard.test`;
{
  const c = anonymous(baseUrl, freshIp());
  const r = await c.post("/api/users/register", { name: "Self Signup", email: selfSignup, password: pwd, confirmPassword: pwd });
  check("V3", "anonymous self sign-up is accepted and left inactive",
    r.status === 200 && /activate/i.test(r.json?.message ?? ""),
    `got ${r.status} ${JSON.stringify(r.json?.message)}`);
}

{
  const c = anonymous(baseUrl, freshIp());
  const r = await c.login(selfSignup, pwd);
  check("V4", "inactive account with the CORRECT password → 403, exact wording",
    r.status === 403 && r.json?.message === "User is inactive , please contact admin",
    `got ${r.status} ${JSON.stringify(r.json?.message)}`);
}

/* ---------------------------------------------------------------- *
 * The unsafe admin default
 * ---------------------------------------------------------------- */

{
  // admin creates a user and simply does not mention userType
  const user = await createUser(admin, { tag: "nodefault", fields: {} });
  const notAdmin = user.userType !== "employer" && user.isAdmin !== true;
  check("V5", "admin-created user with no userType is NOT an admin",
    notAdmin, `userType=${JSON.stringify(user.userType)} isAdmin=${JSON.stringify(user.isAdmin)}`);

  // and it must not be able to reach an admin-only route
  const c = new Client(baseUrl, { ip: freshIp() });
  const login = await c.login(user.email, user.password);
  if (login.status === 200) {
    const denied = await c.post("/api/departments", { name: `v-${stamp}` });
    check("V6", "that user is refused by an admin-only route",
      denied.status === 403, `POST /api/departments → ${denied.status}`);
  } else {
    check("V6", "that user is refused by an admin-only route", false, `could not sign in: ${login.status}`);
  }
}

{
  const user = await createUser(admin, { tag: "explicitadmin", fields: { userType: "employer" } });
  check("V7", "admin can still deliberately create an admin",
    user.userType === "employer", `userType=${JSON.stringify(user.userType)}`);
}

/* ---------------------------------------------------------------- *
 * Supabase file authorization, decided from the NextAuth identity
 * ---------------------------------------------------------------- */

const employee = new Client(baseUrl, { ip: freshIp() });
{
  const r = await employee.login(FIXTURE_ACCOUNTS.employee.email, FIXTURE_ACCOUNTS.employee.password);
  if (r.status !== 200) throw new Error(`cannot sign in as employee: ${r.status}`);
}

const me = await employee.get("/api/users/currentuser");
const employeeId = me.json?.data?._id;
const otherId = (await admin.get("/api/users/allusers")).json?.data?.find((u) => u._id !== employeeId)?._id;

const key = (module, owner) => `${module}/${owner}/2026/10/11111111-1111-4111-8111-111111111111-f.pdf`;

/*
 * NOTE on what is and is not provable over HTTP here.
 *
 * /api/files/sign deliberately answers a FORBIDDEN key and an UNSIGNABLE one
 * identically — both `null` — so the endpoint cannot be used to probe for
 * files. A signed URL for an object that is not in the bucket is also null. So
 * an HTTP probe can prove "no URL was handed out", but it cannot distinguish
 * "denied" from "permitted but absent".
 *
 * The read/upload/delete matrix is therefore asserted directly, as a unit test,
 * in tests/auth/file-acl.test.mjs (9 modules × 4 roles). What is checked here
 * is the part only HTTP can show: that the NextAuth identity and role actually
 * reach the file routes.
 */

{
  const r = await employee.post("/api/files/sign", {
    keys: [key("user-documents", otherId), key("job-applications", otherId), key("payslips", otherId)],
  });
  const urls = r.json?.urls ?? {};
  const noneLeaked = Object.values(urls).length === 3 && Object.values(urls).every((v) => v === null);
  check("V8", "employee gets NO url for admin-only / other-owner keys",
    r.status === 200 && noneLeaked, `status ${r.status}, urls ${JSON.stringify(urls)}`);
}

{
  const r = await employee.post("/api/files/sign", { keys: [key("user-documents", employeeId)] });
  const value = r.json?.urls?.[key("user-documents", employeeId)];
  check("V9", "employee gets NO url for user-documents even under their OWN id",
    r.status === 200 && value === null, `status ${r.status}, url ${JSON.stringify(value)}`);
}

{
  // DELETE is the one file operation whose role decision is unambiguous over
  // HTTP: requireAdmin answers 403 before the storage layer is reached, so a
  // non-403 proves the admin identity arrived and a 403 proves the employee's did
  const victimKey = key("user-photos", employeeId);
  const asEmployee = await employee.delete(`/api/files/${victimKey}`);
  const asAdmin = await admin.delete(`/api/files/${victimKey}`);
  check("V10", "file DELETE is admin-only, decided from the NextAuth identity",
    asEmployee.status === 403 && asAdmin.status !== 403,
    `employee ${asEmployee.status}, admin ${asAdmin.status} (admin may 404/500 — anything but 403)`);
}

{
  const anon = anonymous(baseUrl, freshIp());
  const r = await anon.post("/api/files/sign", { keys: [key("user-photos", employeeId)] });
  check("V11", "anonymous cannot reach the signing endpoint at all",
    r.status === 401, `status ${r.status} ${JSON.stringify(r.json?.message)}`);
}

/* ---------------------------------------------------------------- *
 * Privilege escalation through self-service profile edit
 * ---------------------------------------------------------------- */

{
  const r = await employee.put("/api/users/register", {
    _id: employeeId, firstName: "Demo", userType: "employer", isAdmin: true, isActive: true,
  });
  const after = await admin.get(`/api/users/${employeeId}`);
  const stillEmployee = after.json?.data?.userType !== "employer" && after.json?.data?.isAdmin !== true;
  check("V12", "employee cannot escalate itself via PUT /api/users/register",
    r.status === 200 && stillEmployee,
    `put ${r.status}, userType now ${JSON.stringify(after.json?.data?.userType)}`);
}

/* ---------------------------------------------------------------- *
 * Revocation — the requirement that a stateless JWT does not give for free
 * ---------------------------------------------------------------- */

{
  const victim = await createUser(admin, { tag: "deactivate", fields: {} });
  const c = new Client(baseUrl, { ip: freshIp() });
  const login = await c.login(victim.email, victim.password);
  const before = await c.get("/api/users/currentuser");

  await admin.put("/api/users/register", { _id: victim._id, isActive: false });

  const after = await c.get("/api/users/currentuser");
  const tasks = await c.get("/api/tasks");
  check("V13", "DEACTIVATED mid-session → access revoked on every route",
    login.status === 200 && before.status === 200 && after.status === 401 && tasks.status === 401,
    `login ${login.status}, before ${before.status}, currentuser ${after.status}, tasks ${tasks.status}`);
}

{
  const victim = await createUser(admin, { tag: "deleted", fields: {} });
  const c = new Client(baseUrl, { ip: freshIp() });
  const login = await c.login(victim.email, victim.password);
  const before = await c.get("/api/tasks");

  const del = await admin.delete(`/api/users/${victim._id}`);

  const after = await c.get("/api/tasks");
  check("V14", "DELETED mid-session → access revoked on every route",
    login.status === 200 && before.status === 200 && del.status === 200 && after.status === 401,
    `login ${login.status}, before ${before.status}, delete ${del.status}, after ${after.status}`);
}

{
  const victim = await createUser(admin, { tag: "demote", fields: { userType: "employer" } });
  const c = new Client(baseUrl, { ip: freshIp() });
  const login = await c.login(victim.email, victim.password);
  const asAdmin = await c.get("/api/job-applications"); // admin-only read

  await admin.put("/api/users/register", { _id: victim._id, userType: "employee" });

  const afterDemote = await c.get("/api/job-applications");
  check("V15", "DEMOTED admin → employee loses admin routes without re-login",
    login.status === 200 && asAdmin.status === 200 && afterDemote.status === 403,
    `login ${login.status}, as admin ${asAdmin.status}, after demote ${afterDemote.status}`);
}

{
  const promoted = await createUser(admin, { tag: "promote", fields: {} });
  const c = new Client(baseUrl, { ip: freshIp() });
  const login = await c.login(promoted.email, promoted.password);
  const asEmployee = await c.get("/api/job-applications");

  await admin.put("/api/users/register", { _id: promoted._id, userType: "employer" });

  const afterPromote = await c.get("/api/job-applications");
  check("V16", "PROMOTED employee → admin gains admin routes without re-login",
    login.status === 200 && asEmployee.status === 403 && afterPromote.status === 200,
    `login ${login.status}, as employee ${asEmployee.status}, after promote ${afterPromote.status}`);
}

/* ---------------------------------------------------------------- *
 * Rate limiting — LAST, on its own account and IP
 * ---------------------------------------------------------------- */

let limitedResponse = null;
{
  const target = await createUser(admin, { tag: "ratelimit", fields: {} });
  const seen = [];
  // distinct IPs each attempt, so a 429 can only come from the ACCOUNT bucket
  for (let i = 0; i < 7; i += 1) {
    const c = anonymous(baseUrl, freshIp());
    const r = await c.login(target.email, "WrongPassword!1");
    seen.push(r.status);
    if (r.status === 429 && !limitedResponse) limitedResponse = r;
  }
  const firstFive = seen.slice(0, 5).every((s) => s === 401);
  const thenLimited = seen[5] === 429 && seen[6] === 429;
  check("V17", "6th failed login for one account → 429 (perAccount = 5)",
    firstFive && thenLimited, `statuses ${seen.join(",")}`);
}

{
  // asserted on the actual 429 from V17, not on a fresh request that would not
  // be limited — an earlier version of this check passed vacuously on a 401
  const retryAfter = limitedResponse?.headers.get("retry-after");
  check("V18", "that 429 carries the frozen message and a positive Retry-After",
    Boolean(limitedResponse) &&
      limitedResponse.json?.message === "Too many login attempts. Please try again later." &&
      Number(retryAfter) > 0,
    `message ${JSON.stringify(limitedResponse?.json?.message)}, Retry-After ${JSON.stringify(retryAfter)}`);
}

/* ---------------------------------------------------------------- *
 * The rate-limit counters must be SHARED, not per process
 * ---------------------------------------------------------------- */

{
  /*
   * V17 proves the limit fires; this proves it fires from shared state.
   *
   * The counters used to be an in-memory Map, which on Vercel gives every
   * serverless instance its own window and silently turns the 5-per-account
   * ceiling into 5 × instances. They now live in MongoDB, so the documents
   * V17's failures produced must be visible from outside the server process —
   * which is exactly what a second instance would also see.
   */
  const mongoose = (await import("mongoose")).default;
  await mongoose.connect(serverDb);
  const col = mongoose.connection.db.collection("ratelimits");
  const windows = await col.find({ _id: { $regex: "^login:" } }).limit(50).toArray();
  const indexes = await col.indexes();
  const hasTtl = indexes.some((i) => i.expireAfterSeconds === 0 && i.key?.resetAt === 1);
  const shaped = windows.every((w) => typeof w.count === "number" && w.resetAt instanceof Date);
  await mongoose.disconnect();

  check("V19", "login rate-limit windows are stored in MongoDB (shared across instances)",
    windows.length > 0 && shaped && hasTtl,
    `${windows.length} window doc(s), well-formed ${shaped}, TTL index ${hasTtl}`);
}

/* ---------------------------------------------------------------- */

const failed = results.filter((r) => !r.passed);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
if (failed.length) {
  console.log(`\nFAILED:`);
  for (const f of failed) console.log(`  ${f.id} ${f.title}\n    ${f.detail}`);
  process.exit(1);
}
console.log("all identity, role, file-ACL and revocation checks passed");
