/**
 * Runs a command with the QA storage configuration, and only after the
 * storage preflight has authorised it.
 *
 *   node tests/storage/lib/with-qa-env.mjs -- npm run dev -- -p 3100
 *   node tests/storage/lib/with-qa-env.mjs -- node tests/storage/verify-hybrid.mjs \
 *     --base-url http://127.0.0.1:3100 --server-db mongodb://127.0.0.1:27017/hrms_work_new
 *
 * Why this exists
 * ---------------
 * The HTTP harnesses never import the storage service: every object they
 * create is written by the Next.js server they talk to. So the bucket under
 * test is decided entirely by the environment that SERVER was started with,
 * and a preflight running inside the harness guards the wrong process.
 *
 * `src/server/storage/config.ts` falls back to the application's real bucket
 * names when its variables are unset, which means a server started from
 * `.env.local` writes to the production bucket names while a harness happily
 * reports that the QA file looked fine. Launching both sides through here is
 * the only guarantee available before the first byte is uploaded: the server
 * and the harness inherit the same validated values, by construction.
 *
 * No value is ever printed. The project host and bucket names are public; the
 * service-role key is only ever set, never read back or displayed.
 */

import { spawn } from "node:child_process";

import { assertStorageSafe } from "./storage-preflight.mjs";
import { loadQaEnv, QA_ENV_FILE } from "./qa-env.mjs";

const separator = process.argv.indexOf("--");
const command = separator > -1 ? process.argv.slice(separator + 1) : [];

if (command.length === 0) {
  console.error("usage: node tests/storage/lib/with-qa-env.mjs -- <command> [args...]");
  process.exit(2);
}

/* Deny by default. A refusal here must stop the launch, not warn about it. */
let safety;
try {
  safety = assertStorageSafe();
} catch (error) {
  console.error(String(error instanceof Error ? error.message : error));
  console.error(`\nNothing was started. ${QA_ENV_FILE} must authorise the run first.`);
  process.exit(1);
}

const applied = loadQaEnv();

console.log(
  [
    `storage preflight passed`,
    `  project   ${safety.projectRef}`,
    `  buckets   ${safety.buckets.join(", ")}`,
    `  prefix    ${safety.keyPrefix}`,
    `  exported  ${applied.length} variable(s) from ${QA_ENV_FILE}`,
    `  launching ${command[0]}`,
    "",
  ].join("\n")
);

const child = spawn(command[0], command.slice(1), {
  stdio: "inherit",
  env: process.env,
  shell: process.platform === "win32",
});

child.on("exit", (code, signal) => process.exit(signal ? 1 : (code ?? 0)));
child.on("error", (error) => {
  console.error(`failed to launch ${command[0]}: ${error.message}`);
  process.exit(1);
});
