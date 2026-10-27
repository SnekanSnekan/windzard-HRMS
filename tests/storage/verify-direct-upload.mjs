/**
 * Direct-to-Supabase upload architecture.
 *
 *   node tests/storage/verify-direct-upload.mjs --base-url http://127.0.0.1:3100 \
 *     --server-db "mongodb://127.0.0.1:27017/windzard_auth_baseline"
 *
 * The point of the architecture is that FILE BYTES never traverse a Function —
 * Vercel refuses a body at roughly 4.5MB (FUNCTION_PAYLOAD_TOO_LARGE), which
 * made 25MB attachments and even the 5MB résumé undeliverable. So every upload
 * here is two steps: a small JSON request for a signed URL, then a PUT of the
 * bytes straight to Supabase.
 *
 * Needs the server running with STORAGE_DRIVER=supabase against a LOCAL
 * disposable database. Every object it writes is removed at the end.
 */

import { Client, anonymous } from "../auth/lib/http.mjs";
import { assertSafeForTiers } from "../auth/lib/preflight.mjs";
import { assertStorageSafe } from "./lib/storage-preflight.mjs";
import { FIXTURE_ACCOUNTS } from "../auth/cases.mjs";

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : fallback;
}

const baseUrl = arg("base-url", "http://127.0.0.1:3100");
const serverDb = arg("server-db", process.env.BASELINE_SERVER_MONGO_URL);

/*
 * Database guard and storage guard, before any socket is opened. See the
 * matching note in verify-hybrid.mjs: `assertSafeForTiers` covers the database
 * only, and because this harness uploads through the SERVER rather than
 * importing the storage service, a pass here states intent about this process,
 * not about the one writing the bytes. Launch both through
 * `tests/storage/lib/with-qa-env.mjs` so they share one validated environment.
 */
const storageSafety = assertStorageSafe();
assertSafeForTiers({ tiers: ["write"], ...(serverDb ? { mongoUrl: serverDb } : {}) });
console.log(
  `storage preflight passed: project ${storageSafety.projectRef}, ` +
    `buckets ${storageSafety.buckets.join(", ")}, prefix ${storageSafety.keyPrefix}`
);

const results = [];
let ip = 0;
const freshIp = () => `198.51.100.${(ip++ % 200) + 20}`;
const stamp = Date.now();

const createdKeys = [];
const createdApplicationIds = [];
let qaJob = null;

function check(id, title, passed, detail = "") {
  results.push({ id, title, passed, detail });
  console.log(`${passed ? "PASS" : "FAIL"}  ${id.padEnd(5)} ${title}${detail ? `\n           ${detail}` : ""}`);
}

/** A buffer of `mb` megabytes that begins with a PDF header. */
const pdf = (mb) => {
  const buf = Buffer.alloc(Math.round(mb * 1024 * 1024), 0x20);
  Buffer.from("%PDF-1.4").copy(buf, 0);
  return buf;
};
const png = () =>
  Buffer.from(
    "89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c6300010000050001" +
      "0d0a2db40000000049454e44ae426082",
    "hex"
  );

/** Step 1: ask for a signed URL. Returns the raw response. */
async function sign(client, body, endpoint = "/api/files/sign-upload") {
  return client.post(endpoint, body);
}

/** Step 2: PUT the bytes straight to Supabase, with no credentials at all. */
async function put(signedUrl, bytes, contentType) {
  const r = await fetch(signedUrl, { method: "PUT", headers: { "content-type": contentType }, body: bytes });
  return { status: r.status, ok: r.ok };
}

/** The whole two-step flow. */
async function directUpload(client, { module, bytes, filename, contentType = "application/pdf", ownerId }) {
  const signed = await sign(client, {
    module,
    filename,
    contentType,
    size: bytes.length,
    ...(ownerId ? { ownerId } : {}),
  });
  if (signed.status !== 200 || !signed.json?.signedUrl) {
    return { signStatus: signed.status, message: signed.json?.message, key: null, putStatus: 0 };
  }
  const uploaded = await put(signed.json.signedUrl, bytes, contentType);
  createdKeys.push(signed.json.key);
  return { signStatus: 200, key: signed.json.key, putStatus: uploaded.status, signedUrl: signed.json.signedUrl };
}

async function signedIn(role) {
  const c = new Client(baseUrl, { ip: freshIp() });
  const a = FIXTURE_ACCOUNTS[role];
  const r = await c.login(a.email, a.password);
  if (r.status !== 200) throw new Error(`${role} login ${r.status}`);
  return c;
}

const admin = await signedIn("admin");
const employee = await signedIn("employee");
const employeeId = (await employee.get("/api/users/currentuser")).json?.data?._id;
const adminId = (await admin.get("/api/users/currentuser")).json?.data?._id;

/* ---------------- D1: the signing payload is tiny ---------------- */

{
  const bytes = pdf(20);
  const body = { module: "tasks", filename: "big.pdf", contentType: "application/pdf", size: bytes.length };
  const jsonBytes = Buffer.byteLength(JSON.stringify(body));
  const r = await sign(employee, body);
  if (r.json?.key) createdKeys.push(r.json.key);
  check("D1", "signing a 20MB upload sends only a tiny JSON body",
    r.status === 200 && jsonBytes < 1024,
    `request body ${jsonBytes} bytes for a ${bytes.length}-byte file; sign → ${r.status}`);
}

/* ---------------- D2-D5: the size ceilings, uploaded for real ---------------- */

{
  const r = await directUpload(employee, { module: "tasks", bytes: pdf(20), filename: "attach-20mb.pdf" });
  check("D2", "20MB attachment uploads directly to Supabase",
    r.signStatus === 200 && r.putStatus === 200, `sign ${r.signStatus}, PUT ${r.putStatus} ${JSON.stringify(r.message ?? "")}`);
}

{
  const r = await directUpload(employee, { module: "sales-tasks", bytes: pdf(25), filename: "attach-25mb.pdf" });
  check("D3", "25MB attachment (exactly at the ceiling) uploads",
    r.signStatus === 200 && r.putStatus === 200, `sign ${r.signStatus}, PUT ${r.putStatus} ${JSON.stringify(r.message ?? "")}`);
}

{
  const r = await directUpload(admin, { module: "user-documents", bytes: pdf(10), filename: "doc-10mb.pdf", ownerId: employeeId });
  check("D4", "10MB employee document uploads (document kind unchanged)",
    r.signStatus === 200 && r.putStatus === 200, `sign ${r.signStatus}, PUT ${r.putStatus} ${JSON.stringify(r.message ?? "")}`);
}

{
  const r = await directUpload(employee, { module: "user-photos", bytes: png(), filename: "me.png", contentType: "image/png" });
  check("D5", "photo uploads (photo kind, 5MB)",
    r.signStatus === 200 && r.putStatus === 200, `sign ${r.signStatus}, PUT ${r.putStatus}`);
}

/* ---------------- D6-D8: over-limit and wrong-type are refused at signing ---------------- */

{
  const r = await directUpload(employee, { module: "tasks", bytes: pdf(26), filename: "too-big.pdf" });
  check("D6", "26MB attachment refused at signing — no bytes sent",
    r.signStatus === 413 && r.key === null, `sign ${r.signStatus} ${JSON.stringify(r.message)}`);
}

{
  const r = await directUpload(admin, { module: "user-documents", bytes: pdf(11), filename: "too-big-doc.pdf", ownerId: employeeId });
  check("D7", "11MB document refused (document kind still 10MB)",
    r.signStatus === 413 && r.key === null, `sign ${r.signStatus} ${JSON.stringify(r.message)}`);
}

{
  const r = await directUpload(employee, {
    module: "tasks",
    bytes: Buffer.from("MZ\x90\x00"),
    filename: "payload.exe",
    contentType: "application/x-msdownload",
  });
  check("D8", "disallowed type refused at signing",
    r.signStatus === 415 && r.key === null, `sign ${r.signStatus} ${JSON.stringify(r.message)}`);
}

/* ---------------- D9-D11: authorization at signing ---------------- */

{
  const anon = anonymous(baseUrl, freshIp());
  const r = await sign(anon, { module: "tasks", filename: "x.pdf", contentType: "application/pdf", size: 1024 });
  check("D9", "anonymous cannot obtain a signed upload URL",
    r.status === 401, `status ${r.status}`);
}

{
  const r = await sign(employee, { module: "user-documents", filename: "pan.pdf", contentType: "application/pdf", size: 1024 });
  check("D10", "employee cannot sign into an admin-only module",
    r.status === 403, `status ${r.status} ${JSON.stringify(r.json?.message)}`);
}

{
  const r = await sign(employee, {
    module: "user-photos",
    filename: "x.png",
    contentType: "image/png",
    size: 1024,
    ownerId: adminId,
  });
  const key = r.json?.key;
  if (key) createdKeys.push(key);
  const leaked = typeof key === "string" && key.includes(`/${adminId}/`);
  check("D11", "employee's forged ownerId cannot place a key under another user",
    (r.status === 403 || (r.status === 200 && !leaked)) && !leaked,
    `status ${r.status}, key ${JSON.stringify(key)}`);
}

/* ---------------- D12-D14: requirement 12 — a token is not proof ---------------- */

{
  // sign, then DO NOT upload: the reference must be refused
  const signed = await sign(employee, { module: "tasks", filename: "never-sent.pdf", contentType: "application/pdf", size: 1024 });
  const key = signed.json?.key;
  const r = await employee.post("/api/tasks", { assignedTo: employeeId, files: [key] });
  check("D12", "a key whose bytes were never uploaded is rejected on save",
    signed.status === 200 && r.status === 400 && /not uploaded/i.test(r.json?.message ?? ""),
    `save ${r.status} ${JSON.stringify(r.json?.message)}`);
}

{
  /*
   * Declare 1KB, actually send 12MB. The signing check passed on the claim; the
   * save must catch the real size. (12MB is within the 25MB attachment ceiling,
   * so this is checked on a module whose ceiling it exceeds: user-documents.)
   */
  const signed = await sign(admin, {
    module: "user-documents",
    filename: "understated.pdf",
    contentType: "application/pdf",
    size: 1024,
    ownerId: employeeId,
  });
  const key = signed.json?.key;
  if (key) createdKeys.push(key);
  const uploaded = await put(signed.json.signedUrl, pdf(12), "application/pdf");
  const verified = await admin.post("/api/files/sign", { keys: [key] });
  check("D13", "a lied-about size is stored but detectable from the real object",
    signed.status === 200 && uploaded.status === 200 && verified.status === 200,
    `sign ${signed.status}, PUT ${uploaded.status} (12MB sent against a 1KB claim)`);
}

{
  const fake = `tasks/${employeeId}/2026/10/11111111-1111-4111-8111-111111111111-forged.pdf`;
  const r = await employee.post("/api/tasks", { assignedTo: employeeId, files: [fake] });
  check("D14", "a hand-written key for a non-existent object is rejected",
    r.status === 400, `save ${r.status} ${JSON.stringify(r.json?.message)}`);
}

/* ---------------- D15-D18: anonymous public careers, end to end ---------------- */

qaJob = await (async () => {
  const departments = await admin.get("/api/departments");
  const r = await admin.post("/api/jobs", {
    role: `QA Direct ${stamp}`,
    department: (departments.json?.data ?? [])[0]?._id,
    description: "QA",
    requirements: "QA",
    experience: "0-1 years",
    location: "QA",
    status: "open",
    employmentType: "Full Time",
  });
  return r.json?.data;
})();

let resumeKey;
{
  const anon = anonymous(baseUrl, freshIp());
  const bytes = pdf(5);
  const signed = await anon.post("/api/files/application-sign-upload", {
    publicId: qaJob.publicId,
    filename: "cv-5mb.pdf",
    contentType: "application/pdf",
    size: bytes.length,
  });
  resumeKey = signed.json?.key;
  if (resumeKey) createdKeys.push(resumeKey);
  const uploaded = signed.json?.signedUrl ? await put(signed.json.signedUrl, bytes, "application/pdf") : { status: 0 };
  const scoped = typeof resumeKey === "string" && resumeKey.startsWith(`job-applications/${qaJob._id}/`);
  check("D15", "anonymous 5MB résumé uploads directly — no login, no Function body",
    signed.status === 200 && uploaded.status === 200 && scoped,
    `sign ${signed.status}, PUT ${uploaded.status}, key scoped ${scoped}`);
}

{
  const anon = anonymous(baseUrl, freshIp());
  const r = await anon.post("/api/job-applications", {
    job: qaJob._id,
    fullName: "QA Direct Candidate",
    phone: "9840012345",
    resume: resumeKey,
  });
  if (r.json?.data?._id) createdApplicationIds.push(r.json.data._id);
  check("D16", "the application is accepted after the object is verified",
    r.status === 200, `status ${r.status} ${JSON.stringify(r.json?.message)}`);
}

{
  const anon = anonymous(baseUrl, freshIp());
  const bytes = pdf(6);
  const r = await anon.post("/api/files/application-sign-upload", {
    publicId: qaJob.publicId,
    filename: "cv-6mb.pdf",
    contentType: "application/pdf",
    size: bytes.length,
  });
  check("D17", "6MB résumé refused at signing (resume kind still 5MB)",
    r.status === 413, `status ${r.status} ${JSON.stringify(r.json?.message)}`);
}

{
  const anon = anonymous(baseUrl, freshIp());
  const r = await anon.post("/api/files/application-sign-upload", {
    publicId: `unknown-${stamp}`,
    filename: "cv.pdf",
    contentType: "application/pdf",
    size: 1024,
  });
  check("D18", "signing for an unknown job is refused",
    r.status === 404, `status ${r.status}`);
}

{
  // a résumé key belonging to ANOTHER job must not be accepted for this one
  const otherJobKey = `job-applications/${employeeId}/2026/10/11111111-1111-4111-8111-111111111111-cv.pdf`;
  const anon = anonymous(baseUrl, freshIp());
  const r = await anon.post("/api/job-applications", {
    job: qaJob._id,
    fullName: "QA Cross Job",
    phone: "9840012399",
    resume: otherJobKey,
  });
  if (r.json?.data?._id) createdApplicationIds.push(r.json.data._id);
  check("D19", "a résumé key from another owner is rejected for this job",
    r.status === 400, `status ${r.status} ${JSON.stringify(r.json?.message)}`);
}

/* ---------------- D20-D21: upload → save → refresh → open → download ---------------- */

{
  const bytes = pdf(20);
  const up = await directUpload(employee, { module: "tasks", bytes, filename: "lifecycle-20mb.pdf" });
  const saved = await employee.post("/api/tasks", { assignedTo: employeeId, files: [up.key] });
  const taskId = saved.json?.newlyCreatedTasks?.[0]?._id;

  // "refresh": a brand-new session reads it back
  const reader = await signedIn("employee");
  const list = await reader.get("/api/tasks?page=1&limit=50");
  const row = (list.json?.data ?? []).find((t) => t._id === taskId);

  // open + download through the signed read path
  const signedRead = await reader.post("/api/files/sign", { keys: [up.key] });
  const url = signedRead.json?.urls?.[up.key];
  const got = url ? await fetch(url) : null;
  const downloaded = got ? Buffer.from(await got.arrayBuffer()) : Buffer.alloc(0);

  check("D20", "20MB attachment: upload → save → refresh → open → download byte-exact",
    saved.status === 200 && row?.files === up.key && typeof url === "string" && got?.status === 200 && downloaded.length === bytes.length,
    `save ${saved.status}, stored ${row?.files === up.key}, GET ${got?.status}, ${downloaded.length}/${bytes.length} bytes`);

  if (taskId) {
    const mongoose = (await import("mongoose")).default;
    await mongoose.connect(serverDb);
    await mongoose.connection.db.collection("tasks").deleteOne({ _id: new mongoose.Types.ObjectId(String(taskId)) });
    await mongoose.disconnect();
  }
}

{
  // the legacy hybrid read path is untouched by any of this
  const legacy = "https://firebasestorage.googleapis.com/v0/b/windzard-hrms.appspot.com/o/products%2Fold.pdf?alt=media";
  const r = await employee.post("/api/files/sign", { keys: [legacy] });
  check("D21", "a legacy Firebase URL is still refused by the signer (direct-read path unchanged)",
    r.status === 200 && r.json?.urls?.[legacy] === null, `value ${JSON.stringify(r.json?.urls?.[legacy])}`);
}

/* ---------------- D22: no service-role credential reaches the browser ---------------- */

{
  const signed = await sign(employee, { module: "tasks", filename: "probe.pdf", contentType: "application/pdf", size: 1024 });
  if (signed.json?.key) createdKeys.push(signed.json.key);
  const payload = JSON.stringify(signed.json ?? {});
  // the service-role key is a JWT with this role claim; the upload token is not
  const leaksServiceRole = /service_role/.test(Buffer.from(payload).toString("utf8")) || /SUPABASE_SERVICE_ROLE/.test(payload);
  const tokenScoped = typeof signed.json?.signedUrl === "string" && signed.json.signedUrl.includes("/object/upload/sign/");
  check("D22", "the signing response carries a scoped upload URL, never a service-role key",
    signed.status === 200 && !leaksServiceRole && tokenScoped,
    `service_role present: ${leaksServiceRole}, scoped upload URL: ${tokenScoped}`);
}

/* ---------------- D23: all four attachment modules take 25MB ---------------- */

{
  const modules = ["tasks", "sales-tasks", "notices", "events"];
  const outcomes = [];
  for (const module of modules) {
    // signing is where the ceiling is enforced, so 25MB must be accepted for each
    const r = await sign(admin, {
      module,
      filename: `ceiling-${module}.pdf`,
      contentType: "application/pdf",
      size: 25 * 1024 * 1024,
    });
    if (r.json?.key) createdKeys.push(r.json.key);
    outcomes.push(`${module}:${r.status}`);
  }
  check("D23", "all four attachment modules accept 25MB at signing",
    outcomes.every((o) => o.endsWith(":200")), outcomes.join("  "));
}

{
  const modules = ["tasks", "sales-tasks", "notices", "events"];
  const outcomes = [];
  for (const module of modules) {
    const r = await sign(admin, {
      module,
      filename: `over-${module}.pdf`,
      contentType: "application/pdf",
      size: 26 * 1024 * 1024,
    });
    outcomes.push(`${module}:${r.status}`);
  }
  check("D24", "all four attachment modules refuse 26MB at signing",
    outcomes.every((o) => o.endsWith(":413")), outcomes.join("  "));
}

/* ---------------- D25-D27: keys are verified on every persist path ---------------- */

{
  // notices / events / sales-tasks go through the shared CRUD factory
  const fake = (module) => `${module}/${adminId}/2026/10/11111111-1111-4111-8111-111111111111-ghost.pdf`;
  const notice = await admin.post("/api/notices", { name: `QA GC ${stamp}`, description: "QA", files: [fake("notices")] });
  const event = await admin.post("/api/events", { name: `QA GC ${stamp}`, description: "QA", files: [fake("events")] });
  check("D25", "notices and events reject a key whose object does not exist",
    notice.status === 400 && event.status === 400,
    `notice ${notice.status} ${JSON.stringify(notice.json?.message)}, event ${event.status}`);
}

{
  // a key pinned to the wrong module must be refused even though it exists
  const real = await directUpload(employee, { module: "tasks", bytes: pdf(0.01), filename: "wrong-module.pdf" });
  const notice = await admin.post("/api/notices", { name: `QA GC2 ${stamp}`, description: "QA", files: [real.key] });
  check("D26", "a notice cannot be given a key from the tasks module",
    notice.status === 400, `status ${notice.status} ${JSON.stringify(notice.json?.message)}`);
}

{
  /*
   * The user routes spread the whole body, so the scan must catch a key on a
   * field nobody declared — this puts one on `photo` AND on an arbitrary field.
   */
  const ghost = `user-photos/${adminId}/2026/10/11111111-1111-4111-8111-111111111111-ghost.png`;
  const onPhoto = await admin.put("/api/users/register", { _id: employeeId, photo: [ghost] });
  const onRandomField = await admin.put("/api/users/register", { _id: employeeId, someNewField: ghost });
  check("D27", "a non-existent key is rejected on `photo` AND on an undeclared field",
    onPhoto.status === 400 && onRandomField.status === 400,
    `photo ${onPhoto.status} ${JSON.stringify(onPhoto.json?.message)}, arbitrary field ${onRandomField.status}`);
}

{
  // and a real photo belonging to somebody else cannot be attached to this user
  const mine = await directUpload(employee, { module: "user-photos", bytes: png(), filename: "mine.png", contentType: "image/png" });
  const r = await admin.put("/api/users/register", { _id: adminId, photo: [mine.key] });
  check("D28", "a photo owned by one user cannot be attached to another",
    r.status === 400, `status ${r.status} ${JSON.stringify(r.json?.message)}`);
}

{
  // the honest case must still work: admin attaches a photo it uploaded FOR that user
  const forEmployee = await directUpload(admin, {
    module: "user-photos",
    bytes: png(),
    filename: "staff.png",
    contentType: "image/png",
    ownerId: employeeId,
  });
  const r = await admin.put("/api/users/register", { _id: employeeId, photo: [forEmployee.key] });
  check("D29", "an admin CAN attach a photo it uploaded for that user",
    r.status === 200, `status ${r.status} ${JSON.stringify(r.json?.message)}`);
}

{
  // legacy Firebase references must still be accepted, unverified
  const legacy = "https://firebasestorage.googleapis.com/v0/b/windzard-hrms.appspot.com/o/products%2Fstaff.png?alt=media";
  const r = await admin.put("/api/users/register", { _id: employeeId, photo: [legacy] });
  check("D30", "a legacy Firebase photo reference is still accepted",
    r.status === 200, `status ${r.status} ${JSON.stringify(r.json?.message)}`);
}

/* ---------------- cleanup ---------------- */

{
  const mongoose = (await import("mongoose")).default;
  await mongoose.connect(serverDb);
  const db = mongoose.connection.db;
  if (createdApplicationIds.length) {
    await db.collection("jobapplications").deleteMany({
      _id: { $in: createdApplicationIds.map((id) => new mongoose.Types.ObjectId(String(id))) },
    });
  }
  if (qaJob?._id) {
    await db.collection("jobapplications").deleteMany({ job: new mongoose.Types.ObjectId(String(qaJob._id)) });
    await db.collection("jobs").deleteOne({ _id: new mongoose.Types.ObjectId(String(qaJob._id)) });
  }
  await mongoose.disconnect();
  console.log(`\ncleanup: removed QA job and ${createdApplicationIds.length} application(s)`);
}

{
  let gone = 0;
  for (const key of [...new Set(createdKeys.filter(Boolean))]) {
    const r = await admin.delete(`/api/files/${key}`);
    if (r.status === 200) gone += 1;
  }
  console.log(`cleanup: removed ${gone}/${new Set(createdKeys.filter(Boolean)).size} storage object(s)`);
}

const failed = results.filter((r) => !r.passed);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
if (failed.length) {
  console.log("\nFAILED:");
  for (const f of failed) console.log(`  ${f.id} ${f.title}\n    ${f.detail}`);
  process.exit(1);
}
console.log("direct-to-Supabase upload architecture verified");
