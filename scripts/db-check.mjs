/**
 * Read-only health check for the Postgres side of the hybrid store.
 *
 *   pnpm db:check
 *
 * Reports which mode the app will run in, then connects to DATABASE_URL and
 * checks the migration has been applied. Writes nothing.
 */
import postgres from "postgres";

const mask = (url) => url.replace(/\/\/([^:/@]+)(:[^@]*)?@/, "//$1:****@");
const ok = (label, detail = "") => console.log(`  ✔ ${label}${detail ? ` — ${detail}` : ""}`);
const bad = (label, detail = "") => console.log(`  ✖ ${label}${detail ? ` — ${detail}` : ""}`);

const url = process.env.DATABASE_URL;
const cutoverRaw = process.env.DB_CUTOVER_AT?.trim();
const cutover = cutoverRaw ? new Date(cutoverRaw) : null;
const cutoverValid = cutover && !Number.isNaN(cutover.getTime());

console.log("\nMode");
if (url) ok("DATABASE_URL", mask(url));
else bad("DATABASE_URL not set");
if (cutoverValid) ok("DB_CUTOVER_AT", `${cutoverRaw}  (= ${cutover.toISOString()} UTC)`);
else bad("DB_CUTOVER_AT", cutoverRaw ? `"${cutoverRaw}" is not a date` : "not set");
console.log(`  → the app runs ${url && cutoverValid ? "HYBRID (MongoDB before the cutover, PostgreSQL after)" : "MONGO-ONLY"}`);

if (!url) process.exit(1);

console.log("\nPostgreSQL");
const sql = postgres(url, { max: 1, prepare: false, connect_timeout: 10 });
let failed = false;
try {
  const [{ version }] = await sql`select version()`;
  ok("connected", version.split(",")[0]);

  const [table] = await sql`
    select c.relrowsecurity as rls
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relname = 'attendance'`;
  if (!table) {
    failed = true;
    bad("table public.attendance missing", "run: pnpm db:migrate");
  } else {
    const [{ count }] = await sql`select count(*)::int as count from attendance`;
    ok("table public.attendance", `${count} rows`);
    if (table.rls) ok("row level security on");
    else bad("row level security OFF", "the Supabase Data API can read this table");

    const indexes = await sql`select indexname from pg_indexes where tablename = 'attendance'`;
    const names = new Set(indexes.map((row) => row.indexname));
    for (const name of ["attendance_user_created_idx", "attendance_created_idx", "attendance_user_day_uq"]) {
      if (names.has(name)) ok(`index ${name}`);
      else {
        failed = true;
        bad(`index ${name} missing`);
      }
    }
  }
} catch (error) {
  failed = true;
  bad("query failed", error instanceof Error ? error.message : String(error));
} finally {
  await sql.end({ timeout: 5 });
}
console.log("");
process.exit(failed ? 1 : 0);
