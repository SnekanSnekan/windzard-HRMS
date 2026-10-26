/**
 * Public careers résumé upload and application submission.
 *
 *   node tests/jobs/verify-public-apply.mjs --base-url http://127.0.0.1:3100 \
 *     --server-db "mongodb://127.0.0.1:27017/windzard_auth_baseline"
 *
 * The whole point is that a candidate with NO HRMS login can upload a résumé
 * and submit an application, so every call in the main path below is made with
 * a clean client that has never signed in — no cookie jar, no session.
 *
 * Needs the server running with STORAGE_DRIVER=supabase against a LOCAL
 * disposable database. Creates its own QA job, application and storage object
 * and removes all three at the end.
 */

import { Client, anonymous } from "../auth/lib/http.mjs";
import { assertSafeForTiers } from "../auth/lib/preflight.mjs";
import { FIXTURE_ACCOUNTS } from "../auth/cases.mjs";

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : fallback;
}

const baseUrl = arg("base-url", "http://127.0.0.1:3100");
const serverDb = arg("server-db", process.env.BASELINE_SERVER_MONGO_URL);
assertSafeForTiers({ tiers: ["write"], ...(serverDb ? { mongoUrl: serverDb } : {}) });

const results = [];
let ip = 0;
const freshIp = () => `198.51.100.${(ip++ % 200) + 20}`;
const stamp = Date.now();

const uploadedKeys = [];
const createdApplicationIds = [];
let jobId = null;

function check(id, title, passed, detail = "") {
  results.push({ id, title, passed, detail });
  console.log(`${passed ? "PASS" : "FAIL"}  ${id.padEnd(5)} ${title}${detail ? `\n           ${detail}` : ""}`);
}

const PDF = Buffer.from(
  "255044462d312e340a312030206f626a0a3c3c2f54797065202f436174616c6f672f50616765732032203020523e3e0a656e646f626a0a747261696c65720a3c3c2f526f6f742031203020523e3e0a2525454f46",
  "hex"
);

/** Anonymous résumé upload — no cookie, exactly as the public page does it. */
async function uploadResume(publicId, { bytes = PDF, name = "cv.pdf", type = "application/pdf" } = {}) {
  const form = new FormData();
  form.append("file", new File([bytes], name, { type }));
  form.append("publicId", publicId);
  const r = await fetch(`${baseUrl}/api/files/application-upload`, {
    method: "POST",
    body: form,
    headers: { "x-forwarded-for": freshIp() },
  });
  const json = await r.json().catch(() => null);
  if (json?.key) uploadedKeys.push(json.key);
  return { status: r.status, json };
}

/* ---------------- fixture: an open job, created by an admin ---------------- */

const admin = await (async () => {
  const c = new Client(baseUrl, { ip: freshIp() });
  const r = await c.login(FIXTURE_ACCOUNTS.admin.email, FIXTURE_ACCOUNTS.admin.password);
  if (r.status !== 200) throw new Error(`admin login ${r.status}`);
  return c;
})();

const job = await (async () => {
  const departments = await admin.get("/api/departments");
  const department = (departments.json?.data ?? [])[0]?._id;
  const r = await admin.post("/api/jobs", {
    role: `QA Careers ${stamp}`,
    department,
    description: "QA fixture",
    requirements: "QA fixture",
    experience: "0-1 years",
    location: "QA",
    status: "open",
    employmentType: "Full Time",
  });
  if (r.status !== 200) throw new Error(`job create ${r.status} ${JSON.stringify(r.json?.message)}`);
  return r.json?.data;
})();
jobId = job?._id;

/* ---------------- P1: the posting is readable without a login ---------------- */

{
  const visitor = anonymous(baseUrl, freshIp());
  const r = await visitor.get(`/api/public/jobs/${job.publicId}`);
  check("P1", "an anonymous visitor can read the posting by publicId",
    r.status === 200 && r.json?.data?.publicId === job.publicId,
    `status ${r.status}`);
}

/* ---------------- P2: the upload needs no login, and no session is created ---------------- */

let resumeKey;
{
  const r = await uploadResume(job.publicId);
  resumeKey = r.json?.key;
  const scoped = typeof resumeKey === "string" && resumeKey.startsWith(`job-applications/${job._id}/`);
  check("P2", "anonymous résumé upload succeeds and is scoped to the job",
    r.status === 200 && scoped,
    `status ${r.status}, key ${JSON.stringify(resumeKey)}`);
}

{
  // the public page must not be sent down an authenticated path
  const r = await fetch(`${baseUrl}/api/files/application-upload`, {
    method: "POST",
    body: (() => {
      const f = new FormData();
      f.append("file", new File([PDF], "cv.pdf", { type: "application/pdf" }));
      f.append("publicId", job.publicId);
      return f;
    })(),
    headers: { "x-forwarded-for": freshIp() },
  });
  const json = await r.json().catch(() => null);
  if (json?.key) uploadedKeys.push(json.key);
  check("P3", "the public upload route never answers 401/403 to an anonymous caller",
    r.status !== 401 && r.status !== 403,
    `status ${r.status} ${JSON.stringify(json?.message)}`);
}

{
  // the AUTHENTICATED uploader must stay shut to anonymous callers
  const r = await fetch(`${baseUrl}/api/files/upload`, {
    method: "POST",
    body: (() => {
      const f = new FormData();
      f.append("file", new File([PDF], "cv.pdf", { type: "application/pdf" }));
      f.append("module", "job-applications");
      return f;
    })(),
    headers: { "x-forwarded-for": freshIp() },
  });
  check("P4", "the internal authenticated uploader still rejects anonymous callers",
    r.status === 401, `status ${r.status}`);
}

/* ---------------- P5: THE BUG — submitting the key must be accepted ---------------- */

{
  const visitor = anonymous(baseUrl, freshIp());
  const r = await visitor.post("/api/job-applications", {
    job: job._id,
    fullName: "QA Candidate",
    phone: "9840012345",
    resume: resumeKey,
    email: `qa${stamp}@windzard.test`,
  });
  if (r.json?.data?._id) createdApplicationIds.push(r.json.data._id);
  check("P5", "an application carrying a Supabase storage key is ACCEPTED",
    r.status === 200 && r.json?.message !== "Resume upload did not complete",
    `status ${r.status}, message ${JSON.stringify(r.json?.message)}`);
}

/* ---------------- P6: the stored reference is the key, unchanged ---------------- */

{
  const apps = await admin.get("/api/job-applications");
  const mine = (apps.json?.data ?? []).find((a) => a.fullName === "QA Candidate" && String(a.job?._id ?? a.job) === String(job._id));
  check("P6", "the application stores the storage key byte-identical",
    Boolean(mine) && mine.resume === resumeKey,
    `stored ${JSON.stringify(mine?.resume)}`);
}

/* ---------------- P7: the admin can open the résumé afterwards ---------------- */

{
  const signed = await admin.post("/api/files/sign", { keys: [resumeKey] });
  const url = signed.json?.urls?.[resumeKey];
  const fetched = url ? (await fetch(url)).status : 0;
  check("P7", "an admin can sign and open the uploaded résumé",
    typeof url === "string" && fetched === 200,
    `url ${typeof url}, GET ${fetched}`);
}

/* ---------------- P8-P9: legacy Firebase URLs still accepted ---------------- */

{
  const visitor = anonymous(baseUrl, freshIp());
  const legacy = "https://firebasestorage.googleapis.com/v0/b/windzard-hrms.appspot.com/o/products%2Fold-cv.pdf?alt=media&token=qa";
  const r = await visitor.post("/api/job-applications", {
    job: job._id,
    fullName: "QA Legacy Candidate",
    phone: "9840012346",
    resume: legacy,
  });
  if (r.json?.data?._id) createdApplicationIds.push(r.json.data._id);
  check("P8", "a legacy Firebase résumé URL is still accepted (no regression)",
    r.status === 200, `status ${r.status}, message ${JSON.stringify(r.json?.message)}`);
}

/* ---------------- P10-P13: validation and security preserved ---------------- */

{
  const r = await uploadResume(job.publicId, { bytes: Buffer.from("MZ\x90\x00"), name: "virus.exe", type: "application/x-msdownload" });
  check("P9", "a disallowed résumé type is still refused by the server",
    r.status === 415, `status ${r.status} ${JSON.stringify(r.json?.message)}`);
}

{
  const big = Buffer.alloc(6 * 1024 * 1024, 1);
  const r = await uploadResume(job.publicId, { bytes: big, name: "big.pdf" });
  check("P10", "a résumé over the 5 MB limit is still refused",
    r.status === 413, `status ${r.status} ${JSON.stringify(r.json?.message)}`);
}

{
  const r = await uploadResume(`not-a-real-public-id-${stamp}`);
  check("P11", "an upload for an unknown job is refused",
    r.status === 404, `status ${r.status}`);
}

{
  const visitor = anonymous(baseUrl, freshIp());
  // a key from another module must not be accepted as a résumé
  const foreign = `user-documents/${job._id}/2026/10/11111111-1111-4111-8111-111111111111-pan.pdf`;
  const r = await visitor.post("/api/job-applications", {
    job: job._id,
    fullName: "QA Foreign Key",
    phone: "9840012347",
    resume: foreign,
  });
  if (r.json?.data?._id) createdApplicationIds.push(r.json.data._id);
  check("P12", "a storage key from another module is rejected as a résumé",
    r.status === 400, `status ${r.status}, message ${JSON.stringify(r.json?.message)}`);
}

{
  const visitor = anonymous(baseUrl, freshIp());
  const r = await visitor.post("/api/job-applications", {
    job: job._id,
    fullName: "QA No Resume",
    phone: "9840012348",
    resume: "Nil",
  });
  if (r.json?.data?._id) createdApplicationIds.push(r.json.data._id);
  check("P13", "a placeholder value is still rejected",
    r.status === 400 && r.json?.message === "Resume upload did not complete",
    `status ${r.status}, message ${JSON.stringify(r.json?.message)}`);
}

{
  const visitor = anonymous(baseUrl, freshIp());
  const r = await visitor.post("/api/job-applications", {
    job: job._id,
    fullName: "QA Wrong Ext",
    phone: "9840012349",
    resume: `job-applications/${job._id}/2026/10/11111111-1111-4111-8111-111111111111-notes.txt`,
  });
  if (r.json?.data?._id) createdApplicationIds.push(r.json.data._id);
  check("P14", "a key with a non-résumé extension is rejected",
    r.status === 400 && r.json?.message === "Resume must be a PDF, DOC or DOCX file",
    `status ${r.status}, message ${JSON.stringify(r.json?.message)}`);
}

/* ---------------- P15: applicants cannot read each other's résumés ---------------- */

{
  const visitor = anonymous(baseUrl, freshIp());
  const sign = await visitor.post("/api/files/sign", { keys: [resumeKey] });
  const list = await visitor.get("/api/job-applications");
  check("P15", "an anonymous applicant cannot sign a résumé or list applications",
    sign.status === 401 && list.status === 401,
    `sign ${sign.status}, list ${list.status}`);
}

/* ---------------- cleanup ---------------- */

{
  const mongoose = (await import("mongoose")).default;
  await mongoose.connect(serverDb);
  const db = mongoose.connection.db;
  const appIds = createdApplicationIds.filter(Boolean).map((id) => new mongoose.Types.ObjectId(String(id)));
  const apps = appIds.length ? await db.collection("jobapplications").deleteMany({ _id: { $in: appIds } }) : { deletedCount: 0 };
  // anything the API accepted under this run's job, in case an id was not echoed
  const byJob = jobId ? await db.collection("jobapplications").deleteMany({ job: new mongoose.Types.ObjectId(String(jobId)) }) : { deletedCount: 0 };
  const jobs = jobId ? await db.collection("jobs").deleteOne({ _id: new mongoose.Types.ObjectId(String(jobId)) }) : { deletedCount: 0 };
  await mongoose.disconnect();
  console.log(`\ncleanup: removed ${apps.deletedCount + byJob.deletedCount} application(s) and ${jobs.deletedCount} QA job`);
}

{
  let gone = 0;
  for (const key of uploadedKeys) {
    const r = await admin.delete(`/api/files/${key}`);
    if (r.status === 200) gone += 1;
  }
  console.log(`cleanup: removed ${gone}/${uploadedKeys.length} QA storage object(s)`);
}

const failed = results.filter((r) => !r.passed);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
if (failed.length) {
  console.log("\nFAILED:");
  for (const f of failed) console.log(`  ${f.id} ${f.title}\n    ${f.detail}`);
  process.exit(1);
}
console.log("public careers application flow verified");
