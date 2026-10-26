/**
 * Abandoned-upload collector.
 *
 *   node scripts/storage-gc.mjs                      # dry run, reports only
 *   node scripts/storage-gc.mjs --older-than-hours 48
 *   node scripts/storage-gc.mjs --confirm             # actually deletes
 *
 * Direct-to-Supabase uploads land in the bucket the moment the browser PUTs
 * them, which is BEFORE the user presses Save. Abandon the form — close the
 * tab, hit cancel, lose the connection — and the object stays with nothing
 * pointing at it. This finds those and nothing else.
 *
 * SAFETY, in the order the checks run. Each one alone would be enough to
 * prevent the disaster; together they make it very hard to delete a real file:
 *
 *  1. DRY RUN BY DEFAULT. Deleting needs --confirm. No flag, no deletion.
 *  2. REFERENCED OBJECTS ARE NEVER CANDIDATES. Every file-bearing field of
 *     every collection is read first and the keys collected.
 *  3. AGE FLOOR. An object younger than --older-than-hours (default 24) is
 *     never a candidate, so an upload in progress, or one sitting in an open
 *     form, is safe.
 *  4. ABORT ON A SUSPICIOUS SCAN. If the database yields no references at all
 *     while the buckets hold objects, that is treated as a broken scan rather
 *     than an empty database, and nothing is deleted.
 *  5. ABORT ON A LARGE BLAST RADIUS. If more than --max-delete objects (default
 *     50) would go, it stops and asks to be re-run with a higher ceiling, so a
 *     mistake cannot quietly remove thousands.
 *  6. The MongoDB connection must succeed. A failed read is an error, never an
 *     empty reference set.
 *
 * It does not touch legacy Firebase files: those live in Firebase, not in these
 * buckets, and their http(s) URLs are not storage keys.
 */

import mongoose from "mongoose";
import { readFileSync } from "node:fs";

/* ---------------- configuration ---------------- */

for (const file of [".env.local", ".env"]) {
  try {
    for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
      const match = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
      if (match && !process.env[match[1]]) process.env[match[1]] = match[2].replace(/^["']|["']$/g, "");
    }
  } catch {
    /* absent is fine */
  }
}

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : fallback;
};
const has = (name) => process.argv.includes(`--${name}`);

const CONFIRM = has("confirm");
const OLDER_THAN_HOURS = Number(arg("older-than-hours", "24"));
const MAX_DELETE = Number(arg("max-delete", "50"));

const MONGO_URL = process.env.mongo_url;
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const BUCKETS = [
  process.env.SUPABASE_STORAGE_BUCKET_DOCUMENTS || "hrms-documents",
  process.env.SUPABASE_STORAGE_BUCKET_ATTACHMENTS || "hrms-attachments",
];

if (!MONGO_URL || !SUPABASE_URL || !SERVICE_KEY) {
  console.error("storage-gc: mongo_url, NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must all be set.");
  process.exit(1);
}
if (!Number.isFinite(OLDER_THAN_HOURS) || OLDER_THAN_HOURS < 1) {
  console.error("storage-gc: --older-than-hours must be at least 1.");
  process.exit(1);
}

const origin = new URL(SUPABASE_URL).origin;
const headers = { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, "content-type": "application/json" };

/*
 * Every field that can hold a storage key, by collection.
 *
 * Kept explicit rather than inferred: a collection missed here would have its
 * files treated as unreferenced, which is exactly the mistake this script must
 * not make. Add a row whenever a new file-bearing field appears — the
 * self-check below also warns when a collection in the database is absent from
 * this map.
 */
const REFERENCE_FIELDS = {
  tasks: ["files"],
  notices: ["files"],
  events: ["files"],
  saletasks: ["files"],
  jobapplications: ["resume"],
  users: ["photo", "documentChecklist"],
  payslips: ["payslip", "files"],
  employeeletters: ["files"],
  lettersnapshots: ["files"],
};

/* ---------------- storage ---------------- */

async function listObjects(bucket) {
  const out = [];
  const walk = async (prefix, depth) => {
    if (depth > 6) return;
    const response = await fetch(`${origin}/storage/v1/object/list/${bucket}`, {
      method: "POST",
      headers,
      body: JSON.stringify({ prefix, limit: 1000, sortBy: { column: "name", order: "asc" } }),
    });
    if (!response.ok) throw new Error(`list ${bucket}/${prefix} → ${response.status}`);
    for (const entry of await response.json()) {
      const path = prefix ? `${prefix}/${entry.name}` : entry.name;
      // a row with an id is an object; without one it is a folder
      if (entry.id) out.push({ key: path, createdAt: entry.created_at, size: entry.metadata?.size ?? 0 });
      else await walk(path, depth + 1);
    }
  };
  await walk("", 0);
  return out;
}

async function removeObjects(bucket, keys) {
  const response = await fetch(`${origin}/storage/v1/object/${bucket}`, {
    method: "DELETE",
    headers,
    body: JSON.stringify({ prefixes: keys }),
  });
  if (!response.ok) throw new Error(`delete from ${bucket} → ${response.status} ${await response.text()}`);
  return keys.length;
}

/* ---------------- references ---------------- */

/** Every storage key the database points at, from every known field. */
async function collectReferencedKeys(db) {
  const referenced = new Set();
  const collections = new Set((await db.listCollections().toArray()).map((c) => c.name));

  for (const [collection, fields] of Object.entries(REFERENCE_FIELDS)) {
    if (!collections.has(collection)) continue;
    const projection = Object.fromEntries(fields.map((field) => [field, 1]));
    for await (const doc of db.collection(collection).find({}, { projection })) {
      for (const field of fields) {
        const value = doc[field];
        for (const entry of Array.isArray(value) ? value : [value]) {
          if (typeof entry === "string" && entry.includes("/")) referenced.add(entry.trim());
        }
      }
    }
  }

  // a collection holding files that nobody told this script about
  const unmapped = [...collections].filter(
    (name) => !REFERENCE_FIELDS[name] && !name.startsWith("system.") && name !== "ratelimits"
  );
  return { referenced, unmapped };
}

/* ---------------- run ---------------- */

console.log(`storage-gc  ${CONFIRM ? "DELETE MODE" : "dry run"}  (age floor ${OLDER_THAN_HOURS}h, max ${MAX_DELETE})`);

await mongoose.connect(MONGO_URL);
const db = mongoose.connection.db;
console.log(`  database: ${mongoose.connection.host}/${mongoose.connection.name}`);

const { referenced, unmapped } = await collectReferencedKeys(db);
console.log(`  referenced keys in database: ${referenced.size}`);
if (unmapped.length) {
  console.log(`  note: collections not in REFERENCE_FIELDS (ignored): ${unmapped.join(", ")}`);
}

const cutoff = Date.now() - OLDER_THAN_HOURS * 3_600_000;
let totalObjects = 0;
const candidates = [];

for (const bucket of BUCKETS) {
  const objects = await listObjects(bucket);
  totalObjects += objects.length;
  for (const object of objects) {
    if (referenced.has(object.key)) continue; // safety 2
    const created = Date.parse(object.createdAt ?? "");
    if (!Number.isFinite(created) || created > cutoff) continue; // safety 3
    candidates.push({ bucket, ...object });
  }
  console.log(`  ${bucket}: ${objects.length} object(s)`);
}

/* safety 4: no references at all, but objects exist → assume a broken scan */
if (referenced.size === 0 && totalObjects > 0) {
  console.error(
    "\nABORT: the database yielded no file references while the buckets hold objects.\n" +
      "That is far more likely to be a scan problem than a genuinely empty database,\n" +
      "so nothing has been deleted. Check REFERENCE_FIELDS against the models."
  );
  await mongoose.disconnect();
  process.exit(2);
}

/*
 * safety 7: the database must be the one that OWNS this storage.
 *
 * This is the mistake that would actually destroy data. Point the script at a
 * local QA database while the Supabase credentials name the shared project and
 * every real file looks abandoned, because nothing in the QA database refers to
 * it. The age floor hides that for a day and then stops hiding it.
 *
 * A local database paired with a remote bucket is almost never a real
 * production pairing, so deletion is refused outright. Reporting is still
 * allowed, because seeing the list is useful and harmless.
 */
const dbIsLocal = /(^|@|\/\/)(localhost|127\.0\.0\.1|\[::1\])(:|\/)/.test(MONGO_URL);
const storageIsRemote = !/localhost|127\.0\.0\.1/.test(origin);
const mismatched = dbIsLocal && storageIsRemote;

if (mismatched && CONFIRM) {
  console.error(
    "\nABORT: refusing to delete.\n" +
      `  database: LOCAL (${mongoose.connection.host})\n` +
      `  storage : REMOTE (${origin})\n\n` +
      "A local database cannot vouch for a remote bucket's files: everything the\n" +
      "other environment uploaded would look abandoned. Run this with the database\n" +
      "that belongs to this storage."
  );
  await mongoose.disconnect();
  process.exit(2);
}
if (mismatched) {
  console.log(
    "\n  WARNING: local database with remote storage — reporting only.\n" +
      "  Files owned by another environment will appear unreferenced below.\n" +
      "  Deletion is refused for this pairing."
  );
}

console.log(`\nunreferenced and older than ${OLDER_THAN_HOURS}h: ${candidates.length}`);
for (const c of candidates.slice(0, 20)) {
  console.log(`  ${c.bucket}  ${c.key}  (${Math.round(c.size / 1024)} KB, ${c.createdAt})`);
}
if (candidates.length > 20) console.log(`  … and ${candidates.length - 20} more`);

if (candidates.length === 0) {
  console.log("\nnothing to collect.");
  await mongoose.disconnect();
  process.exit(0);
}

/*
 * safety 8: a plausible amount of rubbish, not a plausible catastrophe.
 *
 * Abandoned uploads are a trickle — a few forms left unsaved. If a large share
 * of everything in the buckets looks unreferenced, the likelier explanation is
 * a wrong database or a missing REFERENCE_FIELDS entry, not that most of the
 * company's files were abandoned.
 */
const unreferencedShare = totalObjects > 0 ? candidates.length / totalObjects : 0;
if (CONFIRM && unreferencedShare > 0.2 && candidates.length > 5) {
  console.error(
    `\nABORT: ${candidates.length} of ${totalObjects} objects (${Math.round(unreferencedShare * 100)}%) look unreferenced.\n` +
      "Abandoned uploads are normally a small fraction. This looks more like the\n" +
      "wrong database, or a file-bearing field missing from REFERENCE_FIELDS.\n" +
      "Nothing has been deleted."
  );
  await mongoose.disconnect();
  process.exit(2);
}

/* safety 5 */
if (candidates.length > MAX_DELETE) {
  console.error(
    `\nABORT: ${candidates.length} candidates exceeds --max-delete ${MAX_DELETE}.\n` +
      "Review the list above, then re-run with a higher --max-delete if it is genuinely correct."
  );
  await mongoose.disconnect();
  process.exit(2);
}

/* safety 1 */
if (!CONFIRM) {
  console.log(
    mismatched
      ? "\ndry run: nothing deleted — and --confirm would be REFUSED for this\n" +
          "database/storage pairing. The objects above belong to another environment."
      : "\ndry run: nothing deleted. Re-run with --confirm to delete the objects listed above."
  );
  await mongoose.disconnect();
  process.exit(0);
}

let deleted = 0;
for (const bucket of BUCKETS) {
  const keys = candidates.filter((c) => c.bucket === bucket).map((c) => c.key);
  if (keys.length) deleted += await removeObjects(bucket, keys);
}
console.log(`\ndeleted ${deleted} abandoned object(s).`);

await mongoose.disconnect();
