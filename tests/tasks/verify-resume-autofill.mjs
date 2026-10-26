/**
 * Résumé auto-fill and the "Nil" fix, end to end.
 *
 *   node tests/tasks/verify-resume-autofill.mjs --base-url http://127.0.0.1:3100 \
 *     --server-db "mongodb://127.0.0.1:27017/windzard_auth_baseline"
 *
 * Needs the server running with STORAGE_DRIVER=supabase against a LOCAL
 * disposable database. Creates QA tasks and storage objects and removes both at
 * the end.
 *
 * Every authenticated call uses a NextAuth session cookie from
 * /api/users/login — there is no other auth path.
 */

import { Client, anonymous } from "../auth/lib/http.mjs";
import { assertSafeForTiers } from "../auth/lib/preflight.mjs";
import { FIXTURE_ACCOUNTS } from "../auth/cases.mjs";
import { MIME, makeCorruptPdf, makeDocx, makeEmptyPdf, makePdf } from "./lib/fixtures.mjs";

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : fallback;
}

const baseUrl = arg("base-url", "http://127.0.0.1:3100");
const serverDb = arg("server-db", process.env.BASELINE_SERVER_MONGO_URL);
assertSafeForTiers({ tiers: ["write", "lifecycle"], ...(serverDb ? { mongoUrl: serverDb } : {}) });

const results = [];
let ip = 0;
const freshIp = () => `198.51.100.${(ip++ % 200) + 20}`;
const stamp = Date.now();

/** Everything created, for cleanup. */
const uploadedKeys = [];
const createdTaskIds = [];

function check(id, title, passed, detail = "") {
  results.push({ id, title, passed, detail });
  console.log(`${passed ? "PASS" : "FAIL"}  ${id.padEnd(5)} ${title}${detail ? `\n           ${detail}` : ""}`);
}

async function signedIn(role) {
  const c = new Client(baseUrl, { ip: freshIp() });
  const a = FIXTURE_ACCOUNTS[role];
  const r = await c.login(a.email, a.password);
  if (r.status !== 200) throw new Error(`cannot sign in as ${role}: ${r.status}`);
  return c;
}

async function upload(client, bytes, filename, type, module = "tasks") {
  const form = new FormData();
  form.append("file", new File([bytes], filename, { type }));
  form.append("module", module);
  const r = await fetch(`${baseUrl}/api/files/upload`, {
    method: "POST",
    body: form,
    headers: { cookie: client.cookieHeader() ?? "", "x-forwarded-for": freshIp() },
  });
  const json = await r.json().catch(() => null);
  if (json?.key) uploadedKeys.push(json.key);
  if (r.status !== 200) throw new Error(`upload ${filename} -> ${r.status} ${JSON.stringify(json)}`);
  return json.key;
}

const extract = (client, keys) => client.post("/api/tasks/resume-extract", { keys });

const admin = await signedIn("admin");
const employee = await signedIn("employee");
const employeeId = (await employee.get("/api/users/currentuser")).json?.data?._id;
const adminId = (await admin.get("/api/users/currentuser")).json?.data?._id;

/* ---------------- fixture résumés ---------------- */

const PRIYA = [
  "Priya Raman",
  "Email: priya.raman@example.com",
  "Phone: +91 98400 12345",
  "Alternate: 9876543210",
  "Location: Coimbatore",
  "State: Tamil Nadu",
  "Current Company: Acme Analytics",
  "Total Experience: 6 years",
  "Current CTC: 12 LPA",
  "Expected CTC: 18 LPA",
  "Skills: Python, SQL, Power BI",
];
const ARUN = [
  "Arun Kumar",
  "Email: arun.kumar@example.com",
  "Phone: 9123456780",
  "Location: Chennai",
  "Current Company: Globex Systems",
  "Total Experience: 3 years",
  "Skills: Java, Spring Boot, Kafka",
];

/* ---------------- A1: single PDF résumé ---------------- */

let priyaKey;
{
  priyaKey = await upload(admin, await makePdf(PRIYA), "priya-raman.pdf", MIME.pdf);
  const r = await extract(admin, [priyaKey]);
  const draft = r.json?.drafts?.[0];
  const f = draft?.fields ?? {};
  const ok =
    r.status === 200 &&
    draft?.extracted === true &&
    f.candidateName === "Priya Raman" &&
    f.candidateEmail === "priya.raman@example.com" &&
    f.candidatePhone === "9840012345" &&
    f.candidateAlternatePhone === "9876543210" &&
    f.candidateLocation === "Coimbatore" &&
    f.candidateState === "Tamil Nadu" &&
    f.CurrentOrganisation === "Acme Analytics" &&
    f.totalYearsOfExp === "6" &&
    f.currentCtc === "12 LPA" &&
    f.expectedCtc === "18 LPA" &&
    /Python/.test(f.remarks ?? "");
  check("A1", "single PDF résumé: all stated fields extracted correctly",
    ok, `status ${r.status}, fields ${JSON.stringify(f)}`);
}

/* ---------------- A2: multiple résumés, independently ---------------- */

let arunKey;
{
  arunKey = await upload(admin, makeDocx(ARUN), "arun-kumar.docx", MIME.docx);
  const r = await extract(admin, [priyaKey, arunKey]);
  const drafts = r.json?.drafts ?? [];
  const byKey = Object.fromEntries(drafts.map((d) => [d.key, d]));
  const p = byKey[priyaKey]?.fields ?? {};
  const a = byKey[arunKey]?.fields ?? {};
  check("A2", "two résumés (PDF + DOCX) parsed independently, keyed to their own files",
    drafts.length === 2 &&
      p.candidateName === "Priya Raman" &&
      a.candidateName === "Arun Kumar" &&
      a.candidateEmail === "arun.kumar@example.com" &&
      a.candidatePhone === "9123456780" &&
      a.CurrentOrganisation === "Globex Systems" &&
      p.candidateEmail !== a.candidateEmail,
    `${drafts.length} drafts; priya=${JSON.stringify(p.candidateName)}, arun=${JSON.stringify(a.candidateName)}`);
}

/* ---------------- A3: extraction failure never breaks the batch ---------------- */

{
  const corrupt = await upload(admin, makeCorruptPdf(), "broken.pdf", MIME.pdf);
  const blank = await upload(admin, await makeEmptyPdf(), "no-text.pdf", MIME.pdf);
  const r = await extract(admin, [corrupt, blank, priyaKey]);
  const byKey = Object.fromEntries((r.json?.drafts ?? []).map((d) => [d.key, d]));
  const good = byKey[priyaKey];
  const bad = byKey[corrupt];
  const empty = byKey[blank];
  check("A3", "corrupt and text-free files report a reason; the good résumé still parses",
    r.status === 200 &&
      bad?.extracted === false && Object.keys(bad?.fields ?? {}).length === 0 && Boolean(bad?.error) &&
      empty?.extracted === false && Object.keys(empty?.fields ?? {}).length === 0 &&
      good?.extracted === true && good.fields.candidateName === "Priya Raman",
    `corrupt=${JSON.stringify(bad?.error)}, empty=${empty?.extracted}, good=${good?.fields?.candidateName}`);
}

/* ---------------- A4: missing fields are never invented ---------------- */

{
  const sparse = await upload(admin, await makePdf(["Just a line of prose with no contact details at all."]), "sparse.pdf", MIME.pdf);
  const r = await extract(admin, [sparse]);
  const draft = r.json?.drafts?.[0];
  const f = draft?.fields ?? {};
  check("A4", "a résumé with no details yields NO invented fields",
    r.status === 200 && Object.keys(f).length === 0 && (draft?.filled ?? []).length === 0,
    `fields ${JSON.stringify(f)}`);
}

{
  const partial = await upload(admin, await makePdf(["Contact: solo@example.org", "Nothing else is stated here."]), "partial.pdf", MIME.pdf);
  const r = await extract(admin, [partial]);
  const f = r.json?.drafts?.[0]?.fields ?? {};
  check("A5", "a résumé with only an email fills only the email",
    f.candidateEmail === "solo@example.org" && !f.candidateName && !f.candidatePhone && !f.candidateLocation,
    `fields ${JSON.stringify(f)}`);
}

/* ---------------- A6: save reviewed details (with admin corrections) ---------------- */

let savedTaskId;
{
  // the admin corrects the name and location, clears the CTC, keeps the rest
  const reviewed = {
    files: priyaKey,
    candidateName: "Priya Raman Iyer",
    candidateEmail: "priya.raman@example.com",
    candidatePhone: "9840012345",
    candidateLocation: "Madurai",
    candidateState: "Tamil Nadu",
    CurrentOrganisation: "Acme Analytics",
    totalYearsOfExp: "6",
    remarks: "Skills: Python, SQL, Power BI",
  };
  const r = await admin.post("/api/tasks", { assignedTo: employeeId, candidates: [reviewed], manualTask: "Screen for the analytics role" });
  const created = r.json?.newlyCreatedTasks ?? [];
  savedTaskId = created[0]?._id;
  if (savedTaskId) createdTaskIds.push(savedTaskId);

  const row = created[0] ?? {};
  check("A6", "reviewed + corrected details are saved on the task",
    r.status === 200 && created.length === 1 &&
      row.candidateName === "Priya Raman Iyer" &&
      row.candidateLocation === "Madurai" &&
      row.candidateEmail === "priya.raman@example.com" &&
      row.files === priyaKey,
    `status ${r.status}, name ${JSON.stringify(row.candidateName)}, location ${JSON.stringify(row.candidateLocation)}`);
}

/* ---------------- A7-A9: list + refresh shows real values, not Nil ---------------- */

{
  const list = await admin.get("/api/tasks?page=1&limit=50");
  const row = (list.json?.data ?? []).find((t) => t._id === savedTaskId);
  const notNil = row && !["Nil", "nil"].includes(row.candidateName) && !["Nil", "nil"].includes(row.candidateEmail);
  check("A8", "GET /api/tasks returns the saved details (survives save → list → refresh)",
    Boolean(row) && notNil && row.candidateName === "Priya Raman Iyer" && row.candidateLocation === "Madurai",
    `row ${row ? JSON.stringify({ name: row.candidateName, loc: row.candidateLocation }) : "not found"}`);

  // and the fields the admin left blank keep the model's default, untouched
  check("A9", "unset fields still carry the model default (schema unchanged)",
    row?.currentCtc === "Nil" && row?.sourcedFrom === "Nil",
    `currentCtc ${JSON.stringify(row?.currentCtc)}, sourcedFrom ${JSON.stringify(row?.sourcedFrom)}`);

  check("A7", "manualTask stores the TEXT, not Boolean()'s \"true\"/\"false\"",
    row?.manualTask === "Screen for the analytics role",
    `manualTask ${JSON.stringify(row?.manualTask)}`);
}

/* ---------------- A10: employee can edit the candidate details later ---------------- */

{
  const r = await employee.put("/api/tasks", { _id: savedTaskId, candidateLocation: "Trichy", currentCtc: "13 LPA" });
  const after = await employee.get("/api/tasks?page=1&limit=50");
  const row = (after.json?.data ?? []).find((t) => t._id === savedTaskId);
  check("A10", "the assigned employee can edit the candidate details afterwards",
    r.status === 200 && row?.candidateLocation === "Trichy" && row?.currentCtc === "13 LPA",
    `put ${r.status}, location ${JSON.stringify(row?.candidateLocation)}, ctc ${JSON.stringify(row?.currentCtc)}`);
}

/* ---------------- A11: Supabase reference preserved and still openable ---------------- */

{
  const signed = await admin.post("/api/files/sign", { keys: [priyaKey] });
  const url = signed.json?.urls?.[priyaKey];
  const fetched = url ? (await fetch(url)).status : 0;
  check("A11", "the task's file reference is the Supabase key and still signs/opens",
    typeof url === "string" && fetched === 200,
    `url ${typeof url}, GET ${fetched}`);
}

/* ---------------- A12: legacy placeholder rows still work ---------------- */

{
  // legacy shape: files only, no candidates — one placeholder task, as before
  const legacyKey = await upload(admin, await makePdf(["Scanned page, no text layer"]), "legacy.pdf", MIME.pdf);
  const r = await admin.post("/api/tasks", { assignedTo: employeeId, files: [legacyKey] });
  const created = r.json?.newlyCreatedTasks ?? [];
  if (created[0]?._id) createdTaskIds.push(created[0]._id);
  check("A12", "legacy `files` shape still creates one task per file",
    r.status === 200 && created.length === 1 && created[0].files === legacyKey && created[0].candidateName === "Nil",
    `status ${r.status}, name ${JSON.stringify(created[0]?.candidateName)}`);
}

{
  // the display rule that turns those placeholders into "-"
  const { readFileSync } = await import("node:fs");
  const source = readFileSync("src/features/tasks/components/tasks-table.tsx", "utf8");
  const hasRule = /PLACEHOLDERS[\s\S]{0,200}"nil"/.test(source) && /!isPlaceholder\(value\)/.test(source);
  check("A13", "the Tasks table maps legacy placeholders to \"-\" at render time",
    hasRule, hasRule ? "show() filters the placeholder set" : "display rule not found");
}

/* ---------------- A14: no-input guard unchanged ---------------- */

{
  const r = await admin.post("/api/tasks", { assignedTo: employeeId });
  check("A14", "neither candidates nor files → the original 400 message",
    r.status === 400 && r.json?.message === "At least one file is required",
    `status ${r.status} ${JSON.stringify(r.json?.message)}`);
}

/* ---------------- A15-A17: NextAuth permissions ---------------- */

{
  const anon = anonymous(baseUrl, freshIp());
  const r = await anon.post("/api/tasks/resume-extract", { keys: [priyaKey] });
  check("A15", "anonymous cannot read résumés through the extract endpoint",
    r.status === 401, `status ${r.status} ${JSON.stringify(r.json?.message)}`);
}

{
  // job-applications is admin-only: an employee must not be able to read a
  // candidate's résumé by naming its key here
  const resumeKey = `job-applications/${adminId}/2026/10/11111111-1111-4111-8111-111111111111-cv.pdf`;
  const r = await employee.post("/api/tasks/resume-extract", { keys: [resumeKey] });
  const draft = r.json?.drafts?.[0];
  check("A16", "employee cannot extract from an admin-only module's key",
    r.status === 200 && draft?.extracted === false && Object.keys(draft?.fields ?? {}).length === 0 && Boolean(draft?.error),
    `extracted ${draft?.extracted}, error ${JSON.stringify(draft?.error)}`);
}

{
  // an employee creating a task cannot assign it to someone else
  const key = await upload(employee, await makePdf(ARUN), "emp-upload.pdf", MIME.pdf);
  const r = await employee.post("/api/tasks", { assignedTo: adminId, candidates: [{ files: key, candidateName: "Arun Kumar" }] });
  const created = r.json?.newlyCreatedTasks ?? [];
  if (created[0]?._id) createdTaskIds.push(created[0]._id);
  check("A17", "employee's own create is forced to assign to themselves",
    r.status === 200 && String(created[0]?.assignedTo) === String(employeeId),
    `assignedTo ${JSON.stringify(String(created[0]?.assignedTo))} (employee ${employeeId})`);
}

/* ---------------- A18: mass assignment ---------------- */

{
  const key = await upload(admin, await makePdf(PRIYA), "massassign.pdf", MIME.pdf);
  const r = await admin.post("/api/tasks", {
    assignedTo: employeeId,
    candidates: [{ files: key, candidateName: "Probe", createdBy: adminId, _id: "deadbeefdeadbeefdeadbeef", taskStatus: "selected", notAField: "x" }],
  });
  const created = r.json?.newlyCreatedTasks ?? [];
  if (created[0]?._id) createdTaskIds.push(created[0]._id);
  const row = created[0] ?? {};
  check("A18", "unknown keys stripped and ownership is set from the session, not the body",
    r.status === 200 && row._id !== "deadbeefdeadbeefdeadbeef" && String(row.createdBy) === String(adminId) && row.notAField === undefined,
    `_id ${row._id}, createdBy ${String(row.createdBy)}, notAField ${JSON.stringify(row.notAField)}`);
}

/* ---------------- cleanup ---------------- */

{
  const mongoose = (await import("mongoose")).default;
  await mongoose.connect(serverDb);
  const ids = createdTaskIds.filter(Boolean).map((id) => new mongoose.Types.ObjectId(String(id)));
  const removed = ids.length ? await mongoose.connection.db.collection("tasks").deleteMany({ _id: { $in: ids } }) : { deletedCount: 0 };
  await mongoose.disconnect();
  console.log(`\ncleanup: removed ${removed.deletedCount}/${createdTaskIds.length} QA task(s)`);
}

{
  let gone = 0;
  for (const key of uploadedKeys) {
    const r = await admin.delete(`/api/files/${key}`);
    if (r.status === 200) gone += 1;
  }
  console.log(`cleanup: removed ${gone}/${uploadedKeys.length} QA storage object(s)`);
}

/* ---------------- */

const failed = results.filter((r) => !r.passed);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
if (failed.length) {
  console.log("\nFAILED:");
  for (const f of failed) console.log(`  ${f.id} ${f.title}\n    ${f.detail}`);
  process.exit(1);
}
console.log("résumé auto-fill and Nil-fix verification passed");
