/*
 * RBAC migration: creates the two system roles (Admin, Employee) and assigns
 * every user without roles the role(s) for their legacy `userType`.
 *
 *   npm run rbac:migrate                          dry run: prints what it would do, writes nothing
 *   RBAC_MIGRATE_CONFIRM=yes npm run rbac:migrate apply, in one transaction
 *
 * Reads `mongo_url` from .env.local (preferred) or .env. Needs a replica set
 * for the transaction (Atlas is one).
 *
 * Safe to run more than once: users who already have roles are never touched,
 * and a second run on a migrated database changes nothing.
 *
 * Logic: src/server/rbac/migrate.ts.
 */
import mongoose from "mongoose";

import { migrateRbac } from "../src/server/rbac/migrate.ts";

const url = process.env.mongo_url;
if (!url) throw new Error("mongo_url is not set (put it in .env.local or .env)");

// Hand-parsed, not via URL(): its error would quote the whole string, credentials included.
const withoutScheme = url.replace(/^mongodb(\+srv)?:\/\//, "");
const afterCredentials = withoutScheme.slice(withoutScheme.lastIndexOf("@") + 1);
const [hostPart = "", rest = ""] = afterCredentials.split(/\/(.*)/);
const target = `${hostPart.split(",")[0]}/${rest.split("?")[0] || "(default)"}`;

const apply = process.env.RBAC_MIGRATE_CONFIRM === "yes";

await mongoose.connect(url, { serverSelectionTimeoutMS: 20000 });
try {
  console.log(`${apply ? "Migrating" : "Dry run against"} ${target}\n`);
  const report = await migrateRbac(mongoose.connection.db, mongoose.connection.getClient(), { dryRun: !apply });

  const list = (xs) => (xs.length ? xs.join(", ") : "none");
  console.log(`System roles   created: ${list(report.roles.created)} · updated: ${list(report.roles.updated)} · unchanged: ${list(report.roles.unchanged)}`);
  console.log(`Users          → Admin + Employee: ${report.users.admin} · → Employee: ${report.users.employee} · already have roles: ${report.users.alreadyAssigned}`);
  console.log(`Permissions version: ${report.permissionsVersion.before ?? "(none)"} → ${report.permissionsVersion.after ?? "(none)"}`);

  if (!apply) console.log(`\nNothing was written. Re-run with RBAC_MIGRATE_CONFIRM=yes to apply.`);
  else console.log(`\nDone.`);
} finally {
  await mongoose.disconnect();
}
