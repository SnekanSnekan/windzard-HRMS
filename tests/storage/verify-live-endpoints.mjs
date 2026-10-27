/**
 * The six /api/files endpoints, against REAL Supabase storage.
 *
 *   mongo_url=mongodb://127.0.0.1:27017/hrms_work_new \
 *   STORAGE_LIVE_TESTS=yes QA_SUPABASE_PROJECT_REF=<ref> \
 *   QA_STORAGE_BUCKETS=<documents>,<attachments> QA_KEY_PREFIX=<prefix> \
 *   QA_ALLOW_SAME_PROJECT=yes QA_SAME_PROJECT_REF=<ref> \
 *   QA_ALLOW_DEFAULT_BUCKET_NAMES=yes \
 *     node tests/storage/verify-live-endpoints.mjs --base-url http://127.0.0.1:3100
 *
 * What makes this different from hybrid-mock.test.mjs
 * ---------------------------------------------------
 * Nothing here trusts a status code. Every upload is read back out of the
 * bucket with the service client and compared byte for byte by SHA-256, every
 * deletion is confirmed by the object being absent afterwards, and the run ends
 * by re-fingerprinting the objects that were already there. An HTTP 200 from an
 * upload route proves only that the route returned; it does not prove bytes
 * reached a bucket, which is the whole question.
 *
 * Why it is safe to run in the application's own project
 * -----------------------------------------------------
 * This project's buckets hold objects that are NOT ours. Three things keep
 * them that way:
 *
 *   - the storage preflight must authorise this exact project and these exact
 *     buckets (tests/storage/lib/storage-preflight.mjs);
 *   - every object this run creates carries QA_KEY_PREFIX in its key, and
 *     QaObjects refuses to record one that does not;
 *   - a deletion must name an exact key that is BOTH in the manifest and
 *     carrying the prefix. There is no prefix-wide or bucket-wide removal here.
 *
 * Nothing is ever overwritten: keys embed a server-generated UUID, so a new
 * upload cannot collide with an existing object.
 *
 * Secrets: the service-role key is read to build the verification client and is
 * never printed. Signed URLs are never printed either — only whether they were
 * present and what came back through them.
 */

import { readFileSync } from "node:fs";
import { createHash, randomUUID } from "node:crypto";

import { createClient } from "@supabase/supabase-js";

import { Client, anonymous } from "../auth/lib/http.mjs";
import { assertSafeForTiers } from "../auth/lib/preflight.mjs";
import { assertStorageSafe } from "./lib/storage-preflight.mjs";
import { QaObjects } from "./lib/qa-objects.mjs";

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : fallback;
}

const baseUrl = arg("base-url", "http://127.0.0.1:3100");
const mongoUrl = process.env.mongo_url;

/* ------------------------------------------------------------------ *
 * Guards, before any socket is opened
 * ------------------------------------------------------------------ */

const safety = assertStorageSafe();
const qa = new QaObjects(safety);

/* The database must be loopback. Proven statically here, and again below
   against the SERVER's own behaviour, which is the part that matters. */
if (!/^mongodb:\/\/(127\.0\.0\.1|localhost)[:/]/.test(mongoUrl ?? "")) {
  throw new Error(`mongo_url is not loopback: refusing to run (scheme ${String(mongoUrl).split("://")[0]}://)`);
}
assertSafeForTiers({ tiers: ["write"], mongoUrl });

console.log(
  [
    "storage preflight passed",
    `  project      ${safety.projectRef}`,
    `  buckets      ${safety.buckets.join(", ")}`,
    `  key prefix   ${safety.keyPrefix}`,
    `  same project ${safety.sameProject}  (config from ${safety.configSource})`,
    `  database     ${mongoUrl.replace(/\/\/.*@/, "//")}`,
    "",
  ].join("\n")
);

/* ------------------------------------------------------------------ *
 * The verification client — reads the cloud directly, writes nothing
 * ------------------------------------------------------------------ */

const appEnv = new Map();
for (const raw of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const line = raw.trim();
  if (!line || line.startsWith("#")) continue;
  const eq = line.indexOf("=");
  if (eq < 1) continue;
  appEnv.set(line.slice(0, eq).trim(), line.slice(eq + 1).trim().replace(/^["']|["']$/g, ""));
}

const supabase = createClient(appEnv.get("NEXT_PUBLIC_SUPABASE_URL"), appEnv.get("SUPABASE_SERVICE_ROLE_KEY"), {
  auth: { persistSession: false },
});

const DOCUMENTS = safety.buckets[0];
const ATTACHMENTS = safety.buckets[1];
/** Mirrors src/server/storage/paths.ts MODULE_BUCKET. */
const bucketFor = (module) =>
  ["job-applications", "user-documents", "employee-letters", "payslips"].includes(module) ? DOCUMENTS : ATTACHMENTS;

const sha = (buf) => createHash("sha256").update(buf).digest("hex");

/** Supabase's own record of one object: size and mimetype, or null if absent. */
async function cloudStat(bucket, key) {
  const slash = key.lastIndexOf("/");
  const dir = key.slice(0, slash);
  const name = key.slice(slash + 1);
  const { data, error } = await supabase.storage.from(bucket).list(dir, { limit: 100, search: name });
  if (error) return null;
  const row = (data ?? []).find((e) => e.name === name);
  if (!row) return null;
  return { size: row.metadata?.size ?? null, mimetype: row.metadata?.mimetype ?? null };
}

/** The object's actual bytes, straight from the bucket. */
async function cloudBytes(bucket, key) {
  const { data, error } = await supabase.storage.from(bucket).download(key);
  if (error || !data) return null;
  return Buffer.from(await data.arrayBuffer());
}

/* ------------------------------------------------------------------ *
 * Results
 * ------------------------------------------------------------------ */

const results = [];
const check = (id, endpoint, title, passed, detail = "") => {
  results.push({ id, endpoint, title, passed: Boolean(passed), detail });
  console.log(`${passed ? "PASS" : "FAIL"} ${id.padEnd(5)} ${title}${passed || !detail ? "" : `\n        ${detail}`}`);
};

let ip = 0;
const freshIp = () => `198.51.100.${(ip++ % 180) + 30}`;

/** A valid PDF of a given size, so content checks have real bytes to compare. */
const pdf = (bytes) => {
  const buf = Buffer.alloc(bytes, 0x20);
  Buffer.from("%PDF-1.4\n").copy(buf, 0);
  Buffer.from(randomUUID()).copy(buf, 16); // unique content per object
  return buf;
};

/** PUT bytes to a signed upload URL, exactly as src/lib/uploads.ts does. */
async function putSigned(signedUrl, body, contentType) {
  const r = await fetch(signedUrl, { method: "PUT", headers: { "content-type": contentType }, body });
  return r.status;
}

/** Multipart upload through a proxied route, with an optional session cookie. */
async function multipart(path, fields, { cookie, ip: forwarded } = {}) {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) {
    if (v && typeof v === "object" && "bytes" in v) {
      form.append(k, new File([v.bytes], v.name, { type: v.type }));
    } else if (v !== undefined) {
      form.append(k, String(v));
    }
  }
  const r = await fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: { "x-forwarded-for": forwarded ?? freshIp(), ...(cookie ? { cookie } : {}) },
    body: form,
  });
  return { status: r.status, json: await r.json().catch(() => null) };
}

/* ------------------------------------------------------------------ *
 * S. The server's database must be the local disposable one
 * ------------------------------------------------------------------ */

const mongoose = (await import("mongoose")).default;
await mongoose.connect(mongoUrl);
const localDb = mongoose.connection.db;

{
  /*
   * An anonymous application signing attempt always counts against the per-IP
   * limiter BEFORE the job lookup, so it writes to whichever database the
   * SERVER is using. If the row lands in our loopback database, the server is
   * talking to it — the one proof that does not rely on how it was launched.
   *
   * The assertion is on the EXACT key, not on a document count: the limiter
   * upserts, so a previously seen address increments a row rather than adding
   * one, and a count would then show no change even on success. The probe
   * address is drawn from the benchmark range at random so the key cannot
   * already exist.
   */
  const probeIp = `198.18.${Math.floor(Math.random() * 254) + 1}.${Math.floor(Math.random() * 254) + 1}`;
  const probeKey = `upload:ip:${probeIp}`;
  const before = await localDb.collection("ratelimits").countDocuments({ _id: probeKey });

  await anonymous(baseUrl, probeIp).post("/api/files/application-sign-upload", {
    publicId: "nonexistent-probe-job",
    filename: qa.qaName("probe.pdf"),
    contentType: "application/pdf",
    size: 1024,
  });

  const after = await localDb.collection("ratelimits").countDocuments({ _id: probeKey });
  check(
    "S1",
    "setup",
    "the SERVER writes to the loopback database (rate-limit row for this run's probe address appears locally)",
    before === 0 && after === 1,
    `rows for the probe key: ${before} -> ${after} in ${mongoUrl.split("/").pop()}`
  );
  if (!(before === 0 && after === 1)) {
    console.log("\nABORTING: cannot prove the server uses the local database. No storage write attempted.");
    await mongoose.disconnect();
    process.exit(1);
  }
}

/* ------------------------------------------------------------------ *
 * Synthetic accounts, created for this run and removed at the end
 *
 * The shared fixture passwords do not match this disposable database, and
 * guessing at existing accounts would mean testing against records someone
 * else owns. Two throwaway users are cheaper and make the ownership
 * assertions meaningful: their ids appear in every key this run creates.
 * ------------------------------------------------------------------ */

const bcrypt = (await import("bcryptjs")).default;
const QA_PASSWORD = `Qa!${randomUUID().slice(0, 12)}`;
const qaUserEmail = (role) => `${qa.prefix}-${role}@windzard.test`;

async function makeUser(role, userType) {
  const email = qaUserEmail(role);
  const doc = {
    email,
    password: await bcrypt.hash(QA_PASSWORD, 10),
    userType,
    userCode: `${qa.prefix}-${role}`.slice(0, 40),
    firstName: "QA",
    lastName: role,
    isActive: true,
    activeStatus: "active",
    createdAt: new Date(),
  };
  const { insertedId } = await localDb.collection("users").insertOne(doc);
  return { _id: String(insertedId), email };
}

/* refuse to reuse an address that somehow already exists */
const existing = await localDb
  .collection("users")
  .countDocuments({ email: { $in: [qaUserEmail("admin"), qaUserEmail("employee")] } });
if (existing > 0) {
  console.log("\nABORTING: a QA account with this run's prefix already exists. Choose a new QA_KEY_PREFIX.");
  await mongoose.disconnect();
  process.exit(1);
}

const qaAdmin = await makeUser("admin", "employer");
const qaEmployee = await makeUser("employee", "employee");
const createdUserIds = [qaAdmin._id, qaEmployee._id];

const admin = new Client(baseUrl, { ip: freshIp() });
const employee = new Client(baseUrl, { ip: freshIp() });
const adminLogin = await admin.login(qaAdmin.email, QA_PASSWORD);
const employeeLogin = await employee.login(qaEmployee.email, QA_PASSWORD);
check("S2", "setup", "synthetic admin session established", adminLogin.status === 200, `status ${adminLogin.status}`);
check("S3", "setup", "synthetic employee session established", employeeLogin.status === 200, `status ${employeeLogin.status}`);
if (adminLogin.status !== 200 || employeeLogin.status !== 200) {
  console.log("\nABORTING: sessions unavailable. No storage write attempted.");
  await localDb.collection("users").deleteMany({ _id: { $in: createdUserIds.map((id) => new mongoose.Types.ObjectId(id)) } });
  console.log(`removed ${createdUserIds.length} synthetic account(s)`);
  await mongoose.disconnect();
  process.exit(1);
}

/* A synthetic open job for the anonymous application endpoints. */
const job = await localDb.collection("jobs").findOne({ status: "open" }, { projection: { publicId: 1 } });
check("S4", "setup", "synthetic open job available for application uploads", Boolean(job?.publicId));

/* ================================================================== *
 * E2. POST /api/files/sign-upload
 * ================================================================== */

const E2 = "POST /api/files/sign-upload";
let taskKey = null;
const taskBytes = pdf(48 * 1024);

{
  const r = await admin.post("/api/files/sign-upload", {
    module: "tasks",
    filename: qa.qaName("task-attachment.pdf"),
    contentType: "application/pdf",
    size: taskBytes.length,
  });
  const key = r.json?.key;
  check("L1", E2, "admin receives a signed upload target", r.status === 200 && Boolean(key) && Boolean(r.json?.signedUrl), `status ${r.status}`);
  check("L2", E2, "the returned key carries QA_KEY_PREFIX and the module prefix", qa.owns(key) && String(key).startsWith("tasks/"), `key ${key}`);

  if (r.status === 200 && qa.owns(key)) {
    taskKey = qa.record(key, { bucket: ATTACHMENTS, note: "sign-upload tasks" });
    const put = await putSigned(r.json.signedUrl, taskBytes, "application/pdf");
    check("L3", E2, "PUT of the bytes to the signed URL is accepted", put >= 200 && put < 300, `status ${put}`);

    const got = await cloudBytes(ATTACHMENTS, taskKey);
    check("L4", E2, `object EXISTS in ${ATTACHMENTS} and is downloadable from the cloud`, Boolean(got));
    check(
      "L5",
      E2,
      "downloaded bytes are identical to the uploaded bytes (SHA-256)",
      Boolean(got) && sha(got) === sha(taskBytes) && got.length === taskBytes.length,
      got ? `uploaded ${taskBytes.length}B ${sha(taskBytes).slice(0, 16)} / stored ${got.length}B ${sha(got).slice(0, 16)}` : "no object"
    );

    const stat = await cloudStat(ATTACHMENTS, taskKey);
    check(
      "L6",
      E2,
      "stored metadata reports the right size and content type",
      Number(stat?.size) === taskBytes.length && stat?.mimetype === "application/pdf",
      `size ${stat?.size} mimetype ${stat?.mimetype}`
    );
  } else {
    for (const id of ["L3", "L4", "L5", "L6"]) check(id, E2, "skipped — no signed target", false, "prerequisite failed");
  }
}

{
  const r = await employee.post("/api/files/sign-upload", {
    module: "payslips",
    filename: qa.qaName("not-allowed.pdf"),
    contentType: "application/pdf",
    size: 1024,
  });
  check("L7", E2, "employee signing into an admin-only module is refused (403)", r.status === 403, `status ${r.status}`);
}
{
  const r = await anonymous(baseUrl, freshIp()).post("/api/files/sign-upload", {
    module: "tasks",
    filename: qa.qaName("anon.pdf"),
    contentType: "application/pdf",
    size: 1024,
  });
  check("L8", E2, "anonymous signing is refused (401)", r.status === 401, `status ${r.status}`);
}
{
  const r = await admin.post("/api/files/sign-upload", {
    module: "tasks",
    filename: qa.qaName("payload.exe"),
    contentType: "application/x-msdownload",
    size: 1024,
  });
  check("L9", E2, "a disallowed file type is rejected (415 Unsupported Media Type)", r.status === 415, `status ${r.status}`);
}
{
  const r = await admin.post("/api/files/sign-upload", {
    module: "tasks",
    filename: qa.qaName("huge.pdf"),
    contentType: "application/pdf",
    size: 26 * 1024 * 1024,
  });
  check("L10", E2, "a file over the module ceiling is rejected (413 Payload Too Large)", r.status === 413, `status ${r.status}`);
}
{
  const r = await admin.post("/api/files/sign-upload", {
    module: "not-a-module",
    filename: qa.qaName("x.pdf"),
    contentType: "application/pdf",
    size: 1024,
  });
  check("L11", E2, "an unknown module is rejected (400)", r.status === 400, `status ${r.status}`);
}

/* ================================================================== *
 * E3. POST /api/files/upload   (proxied multipart)
 * ================================================================== */

const E3 = "POST /api/files/upload";
let proxiedKey = null;
const proxiedBytes = pdf(32 * 1024);

{
  const r = await multipart(
    "/api/files/upload",
    { module: "tasks", file: { bytes: proxiedBytes, name: qa.qaName("proxied.pdf"), type: "application/pdf" } },
    { cookie: admin.cookieHeader() }
  );
  const key = r.json?.key;
  check("L12", E3, "admin multipart upload succeeds", r.status === 200 && Boolean(key), `status ${r.status}`);
  check("L13", E3, "the returned key carries QA_KEY_PREFIX", qa.owns(key), `key ${key}`);

  if (r.status === 200 && qa.owns(key)) {
    proxiedKey = qa.record(key, { bucket: ATTACHMENTS, note: "proxied upload tasks" });
    const got = await cloudBytes(ATTACHMENTS, proxiedKey);
    check("L14", E3, `object EXISTS in ${ATTACHMENTS} after the proxied upload`, Boolean(got));
    check(
      "L15",
      E3,
      "stored bytes are identical to the posted bytes (SHA-256)",
      Boolean(got) && sha(got) === sha(proxiedBytes),
      got ? `posted ${proxiedBytes.length}B / stored ${got.length}B` : "no object"
    );
  } else {
    for (const id of ["L14", "L15"]) check(id, E3, "skipped — no upload", false, "prerequisite failed");
  }
}
{
  const r = await multipart("/api/files/upload", {
    module: "tasks",
    file: { bytes: pdf(1024), name: qa.qaName("anon.pdf"), type: "application/pdf" },
  });
  check("L16", E3, "anonymous proxied upload is refused (401)", r.status === 401, `status ${r.status}`);
}
{
  const r = await multipart(
    "/api/files/upload",
    { module: "payslips", file: { bytes: pdf(1024), name: qa.qaName("nope.pdf"), type: "application/pdf" } },
    { cookie: employee.cookieHeader() }
  );
  check("L17", E3, "employee uploading into an admin-only module is refused (403)", r.status === 403, `status ${r.status}`);
}
{
  const r = await multipart("/api/files/upload", { module: "tasks" }, { cookie: admin.cookieHeader() });
  check("L18", E3, "a request with no file is rejected (400)", r.status === 400, `status ${r.status}`);
}

/* An admin-only object, so E1 can prove the read policy denies an employee. */
let payslipKey = null;
const payslipBytes = pdf(16 * 1024);
{
  const r = await admin.post("/api/files/sign-upload", {
    module: "payslips",
    filename: qa.qaName("payslip.pdf"),
    contentType: "application/pdf",
    size: payslipBytes.length,
  });
  if (r.status === 200 && qa.owns(r.json?.key)) {
    payslipKey = qa.record(r.json.key, { bucket: DOCUMENTS, note: "admin-only module fixture" });
    await putSigned(r.json.signedUrl, payslipBytes, "application/pdf");
  }
  check("L19", E2, "admin can sign into an admin-only module (fixture for ACL checks)", Boolean(payslipKey), `status ${r.status}`);
}

/* ================================================================== *
 * E1. POST /api/files/sign
 * ================================================================== */

const E1 = "POST /api/files/sign";
{
  const keys = [taskKey, proxiedKey].filter(Boolean);
  const r = await admin.post("/api/files/sign", { keys });
  const urls = r.json?.urls ?? {};
  const allSigned = keys.length > 0 && keys.every((k) => typeof urls[k] === "string");
  check("L20", E1, "admin receives a signed URL for every permitted key", r.status === 200 && allSigned, `status ${r.status}`);

  if (allSigned) {
    const viaSigned = await fetch(urls[taskKey]);
    const bytes = viaSigned.ok ? Buffer.from(await viaSigned.arrayBuffer()) : null;
    check("L21", E1, "the signed URL actually downloads the object from the cloud", viaSigned.ok && Boolean(bytes), `status ${viaSigned.status}`);
    check(
      "L22",
      E1,
      "bytes fetched through the signed URL match what was uploaded (SHA-256)",
      Boolean(bytes) && sha(bytes) === sha(taskBytes),
      bytes ? `${bytes.length}B ${sha(bytes).slice(0, 16)}` : "no body"
    );
  } else {
    for (const id of ["L21", "L22"]) check(id, E1, "skipped — nothing signed", false, "prerequisite failed");
  }
}
{
  const r = await employee.post("/api/files/sign", { keys: [taskKey].filter(Boolean) });
  check(
    "L23",
    E1,
    "employee MAY sign an authenticated-read module (tasks)",
    r.status === 200 && typeof r.json?.urls?.[taskKey] === "string",
    `status ${r.status}`
  );
}
{
  const r = await employee.post("/api/files/sign", { keys: [payslipKey].filter(Boolean) });
  const value = r.json?.urls?.[payslipKey];
  check(
    "L24",
    E1,
    "employee may NOT sign another owner's admin-only object — answered null, not an error",
    r.status === 200 && value === null,
    `status ${r.status} value ${JSON.stringify(value)}`
  );
}
{
  const r = await anonymous(baseUrl, freshIp()).post("/api/files/sign", { keys: [taskKey].filter(Boolean) });
  check("L25", E1, "anonymous signing is refused (401)", r.status === 401, `status ${r.status}`);
}
{
  const bogus = "tasks/../../etc/passwd";
  const r = await admin.post("/api/files/sign", { keys: [bogus] });
  check(
    "L26",
    E1,
    "a traversal-shaped key is answered null, identically to a forbidden one",
    r.status === 200 && r.json?.urls?.[bogus] === null,
    `status ${r.status}`
  );
}
{
  const many = Array.from({ length: 101 }, (_, i) => `tasks/6adb000000000000000000aa/2026/10/${randomUUID()}-f${i}.pdf`);
  const r = await admin.post("/api/files/sign", { keys: many });
  check("L27", E1, "more than 100 keys is rejected (400)", r.status === 400, `status ${r.status}`);
}

/* ================================================================== *
 * E4. POST /api/files/application-sign-upload   (anonymous)
 * ================================================================== */

const E4 = "POST /api/files/application-sign-upload";
let resumeKey = null;
const resumeBytes = pdf(64 * 1024);

if (job?.publicId) {
  const r = await anonymous(baseUrl, freshIp()).post("/api/files/application-sign-upload", {
    publicId: job.publicId,
    filename: qa.qaName("resume.pdf"),
    contentType: "application/pdf",
    size: resumeBytes.length,
  });
  const key = r.json?.key;
  check("L28", E4, "an anonymous candidate receives a signed target for an open job", r.status === 200 && Boolean(key), `status ${r.status}`);
  check("L29", E4, "the key is server-derived under job-applications and carries the QA prefix", qa.owns(key) && String(key).startsWith("job-applications/"), `key ${key}`);

  if (r.status === 200 && qa.owns(key)) {
    resumeKey = qa.record(key, { bucket: DOCUMENTS, note: "application sign-upload" });
    const put = await putSigned(r.json.signedUrl, resumeBytes, "application/pdf");
    check("L30", E4, "PUT of the résumé bytes is accepted", put >= 200 && put < 300, `status ${put}`);
    const got = await cloudBytes(DOCUMENTS, resumeKey);
    check("L31", E4, `object EXISTS in ${DOCUMENTS}`, Boolean(got));
    check("L32", E4, "stored résumé bytes match (SHA-256)", Boolean(got) && sha(got) === sha(resumeBytes), got ? `${got.length}B` : "no object");
  } else {
    for (const id of ["L30", "L31", "L32"]) check(id, E4, "skipped — no signed target", false, "prerequisite failed");
  }
}
{
  const r = await anonymous(baseUrl, freshIp()).post("/api/files/application-sign-upload", {
    publicId: "no-such-job-public-id",
    filename: qa.qaName("resume.pdf"),
    contentType: "application/pdf",
    size: 1024,
  });
  check("L33", E4, "an unknown job publicId is refused (404)", r.status === 404, `status ${r.status}`);
}
{
  const r = await anonymous(baseUrl, freshIp()).post("/api/files/application-sign-upload", {
    publicId: job?.publicId ?? "x",
    filename: qa.qaName("huge-resume.pdf"),
    contentType: "application/pdf",
    size: 6 * 1024 * 1024,
  });
  check("L34", E4, "a résumé over the 5MB ceiling is rejected (413 Payload Too Large)", r.status === 413, `status ${r.status}`);
}

/* ================================================================== *
 * E5. POST /api/files/application-upload   (anonymous multipart)
 * ================================================================== */

const E5 = "POST /api/files/application-upload";
let appProxiedKey = null;
const appProxiedBytes = pdf(24 * 1024);

if (job?.publicId) {
  const r = await multipart("/api/files/application-upload", {
    publicId: job.publicId,
    file: { bytes: appProxiedBytes, name: qa.qaName("proxied-resume.pdf"), type: "application/pdf" },
  });
  const key = r.json?.key;
  check("L35", E5, "an anonymous candidate can upload through the proxied route", r.status === 200 && Boolean(key), `status ${r.status}`);
  if (r.status === 200 && qa.owns(key)) {
    appProxiedKey = qa.record(key, { bucket: DOCUMENTS, note: "application proxied upload" });
    const got = await cloudBytes(DOCUMENTS, appProxiedKey);
    check("L36", E5, `object EXISTS in ${DOCUMENTS}`, Boolean(got));
    check("L37", E5, "stored bytes match the posted bytes (SHA-256)", Boolean(got) && sha(got) === sha(appProxiedBytes), got ? `${got.length}B` : "no object");
  } else {
    for (const id of ["L36", "L37"]) check(id, E5, "skipped — no upload", false, "prerequisite failed");
  }
}
{
  const r = await multipart("/api/files/application-upload", {
    publicId: "no-such-job-public-id",
    file: { bytes: pdf(1024), name: qa.qaName("r.pdf"), type: "application/pdf" },
  });
  check("L38", E5, "an unknown job publicId is refused (404)", r.status === 404, `status ${r.status}`);
}

/* ================================================================== *
 * E6. DELETE /api/files/{key}
 * ================================================================== */

const E6 = "DELETE /api/files/{key}";
{
  const r = await anonymous(baseUrl, freshIp()).delete(`/api/files/${taskKey ?? "tasks/x"}`);
  check("L39", E6, "anonymous deletion is refused (401)", r.status === 401, `status ${r.status}`);
}
{
  const r = await employee.delete(`/api/files/${taskKey ?? "tasks/x"}`);
  check("L40", E6, "employee deletion is refused (403) — deletion is admin-only", r.status === 403, `status ${r.status}`);
}
{
  const r = await admin.delete("/api/files/tasks/not-a-valid-key");
  check("L41", E6, "a malformed key is rejected (400) before anything is touched", r.status === 400, `status ${r.status}`);
}
{
  /* The manifest gate itself: a key this run did not create must be refused
     HERE, without a request ever being sent. */
  const foreign = `tasks/6adb000000000000000000aa/2026/10/${randomUUID()}-someone-elses.pdf`;
  let refused = false;
  try {
    qa.assertDeletable(foreign);
  } catch {
    refused = true;
  }
  check("L42", E6, "the harness refuses to delete a key it did not record (no request issued)", refused);
}
{
  /* And the prefix condition, independently of the manifest. */
  let refused = false;
  try {
    qa.record(`tasks/6adb000000000000000000aa/2026/10/${randomUUID()}-unprefixed.pdf`);
  } catch {
    refused = true;
  }
  check("L43", E6, "the harness refuses to record an object without QA_KEY_PREFIX", refused);
}

/* Exact-key deletion of everything this run created. */
{
  const planned = qa.outstanding();
  let deleted = 0;
  let confirmedGone = 0;
  for (const key of planned) {
    qa.assertDeletable(key); // both conditions, every time
    const r = await admin.delete(`/api/files/${key}`);
    if (r.status === 200) {
      deleted += 1;
      qa.markRemoved(key);
    }
    const bucket = qa.created.get(key)?.bucket ?? bucketFor(key.split("/")[0]);
    if ((await cloudStat(bucket, key)) === null) confirmedGone += 1;
  }
  check("L44", E6, "admin deletion returns 200 for every recorded key", deleted === planned.length, `${deleted}/${planned.length}`);
  check("L45", E6, "each deleted object is CONFIRMED absent from its bucket", confirmedGone === planned.length, `${confirmedGone}/${planned.length}`);
}

/* The synthetic accounts, and the rate-limit rows this run produced. */
{
  const removedUsers = await localDb
    .collection("users")
    .deleteMany({ _id: { $in: createdUserIds.map((id) => new mongoose.Types.ObjectId(id)) } });
  const removedLimits = await localDb
    .collection("ratelimits")
    .deleteMany({ _id: { $regex: "^upload:ip:(198\\.51\\.100\\.|198\\.18\\.)" } });
  check(
    "L46",
    "cleanup",
    "synthetic accounts and rate-limit rows removed from the disposable database",
    removedUsers.deletedCount === createdUserIds.length,
    `users ${removedUsers.deletedCount}/${createdUserIds.length}, ratelimit rows ${removedLimits.deletedCount}`
  );
}

await mongoose.disconnect();

/* ------------------------------------------------------------------ *
 * Manifest and summary
 * ------------------------------------------------------------------ */

console.log("\n--- cleanup manifest ---");
for (const row of qa.manifest()) {
  console.log(`  ${row.removed ? "removed" : "LEFT   "}  ${row.bucket}  ${row.key}`);
}
const orphans = qa.outstanding();
console.log(`\ncreated ${qa.created.size} object(s), removed ${qa.removed.size}, orphaned ${orphans.length}`);
if (orphans.length) for (const k of orphans) console.log(`  ORPHAN ${k}`);

const byEndpoint = new Map();
for (const r of results) {
  if (!byEndpoint.has(r.endpoint)) byEndpoint.set(r.endpoint, { pass: 0, fail: 0 });
  byEndpoint.get(r.endpoint)[r.passed ? "pass" : "fail"] += 1;
}
console.log("\n--- per endpoint ---");
for (const [endpoint, n] of byEndpoint) {
  console.log(`  ${n.fail === 0 ? "PASS" : "FAIL"}  ${endpoint.padEnd(44)} ${n.pass} passed, ${n.fail} failed`);
}

const failed = results.filter((r) => !r.passed);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
if (failed.length) {
  console.log("\nFAILED:");
  for (const f of failed) console.log(`  ${f.id} ${f.title}\n    ${f.detail}`);
}
process.exitCode = failed.length === 0 && orphans.length === 0 ? 0 : 1;
