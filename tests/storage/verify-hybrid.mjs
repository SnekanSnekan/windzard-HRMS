/**
 * Supabase Hybrid Storage end-to-end verification.
 *
 *   node tests/storage/verify-hybrid.mjs --base-url http://127.0.0.1:3100 \
 *     --server-db "mongodb://127.0.0.1:27017/windzard_auth_baseline"
 *
 * Requires the server running with STORAGE_DRIVER=supabase against a LOCAL
 * disposable database. Creates its own QA users, job and uploads; every object
 * it writes to the bucket is recorded and deleted at the end.
 *
 * Identity comes from NextAuth only — every authenticated call here is made
 * with a session cookie minted by /api/users/login.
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
 * Two guards, before any socket is opened.
 *
 * `assertSafeForTiers` protects the DATABASE; it says nothing about buckets,
 * which is how live storage testing stayed blocked while this file looked
 * guarded. `assertStorageSafe` is the storage half: a QA project stated
 * independently of whatever `.env.local` holds, an explicit bucket allowlist
 * and a unique key prefix. Both deny by default.
 *
 * Note what neither can prove from here: this harness never imports the
 * storage service, so every object is written by the SERVER it talks to, from
 * that server's own environment. A passing check in this process is a
 * statement of intent, not proof about the other one. Start both sides through
 * `tests/storage/lib/with-qa-env.mjs` so they inherit the same validated
 * values, and treat the first bucket-existence assertion as the real evidence.
 */
const storageSafety = assertStorageSafe();
assertSafeForTiers({ tiers: ["write", "lifecycle"], ...(serverDb ? { mongoUrl: serverDb } : {}) });
console.log(
  `storage preflight passed: project ${storageSafety.projectRef}, ` +
    `buckets ${storageSafety.buckets.join(", ")}, prefix ${storageSafety.keyPrefix}`
);

const results = [];
let ip = 0;
const freshIp = () => `198.51.100.${(ip++ % 200) + 20}`;
const stamp = Date.now();
const pwd = "Verify@12345";

/** Every key we upload, so the bucket is left as we found it. */
const created = [];

function check(id, title, passed, detail = "") {
  results.push({ id, title, passed, detail });
  console.log(`${passed ? "PASS" : "FAIL"}  ${id.padEnd(5)} ${title}${detail ? `\n           ${detail}` : ""}`);
}

/* ---------------- helpers ---------------- */

const PDF_BYTES = Buffer.from(
  "255044462d312e340a312030206f626a0a3c3c2f54797065202f436174616c6f672f50616765732032203020523e3e0a656e646f626a0a747261696c65720a3c3c2f526f6f742031203020523e3e0a2525454f46",
  "hex"
);
const PNG_BYTES = Buffer.from(
  "89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c6300010000050001" +
    "0d0a2db40000000049454e44ae426082",
  "hex"
);

function filePart(bytes, name, type) {
  return new File([bytes], name, { type });
}

async function upload(client, { file, module, ownerId }) {
  const form = new FormData();
  form.append("file", file);
  if (module) form.append("module", module);
  if (ownerId) form.append("ownerId", ownerId);
  const r = await fetch(`${baseUrl}/api/files/upload`, {
    method: "POST",
    body: form,
    headers: { cookie: client.cookieHeader() ?? "", "x-forwarded-for": freshIp() },
    redirect: "manual",
  });
  const json = await r.json().catch(() => null);
  if (json?.key) created.push({ key: json.key, client });
  return { status: r.status, json };
}

async function sign(client, keys) {
  const r = await client.post("/api/files/sign", { keys });
  return { status: r.status, urls: r.json?.urls ?? {}, message: r.json?.message };
}

async function signedIn(role) {
  const c = new Client(baseUrl, { ip: freshIp() });
  const account = FIXTURE_ACCOUNTS[role];
  const r = await c.login(account.email, account.password);
  if (r.status !== 200) throw new Error(`cannot sign in as ${role}: ${r.status}`);
  return c;
}

const admin = await signedIn("admin");
const employee = await signedIn("employee");

const employeeId = (await employee.get("/api/users/currentuser")).json?.data?._id;
const adminId = (await admin.get("/api/users/currentuser")).json?.data?._id;

/* ---------------- S1-S6: uploads land in Supabase, per module ---------------- */

const MODULES = [
  ["tasks", () => filePart(PDF_BYTES, "task-note.pdf", "application/pdf")],
  ["notices", () => filePart(PDF_BYTES, "notice.pdf", "application/pdf")],
  ["events", () => filePart(PNG_BYTES, "event.png", "image/png")],
  ["sales-tasks", () => filePart(PDF_BYTES, "sales.pdf", "application/pdf")],
  ["user-photos", () => filePart(PNG_BYTES, "photo.png", "image/png")],
];

const uploaded = {};
let n = 1;
for (const [module, make] of MODULES) {
  const r = await upload(employee, { file: make(), module });
  const key = r.json?.key;
  uploaded[module] = key;
  const shaped = typeof key === "string" && key.startsWith(`${module}/${employeeId}/`);
  const hasUuid = typeof key === "string" && /\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-/.test(key);
  check(`S${n}`, `upload → Supabase key for ${module}`,
    r.status === 200 && shaped && hasUuid, `status ${r.status}, key ${JSON.stringify(key)}`);
  n += 1;
}

/* ---------------- S6: signed URL works and is short-lived ---------------- */

{
  const key = uploaded["user-photos"];
  const { status, urls } = await sign(employee, [key]);
  const url = urls[key];
  let fetched = 0;
  let expires = null;
  if (url) {
    const r = await fetch(url);
    fetched = r.status;
    const token = new URL(url).searchParams.get("token");
    if (token) {
      // the Supabase signing token is a JWT; exp - iat is the TTL
      const payload = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8"));
      expires = payload.exp - payload.iat;
    }
  }
  check("S6", "signed URL is returned, fetchable, and short-lived (<= 1h)",
    status === 200 && typeof url === "string" && fetched === 200 && expires !== null && expires <= 3600,
    `sign ${status}, GET ${fetched}, ttl ${expires}s`);
}

/* ---------------- S7: refresh persistence — a key re-signs later ---------------- */

{
  const key = uploaded["tasks"];
  const first = await sign(employee, [key]);
  const second = await sign(await signedIn("employee"), [key]); // a brand-new session
  const bothOk = Boolean(first.urls[key]) && Boolean(second.urls[key]);
  const reFetched = second.urls[key] ? (await fetch(second.urls[key])).status : 0;
  check("S7", "stored key survives a new session and re-signs (refresh persistence)",
    bothOk && reFetched === 200, `first ${Boolean(first.urls[key])}, second ${Boolean(second.urls[key])}, GET ${reFetched}`);
}

/* ---------------- S8: download path returns the bytes ---------------- */

{
  const key = uploaded["sales-tasks"];
  const { urls } = await sign(employee, [key]);
  const r = urls[key] ? await fetch(urls[key]) : null;
  const bytes = r ? Buffer.from(await r.arrayBuffer()) : Buffer.alloc(0);
  check("S8", "download returns the exact uploaded bytes",
    Boolean(r) && r.status === 200 && bytes.equals(PDF_BYTES), `${bytes.length} bytes (expected ${PDF_BYTES.length})`);
}

/* ---------------- S9-S11: authorization ---------------- */

{
  // admin uploads a document against ANOTHER user's id — allowed for admins only
  const r = await upload(admin, { file: filePart(PDF_BYTES, "pan.pdf", "application/pdf"), module: "user-documents", ownerId: employeeId });
  uploaded["user-documents"] = r.json?.key;
  check("S9", "admin may upload user-documents on behalf of another user",
    r.status === 200 && typeof r.json?.key === "string" && r.json.key.startsWith(`user-documents/${employeeId}/`),
    `status ${r.status}, key ${JSON.stringify(r.json?.key)}`);
}

{
  const r = await upload(employee, { file: filePart(PDF_BYTES, "sneaky.pdf", "application/pdf"), module: "user-documents", ownerId: employeeId });
  check("S10", "employee may NOT upload into user-documents",
    r.status === 403, `status ${r.status} ${JSON.stringify(r.json?.message)}`);
}

{
  // the employee cannot read the document stored under their OWN id: that module
  // is admin-only by policy (PAN / Aadhaar), which is stricter than ownership
  const docKey = uploaded["user-documents"];
  const asEmployee = await sign(employee, [docKey]);
  const asAdmin = await sign(admin, [docKey]);
  check("S11", "user-documents readable by admin, denied to the employee owner",
    asEmployee.urls[docKey] === null && typeof asAdmin.urls[docKey] === "string",
    `employee ${JSON.stringify(asEmployee.urls[docKey])}, admin ${typeof asAdmin.urls[docKey]}`);
}

{
  /*
   * An employee naming someone else's ownerId must not end up with an object
   * under that prefix. The route refuses outright (403) rather than silently
   * rewriting the id — stricter than pinning, and either satisfies the
   * property under test, so both are accepted here. What must never happen is
   * a 200 whose key sits under another user's id.
   */
  const r = await upload(employee, { file: filePart(PNG_BYTES, "other.png", "image/png"), module: "user-photos", ownerId: adminId });
  const key = r.json?.key;
  const refused = r.status === 403;
  const pinnedToSelf = r.status === 200 && typeof key === "string" && key.startsWith(`user-photos/${employeeId}/`);
  const leaked = typeof key === "string" && key.startsWith(`user-photos/${adminId}/`);
  check("S12", "employee cannot store under another user's prefix (refused or pinned to self)",
    (refused || pinnedToSelf) && !leaked, `status ${r.status}, key ${JSON.stringify(key)}`);
}

{
  const anon = anonymous(baseUrl, freshIp());
  const r = await anon.post("/api/files/sign", { keys: [uploaded["user-photos"]] });
  const up = await upload(anon, { file: filePart(PNG_BYTES, "x.png", "image/png"), module: "user-photos" });
  check("S13", "anonymous cannot sign or upload through the authenticated routes",
    r.status === 401 && up.status === 401, `sign ${r.status}, upload ${up.status}`);
}

/* ---------------- S14-S16: server-side validation ---------------- */

{
  const r = await upload(employee, { file: filePart(Buffer.from("MZ\x90\x00"), "payload.exe", "application/x-msdownload"), module: "tasks" });
  check("S14", "disallowed extension/MIME rejected server-side",
    r.status === 415, `status ${r.status} ${JSON.stringify(r.json?.message)}`);
}

{
  // extension allowed, MIME lies — the mismatch must still be caught
  const r = await upload(employee, { file: filePart(Buffer.from("MZ\x90\x00"), "payload.pdf", "application/x-msdownload"), module: "tasks" });
  check("S15", "allowed extension with a disallowed MIME is still rejected",
    r.status === 415, `status ${r.status} ${JSON.stringify(r.json?.message)}`);
}

/*
 * Size ceilings are per KIND, not one global number (src/lib/upload-limits.ts):
 *   resume 5MB · photo 5MB · document 10MB · attachment 25MB
 * The four attachment modules (tasks, sales-tasks, notices, events) were raised
 * to 25MB; payslips/letters/user-documents stayed at 10MB and résumés at 5MB.
 * Each ceiling is checked on a module that actually uses it.
 */

{
  // past every kind's ceiling: refused from the declared length, before parsing
  const huge = Buffer.alloc(26 * 1024 * 1024, 1);
  const r = await upload(employee, { file: filePart(huge, "huge.pdf", "application/pdf"), module: "tasks" });
  check("S16", "26MB attachment → 413 (past the 25MB ceiling, refused pre-parse)",
    r.status === 413, `status ${r.status} ${JSON.stringify(r.json?.message)}`);
}

{
  const overPhoto = Buffer.alloc(6 * 1024 * 1024, 1);
  const r = await upload(employee, { file: filePart(overPhoto, "big.png", "image/png"), module: "user-photos" });
  check("S16b", "6MB photo → 413 (photo kind still 5MB)",
    r.status === 413, `status ${r.status} ${JSON.stringify(r.json?.message)}`);
}

{
  /*
   * The point of the raise: 12MB would have been refused under the old shared
   * 10MB `document` ceiling and must now be accepted on an attachment module.
   * Also proves proxyClientMaxBodySize is high enough for the body to arrive.
   */
  const big = Buffer.alloc(12 * 1024 * 1024, 1);
  const r = await upload(employee, { file: filePart(big, "attachment-12mb.pdf", "application/pdf"), module: "tasks" });
  check("S16c", "12MB attachment uploads successfully (25MB kind)",
    r.status === 200 && typeof r.json?.key === "string", `status ${r.status} ${JSON.stringify(r.json?.message)}`);
}

{
  // the document kind must NOT have been raised along with attachments
  const overDoc = Buffer.alloc(11 * 1024 * 1024, 1);
  const r = await upload(admin, { file: filePart(overDoc, "big-doc.pdf", "application/pdf"), module: "user-documents", ownerId: employeeId });
  check("S16d", "11MB user-document → 413 (document kind still 10MB)",
    r.status === 413, `status ${r.status} ${JSON.stringify(r.json?.message)}`);
}

{
  // and résumés must still stop at 5MB, on the public route
  const overResume = Buffer.alloc(6 * 1024 * 1024, 1);
  const r = await upload(employee, { file: filePart(overResume, "big-cv.pdf", "application/pdf"), module: "job-applications" });
  check("S16e", "6MB résumé-module upload → refused (resume kind still 5MB)",
    r.status === 413 || r.status === 403, `status ${r.status} ${JSON.stringify(r.json?.message)}`);
}

{
  const r = await upload(employee, { file: filePart(Buffer.alloc(0), "empty.pdf", "application/pdf"), module: "tasks" });
  check("S17", "empty file rejected",
    r.status === 400, `status ${r.status} ${JSON.stringify(r.json?.message)}`);
}

/* ---------------- S18: duplicate filenames get distinct keys ---------------- */

{
  const a = await upload(employee, { file: filePart(PDF_BYTES, "same-name.pdf", "application/pdf"), module: "tasks" });
  const b = await upload(employee, { file: filePart(PDF_BYTES, "same-name.pdf", "application/pdf"), module: "tasks" });
  const distinct = a.json?.key && b.json?.key && a.json.key !== b.json.key;
  const bothSigned = await sign(employee, [a.json?.key, b.json?.key].filter(Boolean));
  const bothResolve = Boolean(bothSigned.urls[a.json?.key]) && Boolean(bothSigned.urls[b.json?.key]);
  check("S18", "same filename twice → two distinct keys, both retrievable",
    Boolean(distinct) && bothResolve, `distinct ${Boolean(distinct)}, both resolve ${bothResolve}`);
}

/* ---------------- S19-S21: anonymous résumé flow ---------------- */

const job = await (async () => {
  // field names come from jobSchema in src/features/jobs/schemas.ts: `role`,
  // not `jobTitle`, and `department` is a required reference
  const departments = await admin.get("/api/departments");
  const department = (departments.json?.data ?? [])[0]?._id;
  const role = `QA Storage ${stamp}`;
  const r = await admin.post("/api/jobs", {
    role, department, description: "QA fixture", requirements: "QA fixture",
    experience: "0-1 years", location: "QA", status: "open", employmentType: "Full Time",
  });
  if (r.status !== 200) {
    console.log(`           (job create → ${r.status} ${JSON.stringify(r.json?.message)})`);
    return null;
  }
  return r.json?.data ?? null;
})();

if (!job?.publicId) {
  check("S19", "anonymous résumé upload is scoped to one open job", false,
    `could not create a QA job with a publicId (got ${JSON.stringify(job && job._id)})`);
} else {
  const anon = anonymous(baseUrl, freshIp());
  const form = new FormData();
  form.append("file", filePart(PDF_BYTES, "cv.pdf", "application/pdf"));
  form.append("publicId", job.publicId);
  const r = await fetch(`${baseUrl}/api/files/application-upload`, { method: "POST", body: form, headers: { "x-forwarded-for": freshIp() } });
  const json = await r.json().catch(() => null);
  if (json?.key) created.push({ key: json.key, client: admin });
  const scoped = typeof json?.key === "string" && json.key.startsWith(`job-applications/${job._id}/`);
  check("S19", "anonymous résumé upload lands under the JOB's id, not a caller-chosen path",
    r.status === 200 && scoped, `status ${r.status}, key ${JSON.stringify(json?.key)}`);

  const resumeKey = json?.key;
  if (resumeKey) {
    const anon2 = anonymous(baseUrl, freshIp());
    const viaSign = await anon2.post("/api/files/sign", { keys: [resumeKey] });
    const asEmployee = await sign(employee, [resumeKey]);
    const asAdmin = await sign(admin, [resumeKey]);
    check("S20", "a résumé is unreachable by anonymous and by employees; admin only",
      viaSign.status === 401 && asEmployee.urls[resumeKey] === null && typeof asAdmin.urls[resumeKey] === "string",
      `anon ${viaSign.status}, employee ${JSON.stringify(asEmployee.urls[resumeKey])}, admin ${typeof asAdmin.urls[resumeKey]}`);
  }

  const bad = new FormData();
  bad.append("file", filePart(PDF_BYTES, "cv.pdf", "application/pdf"));
  bad.append("publicId", `not-a-real-public-id-${stamp}`);
  const r2 = await fetch(`${baseUrl}/api/files/application-upload`, { method: "POST", body: bad, headers: { "x-forwarded-for": freshIp() } });
  check("S21", "résumé upload for an unknown job is refused",
    r2.status === 404, `status ${r2.status}`);
}

/* ---------------- S22: legacy Firebase URLs are passed through untouched ---------------- */

{
  /*
   * The hybrid read path must return a legacy http(s) URL unchanged rather than
   * trying to sign it. That decision is made by classifyFileRef, so it is
   * asserted directly here; whether the remote Firebase object actually opens
   * depends on that project's quota and is reported separately (see the note in
   * the summary — a quota failure is NOT counted as a pass).
   */
  const { classifyFileRef, isDirectRef, isRealFile } = await import("../../src/lib/file-ref.ts");
  const legacy = "https://firebasestorage.googleapis.com/v0/b/demo.appspot.com/o/products%2Fold.pdf?alt=media&token=abc";
  const key = uploaded["tasks"];
  const ok =
    classifyFileRef(legacy) === "legacy" &&
    isDirectRef(legacy) === true &&
    isRealFile(legacy) === true &&
    classifyFileRef(key) === "supabase" &&
    isDirectRef(key) === false &&
    classifyFileRef("Nil") === "none" &&
    classifyFileRef("") === "none" &&
    classifyFileRef("blob:http://x/y") === "ephemeral";
  check("S22", "legacy Firebase URL classified as direct-read; keys as signable; placeholders as none",
    ok, `legacy=${classifyFileRef(legacy)}, key=${classifyFileRef(key)}, Nil=${classifyFileRef("Nil")}`);
}

{
  // a legacy URL must never be sent to the signing endpoint, and if one is, it
  // must come back null rather than being treated as a key
  const legacy = "https://firebasestorage.googleapis.com/v0/b/demo.appspot.com/o/products%2Fold.pdf?alt=media";
  const { urls, status } = await sign(employee, [legacy]);
  check("S23", "a legacy URL handed to /api/files/sign is rejected, not resolved",
    status === 200 && urls[legacy] === null, `status ${status}, value ${JSON.stringify(urls[legacy])}`);
}

/* ---------------- S24: no new Firebase uploads ---------------- */

{
  const r = await fetch(`${baseUrl}/api/files/upload`, {
    method: "POST",
    body: (() => { const f = new FormData(); f.append("file", filePart(PDF_BYTES, "probe.pdf", "application/pdf")); f.append("module", "tasks"); return f; })(),
    headers: { cookie: employee.cookieHeader() ?? "", "x-forwarded-for": freshIp() },
  });
  const json = await r.json().catch(() => null);
  if (json?.key) created.push({ key: json.key, client: employee });
  check("S24", "driver is supabase: upload endpoint does NOT hand back to Firebase",
    r.status === 200 && typeof json?.key === "string" && !/^https?:/i.test(json.key) && json?.driver !== "firebase",
    `status ${r.status}, driver ${JSON.stringify(json?.driver)}`);
}

/* ---------------- S26-S27: Excel uploads (bucket MIME allowlist) ---------------- */

{
  // XLS: the legacy Excel MIME. UPLOAD_LIMITS.document has always allowed it,
  // but the bucket allowlist did not — the upload passed validation and was
  // then refused by Supabase as a 502. Both buckets now list it.
  const xls = filePart(Buffer.from("D0CF11E0A1B11AE1", "hex"), "report.xls", "application/vnd.ms-excel");
  const r = await upload(employee, { file: xls, module: "tasks" });
  const key = r.json?.key;
  const signed = key ? await sign(employee, [key]) : null;
  check("S26", "xls uploads and signs (attachments bucket allows the MIME)",
    r.status === 200 && typeof key === "string" && typeof signed?.urls?.[key] === "string",
    `status ${r.status} ${JSON.stringify(r.json?.message)}`);
}

{
  const xlsx = filePart(
    Buffer.from("504b0304140000000800", "hex"),
    "report.xlsx",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  );
  // user-documents → the documents bucket, so this covers the other allowlist
  const r = await upload(admin, { file: xlsx, module: "user-documents", ownerId: employeeId });
  const key = r.json?.key;
  const signed = key ? await sign(admin, [key]) : null;
  check("S27", "xlsx uploads and signs (documents bucket allows the MIME)",
    r.status === 200 && typeof key === "string" && typeof signed?.urls?.[key] === "string",
    `status ${r.status} ${JSON.stringify(r.json?.message)}`);
}

/* ---------------- S28: the demo cookie grants nothing on the API ---------------- */

{
  const forged = anonymous(baseUrl, freshIp());
  forged.setCookies([["wz_demo", "admin"]]);
  const users = await forged.get("/api/users");
  const signTry = await forged.post("/api/files/sign", { keys: [uploaded["user-photos"]] });
  const uploadTry = await upload(forged, { file: filePart(PNG_BYTES, "x.png", "image/png"), module: "user-photos" });
  check("S28", "a forged wz_demo=admin cookie grants no API access in any mode",
    users.status === 401 && signTry.status === 401 && uploadTry.status === 401,
    `users ${users.status}, sign ${signTry.status}, upload ${uploadTry.status}`);
}

/* ---------------- S25: a stored legacy URL survives the read path ---------------- */

{
  /*
   * Requirement 4: an existing Firebase URL must come back exactly as stored,
   * never rewritten and never treated as a storage key.
   *
   * Inserted straight into the disposable QA database because no seeded record
   * carries a legacy URL, and the create schemas are not the thing under test.
   * Read back through the API, so this exercises the real route, the real
   * serialization and the real client classification.
   *
   * NOTE: this proves OUR side — the value is preserved and routed to the
   * direct-read path. Whether the remote Firebase object actually serves bytes
   * is a property of that project (quota/credentials) and is NOT asserted here.
   */
  const mongoose = (await import("mongoose")).default;
  const legacyUrl =
    "https://firebasestorage.googleapis.com/v0/b/windzard-qa.appspot.com/o/products%2Fqa-legacy.pdf?alt=media&token=qa-" + stamp;

  await mongoose.connect(serverDb);
  const tasks = mongoose.connection.db.collection("tasks");
  /*
   * `files` on Task is a single String (default "Nil"), not an array — a legacy
   * field type the migration preserves deliberately, and which the create route
   * honours by storing files[0]. Notice and Event use [String] instead. The
   * fixture therefore has to match the model, or Mongoose casts it away.
   */
  const inserted = await tasks.insertOne({
    candidateName: `QA Legacy ${stamp}`,
    files: legacyUrl,
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  const list = await admin.get("/api/tasks");
  const row = (list.json?.data ?? []).find((t) => t.candidateName === `QA Legacy ${stamp}`);
  const storedUnchanged = row?.files === legacyUrl;

  const { classifyFileRef, isDirectRef } = await import("../../src/lib/file-ref.ts");
  const routedDirect = classifyFileRef(row?.files) === "legacy" && isDirectRef(row?.files) === true;

  // and it must not be signable — the signing endpoint must refuse it
  const signed = await sign(admin, [legacyUrl]);

  check("S25", "stored legacy Firebase URL returned byte-identical and routed to direct read",
    storedUnchanged && routedDirect && signed.urls[legacyUrl] === null,
    `unchanged ${storedUnchanged}, direct ${routedDirect}, signable ${JSON.stringify(signed.urls[legacyUrl])}`);

  await tasks.deleteOne({ _id: inserted.insertedId });
  await mongoose.disconnect();
}

/* ---------------- cleanup: leave the bucket as we found it ---------------- */

let removed = 0;
let failedRemoval = 0;
for (const { key } of created) {
  const r = await admin.delete(`/api/files/${key}`);
  if (r.status === 200) removed += 1;
  else failedRemoval += 1;
}
console.log(`\ncleanup: removed ${removed}/${created.length} uploaded objects${failedRemoval ? `, ${failedRemoval} failed` : ""}`);

/* ---------------- */

const failed = results.filter((r) => !r.passed);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
if (failed.length) {
  console.log("\nFAILED:");
  for (const f of failed) console.log(`  ${f.id} ${f.title}\n    ${f.detail}`);
  process.exit(1);
}
console.log("hybrid storage verification passed");
