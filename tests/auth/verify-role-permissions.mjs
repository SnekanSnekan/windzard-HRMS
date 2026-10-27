/**
 * Row-level enforcement of the four role permissions, end to end.
 *
 *   node --import ./tests/auth/lib/alias-hook.mjs tests/auth/verify-role-permissions.mjs \
 *     --base-url http://127.0.0.1:3305 --db hrms_work_new
 *
 * Needs the server running against a LOCAL disposable database. The proxy half
 * of these rules is a unit test (tests/auth/role-permissions.test.mjs); this
 * covers the half that only a real row can show: that "own record only" is
 * decided by the STORED owner and not by anything in the request, and that a
 * refused attempt writes nothing.
 *
 * Every fixture row is created by this run against the two seeded employee
 * accounts and removed at the end. Nothing seeded is deleted.
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MongoClient } from "mongodb";

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : fallback;
};

const BASE = arg("base-url", "http://127.0.0.1:3305");
const DB = arg("db", "hrms_work_new");
const SECRETS = JSON.parse(
  readFileSync(
    "C:/Users/SNEKAN~1/AppData/Local/Temp/claude/c--Users-Snekan-D-Documents-GitHub-Windzard-hrms/7c97e21c-baa6-48f6-b544-00da1cde89c2/scratchpad/local-secrets.json",
    "utf8"
  )
);

/* ---- safety: local disposable targets only ---- */
if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(BASE)) throw new Error(`refusing a non-local base url: ${BASE}`);
if (!/^hrms_work_/.test(DB)) throw new Error(`refusing a database that is not a disposable working copy: ${DB}`);

const OWNER = { email: "employee@demo.com", password: SECRETS.SEED_EMPLOYEE_PASSWORD };
/** A second employee, so "someone else's row" is a real row owned by a real person. */
const OTHER_EMAIL = "priya.raman@windzard.test";

const results = [];
const check = (name, condition, detail) => {
  results.push({ name, pass: Boolean(condition), detail });
  console.log(`${condition ? "PASS" : "FAIL"}  ${name}\n      ${detail}`);
};

async function call(method, path, { body, cookie } = {}) {
  const url = BASE + path;
  if (url.includes("/api/files")) throw new Error("GUARD: held storage endpoint");
  const res = await fetch(url, {
    method,
    redirect: "manual",
    signal: AbortSignal.timeout(120_000),
    headers: { ...(cookie ? { cookie } : {}), ...(body !== undefined ? { "content-type": "application/json" } : {}) },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const raw = await res.text();
  let parsed = null;
  try { parsed = JSON.parse(raw); } catch { /* non-JSON */ }
  return { status: res.status, body: parsed, setCookie: res.headers.getSetCookie?.() ?? [] };
}

const signIn = async (email, password) => {
  const r = await call("POST", "/api/users/login", { body: { email, password } });
  if (r.status !== 200) throw new Error(`sign-in failed for ${email}: ${r.status}`);
  return r.setCookie.map((c) => c.split(";")[0]).join("; ");
};

const mongo = new MongoClient(`mongodb://127.0.0.1:27017/?directConnection=true`);
await mongo.connect();
const db = mongo.db(DB);
const exists = async (collection, id) => Boolean(await db.collection(collection).findOne({ _id: id }));
const { ObjectId } = await import("mongodb");
const oid = (id) => new ObjectId(String(id));

const created = { leaverequests: [], paysliprequests: [], saletasks: [], lettersnapshots: [] };

try {
  const admin = await signIn(OWNER.email === "admin@demo.com" ? "x" : "admin@demo.com", SECRETS.SEED_ADMIN_PASSWORD);
  const owner = await signIn(OWNER.email, SECRETS.SEED_EMPLOYEE_PASSWORD);

  const ownerId = String((await db.collection("users").findOne({ email: OWNER.email }))._id);
  const otherId = String((await db.collection("users").findOne({ email: OTHER_EMAIL }))._id);
  const saleStatusId = String((await db.collection("salestatuses").findOne({}))._id);
  const clientId = String((await db.collection("clients").findOne({}))._id);

  /* ---------------------------------------------------------------- *
   * A. anonymous is refused everywhere
   * ---------------------------------------------------------------- */
  const anon = {
    salesTaskPut: await call("PUT", "/api/sales-tasks", { body: { _id: ownerId, remarks: "x" } }),
    snapshot: await call("POST", "/api/letter-snapshots", { body: {} }),
    leaveDelete: await call("DELETE", `/api/leave-requests/${ownerId}`),
    payslipDelete: await call("DELETE", `/api/payslip-requests/${ownerId}`),
  };
  check(
    "anonymous is refused on all four operations",
    Object.values(anon).every((r) => r.status === 401),
    Object.entries(anon).map(([k, r]) => `${k}=${r.status}`).join(", ")
  );

  /* ---------------------------------------------------------------- *
   * B. DELETE /api/leave-requests/{id}
   * ---------------------------------------------------------------- */
  const mkLeave = async (forUserId, cookie) => {
    const r = await call("POST", "/api/leave-requests", {
      cookie,
      body: { requestedBy: forUserId, startDate: "2026-12-10", endDate: "2026-12-11", reason: "ZZ role-perm" },
    });
    const id = r.body?.data?._id;
    created.leaverequests.push(id);
    return id;
  };

  const ownLeave = await mkLeave(ownerId, owner);
  const otherLeave = await mkLeave(otherId, admin);

  const delOther = await call("DELETE", `/api/leave-requests/${otherLeave}`, { cookie: owner });
  const otherLeaveSurvived = await exists("leaverequests", oid(otherLeave));
  check(
    "employee deleting ANOTHER employee's leave request is refused, and nothing is written",
    delOther.status === 403 && otherLeaveSurvived,
    `status=${delOther.status} "${delOther.body?.message}", row still present=${otherLeaveSurvived}`
  );

  const delOwn = await call("DELETE", `/api/leave-requests/${ownLeave}`, { cookie: owner });
  const ownLeaveGone = !(await exists("leaverequests", oid(ownLeave)));
  check(
    "employee deleting their OWN leave request succeeds",
    delOwn.status === 200 && ownLeaveGone,
    `status=${delOwn.status} "${delOwn.body?.message}", row removed=${ownLeaveGone}`
  );

  const delAsAdmin = await call("DELETE", `/api/leave-requests/${otherLeave}`, { cookie: admin });
  check(
    "admin may delete any leave request",
    delAsAdmin.status === 200,
    `status=${delAsAdmin.status} "${delAsAdmin.body?.message}"`
  );

  /* ---------------------------------------------------------------- *
   * C. DELETE /api/payslip-requests/{id}
   * ---------------------------------------------------------------- */
  const mkPayslip = async (forUserId, cookie) => {
    const r = await call("POST", "/api/payslip-requests", {
      cookie,
      body: { requestedBy: forUserId, payslipPeriod: "2026-11", remarks: "ZZ role-perm" },
    });
    const id = r.body?.data?._id;
    created.paysliprequests.push(id);
    return id;
  };

  const ownPayslip = await mkPayslip(ownerId, owner);
  const otherPayslip = await mkPayslip(otherId, admin);

  const pDelOther = await call("DELETE", `/api/payslip-requests/${otherPayslip}`, { cookie: owner });
  const otherPayslipSurvived = await exists("paysliprequests", oid(otherPayslip));
  check(
    "employee deleting ANOTHER employee's payslip request is refused, and nothing is written",
    pDelOther.status === 403 && otherPayslipSurvived,
    `status=${pDelOther.status} "${pDelOther.body?.message}", row still present=${otherPayslipSurvived}`
  );

  const pDelOwn = await call("DELETE", `/api/payslip-requests/${ownPayslip}`, { cookie: owner });
  const ownPayslipGone = !(await exists("paysliprequests", oid(ownPayslip)));
  check(
    "employee deleting their OWN payslip request succeeds",
    pDelOwn.status === 200 && ownPayslipGone,
    `status=${pDelOwn.status} "${pDelOwn.body?.message}", row removed=${ownPayslipGone}`
  );

  await call("DELETE", `/api/payslip-requests/${otherPayslip}`, { cookie: admin });

  /* ---------------------------------------------------------------- *
   * D. ownership cannot be forged from the request body
   * ---------------------------------------------------------------- */
  const forged = await call("POST", "/api/leave-requests", {
    cookie: owner,
    body: { requestedBy: otherId, startDate: "2026-12-12", endDate: "2026-12-13", reason: "ZZ forged owner" },
  });
  const forgedId = forged.body?.data?._id;
  created.leaverequests.push(forgedId);
  const forgedRow = await db.collection("leaverequests").findOne({ _id: oid(forgedId) });
  check(
    "a body-supplied owner id cannot make a row belong to someone else",
    String(forgedRow?.requestedBy) === ownerId,
    `requested requestedBy=${otherId}, stored requestedBy=${String(forgedRow?.requestedBy)} (the session's own id)`
  );
  await call("DELETE", `/api/leave-requests/${forgedId}`, { cookie: admin });

  /* ---------------------------------------------------------------- *
   * E. PUT /api/sales-tasks
   * ---------------------------------------------------------------- */
  const mkSalesTask = async (assignedTo) => {
    const r = await call("POST", "/api/sales-tasks", {
      cookie: admin,
      body: { date: "2026-12-10", remarks: "ZZ role-perm sales", assignedTo, salesStatus: saleStatusId, client: clientId },
    });
    const id = r.body?.data?._id;
    created.saletasks.push(id);
    return id;
  };

  const ownTask = await mkSalesTask(ownerId);
  const otherTask = await mkSalesTask(otherId);

  const putOther = await call("PUT", "/api/sales-tasks", { cookie: owner, body: { _id: otherTask, remarks: "ZZ hijack" } });
  const otherTaskRow = await db.collection("saletasks").findOne({ _id: oid(otherTask) });
  check(
    "employee updating ANOTHER employee's sales task is refused, and nothing is written",
    putOther.status === 403 && otherTaskRow?.remarks === "ZZ role-perm sales",
    `status=${putOther.status} "${putOther.body?.message}", stored remarks unchanged="${otherTaskRow?.remarks}"`
  );

  const putOwn = await call("PUT", "/api/sales-tasks", { cookie: owner, body: { _id: ownTask, remarks: "ZZ updated by assignee" } });
  const ownTaskRow = await db.collection("saletasks").findOne({ _id: oid(ownTask) });
  check(
    "employee updating their OWN assigned sales task succeeds",
    putOwn.status === 200 && ownTaskRow?.remarks === "ZZ updated by assignee",
    `status=${putOwn.status}, stored remarks="${ownTaskRow?.remarks}"`
  );

  const reassign = await call("PUT", "/api/sales-tasks", {
    cookie: owner,
    body: { _id: ownTask, remarks: "ZZ keep", assignedTo: otherId, assignedBy: otherId },
  });
  const afterReassign = await db.collection("saletasks").findOne({ _id: oid(ownTask) });
  check(
    "employee cannot reassign their own sales task (privileged fields stripped)",
    reassign.status === 200 && String(afterReassign?.assignedTo) === ownerId,
    `status=${reassign.status}, assignedTo still ${String(afterReassign?.assignedTo)} (attempted ${otherId}), remarks="${afterReassign?.remarks}"`
  );

  const adminPut = await call("PUT", "/api/sales-tasks", { cookie: admin, body: { _id: otherTask, remarks: "ZZ admin edit" } });
  check(
    "admin may update any sales task",
    adminPut.status === 200,
    `status=${adminPut.status}`
  );

  /* ---------------------------------------------------------------- *
   * F. POST /api/letter-snapshots
   * ---------------------------------------------------------------- */
  const snapshotBody = {
    templateKey: "internship-joining",
    templateVersion: 1,
    record: ownerId,
    recordModel: "User",
    title: "ZZ role-perm",
    body: ["ZZ role-perm"],
    issuedOn: "2026-12-10",
  };
  const before = await db.collection("lettersnapshots").countDocuments();
  const snapEmployee = await call("POST", "/api/letter-snapshots", { cookie: owner, body: snapshotBody });
  const afterEmployee = await db.collection("lettersnapshots").countDocuments();
  check(
    "employee creating a letter snapshot is refused, and nothing is written",
    snapEmployee.status === 403 && afterEmployee === before,
    `status=${snapEmployee.status} "${snapEmployee.body?.message}", rows ${before} -> ${afterEmployee}`
  );

  const snapAdmin = await call("POST", "/api/letter-snapshots", { cookie: admin, body: snapshotBody });
  if (snapAdmin.body?.data?._id) created.lettersnapshots.push(snapAdmin.body.data._id);
  check(
    "admin may create a letter snapshot",
    snapAdmin.status === 200,
    `status=${snapAdmin.status} "${snapAdmin.body?.message}"`
  );

  const snapRead = await call("GET", `/api/letter-snapshots?record=${ownerId}`, { cookie: owner });
  check(
    "an employee may still READ letter snapshots (GET unchanged)",
    snapRead.status === 200,
    `status=${snapRead.status}`
  );
} finally {
  /* remove only what this run created */
  const removed = [];
  for (const [collection, ids] of Object.entries(created)) {
    const live = ids.filter(Boolean).map(oid);
    if (!live.length) continue;
    const r = await db.collection(collection).deleteMany({ _id: { $in: live } });
    removed.push(`${collection} ${r.deletedCount}`);
  }
  console.log(`\ncleanup: ${removed.join(", ") || "nothing"}`);
  await mongo.close();
}

const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
if (failed.length) {
  for (const f of failed) console.log(`  FAILED: ${f.name} — ${f.detail}`);
  process.exit(1);
}
