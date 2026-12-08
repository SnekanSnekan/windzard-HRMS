/**
 * The admin "Switch user" menu, against a running server.
 *
 *   node tests/auth/verify-switch-user.mjs --base-url http://127.0.0.1:3100 \
 *     --server-db "mongodb://127.0.0.1:27017/windzard_switch_test"
 *
 * Creates and deletes its own users, so it refuses anything but a local
 * database — and that must be the one the server under test is using.
 */
import bcrypt from "bcryptjs";
import mongoose from "mongoose";

import { Client } from "./lib/http.mjs";
import { assertSafeForTiers } from "./lib/preflight.mjs";

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : fallback;
};
const baseUrl = arg("base-url", "http://127.0.0.1:3100");
const serverDb = arg("server-db", process.env.BASELINE_SERVER_MONGO_URL);
if (!serverDb) throw new Error("--server-db is required");
assertSafeForTiers({ tiers: ["write", "lifecycle"], mongoUrl: serverDb });

let failures = 0;
const check = (title, passed, detail) => {
  if (!passed) failures += 1;
  console.log(`${passed ? "PASS" : "FAIL"}  ${title}${passed || detail === undefined ? "" : `  → ${JSON.stringify(detail)}`}`);
};

await mongoose.connect(serverDb);
const oid = (id) => new mongoose.Types.ObjectId(id);
const users = mongoose.connection.db.collection("users");
const log = mongoose.connection.db.collection("accountswitches");
const password = "Verify@12345";
const hash = await bcrypt.hash(password, 10);
const stamp = Date.now();
const created = [];
const make = async (tag, userType, isActive = true) => {
  const email = `switch.${stamp}.${tag}@windzard.test`;
  const { insertedId } = await users.insertOne({
    firstName: "Switch", lastName: tag, email, password: hash, userType, role: "employee",
    isActive, userCode: `SW${stamp}${tag}`, mobileNumber: `${stamp}${tag}`,
  });
  const user = { id: String(insertedId), email };
  created.push(user);
  return user;
};

let ip = 20;
const PATH = "/api/users/accounts";
const signedIn = async (user) => {
  const c = new Client(baseUrl, { ip: `198.51.100.${ip++}` });
  const r = await c.request("POST", "/api/users/login", { body: { email: user.email, password } });
  if (r.status !== 200) throw new Error(`login ${user.email}: ${r.status}`);
  return c;
};
const swap = (c, id) => c.request("POST", PATH, { body: { id } });
const whoami = async (c) => (await c.request("GET", "/api/users/currentuser")).json?.data?._id;

try {
  const admin = await make("admin", "employer");
  const admin2 = await make("admin2", "employer");
  const emp = await make("emp", "employee");
  const emp2 = await make("emp2", "employee");
  const off = await make("off", "employee", false);

  const anon = new Client(baseUrl, { ip: "198.51.100.10" });
  check("anonymous cannot list", (await anon.request("GET", PATH)).status === 401);
  check("anonymous cannot switch", (await swap(anon, admin.id)).status === 401);

  const plain = await signedIn(emp);
  const none = await plain.request("GET", PATH);
  check("an employee gets no list", none.status === 200 && none.json.data === null, none.json);
  check("an employee cannot become an admin", (await swap(plain, admin.id)).status === 403);
  check("an employee cannot become another employee", (await swap(plain, emp2.id)).status === 403);
  check("and is still themselves", (await whoami(plain)) === emp.id);

  const c = await signedIn(admin);
  const list = (await c.request("GET", PATH)).json.data;
  check("an admin sees the active accounts", [admin, admin2, emp, emp2].every((u) => list.users.some((row) => row._id === u.id)));
  check("inactive accounts are left out", !list.users.some((row) => row._id === off.id));
  check("the list carries no password", !JSON.stringify(list).includes("$2"));
  check("an inactive account cannot be opened", (await swap(c, off.id)).status === 404);
  check("a malformed id is refused", (await swap(c, { $ne: null })).status === 400);

  check("admin → employee needs no password", (await swap(c, emp.id)).status === 200 && (await whoami(c)) === emp.id);
  check("the open account has only employee rights", (await c.request("DELETE", `/api/users/${emp2.id}`)).status === 403);
  check("employee → another employee", (await swap(c, emp2.id)).status === 200 && (await whoami(c)) === emp2.id);
  check("back to the admin", (await swap(c, admin.id)).status === 200 && (await whoami(c)) === admin.id);

  const rows = await log.find({ actor: oid(admin.id) }).sort({ _id: 1 }).toArray();
  check("every switch is recorded against the admin", rows.map((r) => `${r.from}>${r.to}`).join() ===
    [`${admin.id}>${emp.id}`, `${emp.id}>${emp2.id}`, `${emp2.id}>${admin.id}`].join(), rows);

  const demoted = await signedIn(admin2);
  await swap(demoted, emp.id);
  await users.updateOne({ _id: oid(admin2.id) }, { $set: { userType: "employee" } });
  check("a demoted admin cannot keep switching", [401, 403].includes((await swap(demoted, admin.id)).status));

  await swap(c, emp.id);
  await c.request("POST", "/api/users/logout", { body: {} });
  check("logout from a switched account ends everything", (await swap(c, admin.id)).status === 401);
} finally {
  await users.deleteMany({ email: { $in: created.map((user) => user.email) } });
  await log.deleteMany({ actor: { $in: created.map((user) => oid(user.id)) } });
  await mongoose.disconnect();
}
console.log(failures ? `\n${failures} FAILED` : "\nall passed");
process.exit(failures ? 1 : 0);
