/**
 * Refuses to run a real-cloud storage test unless QA isolation is PROVEN.
 *
 * The companion to tests/auth/lib/preflight.mjs, which guards the database and
 * nothing else. That gap is why live storage testing was blocked: a harness
 * could satisfy the database preflight and still write objects into the
 * production bucket, and an uploaded object is the one thing a database restore
 * cannot undo.
 *
 * DENY BY DEFAULT. Every condition below must hold. There is no force flag and
 * no partial mode; a missing variable is a refusal, not a warning.
 *
 *   STORAGE_LIVE_TESTS=yes            explicit opt-in, typed by a human
 *   QA_SUPABASE_PROJECT_REF=<ref>     the project the test MAY write to
 *   QA_STORAGE_BUCKETS=a,b            the buckets the test MAY write to
 *   QA_KEY_PREFIX=<prefix>            namespaces every object this run creates
 *
 * and, for the documented exception of testing inside the project the
 * application itself uses — see check 2b:
 *
 *   QA_ALLOW_SAME_PROJECT=yes         accepts that the buckets are shared
 *   QA_SAME_PROJECT_REF=<ref>         the one exact project that applies to
 *
 * and, separately, the configured project and buckets must MATCH those. The
 * point is not to describe the environment — it is to make someone state the
 * QA target independently, so a mismatch with whatever `.env.local` happens to
 * hold becomes a refusal instead of an accident.
 *
 * Credentials are never read here and never printed. The project reference in
 * NEXT_PUBLIC_SUPABASE_URL is public by design (it ships in client bundles);
 * SUPABASE_SERVICE_ROLE_KEY is only ever tested for presence.
 */

import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

import {
  QA_ENV_FILE,
  qaEnv,
  qaFileExists,
  nonQaProjectRef,
  nonQaValue,
  nonQaHasKey,
  NON_QA_READABLE,
} from "./qa-env.mjs";

/*
 * Bucket names that are the application's own defaults
 * (src/server/storage/config.ts). A QA project may legitimately reuse them,
 * but then the bucket name alone cannot tell QA from production — so saying so
 * out loud is required.
 */
export const DEFAULT_BUCKET_NAMES = ["hrms-documents", "hrms-attachments"];

/** Reads a key from .env.local then .env, without loading it into process.env. */
export function readEnvFile(key, root = process.cwd()) {
  for (const file of [".env.local", ".env"]) {
    const path = resolve(root, file);
    if (!existsSync(path)) continue;
    const line = readFileSync(path, "utf8")
      .split(/\r?\n/)
      .find((l) => l.trimStart().startsWith(`${key}=`));
    if (!line) continue;
    return line.slice(line.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "");
  }
  return undefined;
}

/*
 * Every value below comes from the QA configuration ONLY.
 *
 * This used to fall back to `.env.local`, which is the hazard the preflight is
 * meant to close: a missing QA variable would have been silently answered by
 * the project the application normally talks to. See tests/storage/lib/qa-env.mjs.
 */
let ENV_ROOT = process.cwd();
const env = (key) => qaEnv(key, ENV_ROOT);

/*
 * The one exception, and why it is safe.
 *
 * A same-project run has already been authorised against ONE named project, so
 * reading that project's non-secret settings out of `.env.local` adds no risk
 * the operator has not already accepted — the clash is the thing they
 * authorised. It stays narrow: only the keys in NON_QA_READABLE, only while the
 * authorisation is present and names a project, and never a credential. The
 * service key is checked for presence through `nonQaHasKey`, which discards the
 * value.
 *
 * Without the authorisation this resolver behaves exactly like `env`, so the
 * separate-QA-project path is unchanged.
 */
const appFallbackAllowed = () => env("QA_ALLOW_SAME_PROJECT") === "yes" && Boolean(env("QA_SAME_PROJECT_REF"));
const cfg = (key) => {
  const value = env(key);
  if (value !== undefined) return value;
  if (!appFallbackAllowed() || !NON_QA_READABLE.includes(key)) return undefined;
  return nonQaValue(key, ENV_ROOT);
};

/** `https://abcdefg.supabase.co` → `abcdefg`. Public information, not a secret. */
export function projectRef(url) {
  if (!url) return null;
  try {
    const host = new URL(url).hostname;
    return host.endsWith(".supabase.co") ? host.slice(0, -".supabase.co".length) : host;
  } catch {
    return null;
  }
}

const list = (raw) =>
  (raw ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

/**
 * @returns {{ok: true, projectRef: string, buckets: string[], keyPrefix: string}}
 * @throws  with every unmet condition named, when isolation is not proven
 */
export function assertStorageSafe({ root = process.cwd() } = {}) {
  ENV_ROOT = root;
  const failures = [];

  /* 0 — the QA configuration must exist as its own file */
  if (!qaFileExists(root) && !process.env.STORAGE_LIVE_TESTS) {
    failures.push(`${QA_ENV_FILE} does not exist — create it from the template and fill in the QA project`);
  }

  /*
   * 0b — the template's placeholders must have been replaced.
   *
   * The QA file ships with REPLACE_ME values. Without this check a file where
   * only the URL had been filled in would satisfy every other condition and
   * reach the cloud with a placeholder service key — a refusal from Supabase
   * rather than from us, which is the wrong place to find out.
   */
  for (const key of [
    "NEXT_PUBLIC_SUPABASE_URL",
    "SUPABASE_SERVICE_ROLE_KEY",
    "QA_SUPABASE_PROJECT_REF",
    "QA_STORAGE_BUCKETS",
    "QA_KEY_PREFIX",
  ]) {
    const value = env(key);
    if (typeof value === "string" && /REPLACE_ME|<qa-project-ref>/i.test(value)) {
      failures.push(`${key} still holds the template placeholder — fill in the QA value`);
    }
  }

  /* 1 — explicit opt-in */
  if (env("STORAGE_LIVE_TESTS") !== "yes") {
    failures.push('STORAGE_LIVE_TESTS is not "yes" — real-cloud storage tests are opt-in');
  }

  /* 2 — the project under test, and the project the operator authorised */
  const configuredRef = projectRef(cfg("NEXT_PUBLIC_SUPABASE_URL"));
  const qaRef = env("QA_SUPABASE_PROJECT_REF");
  if (!configuredRef) failures.push("NEXT_PUBLIC_SUPABASE_URL is unset or unparseable — no project to check");
  if (!qaRef) failures.push("QA_SUPABASE_PROJECT_REF is unset — the QA project must be stated explicitly");
  if (configuredRef && qaRef && configuredRef !== qaRef) {
    failures.push(
      `the configured Supabase project does not match the authorised QA project ` +
        `(configured "${configuredRef}", authorised "${qaRef}")`
    );
  }

  /*
   * 2b — the QA project must not be the one `.env.local` points at.
   *
   * That file holds the project the application normally uses, which on this
   * machine is the only live Supabase config present and may be production's.
   * Only the PUBLIC project reference is read for this comparison; no key is
   * touched. If they match, QA isolation is not isolation.
   *
   * SAME-PROJECT MODE — the one documented exception.
   *
   * An operator who has inspected a project and accepted the risk may authorise
   * a run inside it, which is the only way to test when no second project
   * exists. It is deliberately awkward to switch on, and it relaxes THIS check
   * alone: the bucket allowlist, the default-name acknowledgement, the opt-in
   * and the key prefix all still apply, and nothing here weakens
   * authentication, ACL or any application-side check.
   *
   * Two variables are required, not one. A bare `yes` would silently keep
   * authorising whatever `.env.local` happened to point at later; naming the
   * exact reference means a change of project revokes the authorisation and
   * becomes a refusal instead of an inheritance. Both must equal the project
   * actually configured.
   */
  const nonQa = nonQaProjectRef(root);
  const sameProjectOptIn = env("QA_ALLOW_SAME_PROJECT") === "yes";
  const sameProjectRef = env("QA_SAME_PROJECT_REF");
  const clash = Boolean(configuredRef && nonQa.ref && configuredRef === nonQa.ref);
  let sameProjectAuthorised = false;

  if (clash) {
    if (!sameProjectOptIn) {
      failures.push(
        `the QA project reference "${configuredRef}" is the SAME project configured in ${nonQa.file} — ` +
          `that is the application's normal project, so this is not an isolated QA target. ` +
          `To test inside it anyway, set QA_ALLOW_SAME_PROJECT=yes and ` +
          `QA_SAME_PROJECT_REF=${configuredRef}`
      );
    } else if (sameProjectRef !== configuredRef) {
      failures.push(
        `QA_ALLOW_SAME_PROJECT is set, but QA_SAME_PROJECT_REF ` +
          `(${sameProjectRef ? `"${sameProjectRef}"` : "<unset>"}) does not name the configured project ` +
          `"${configuredRef}" — a same-project run must authorise one exact project`
      );
    } else {
      sameProjectAuthorised = true;
    }
  } else if (sameProjectOptIn && sameProjectRef && sameProjectRef !== configuredRef) {
    /* the authorisation names a project that is not the one under test */
    failures.push(
      `QA_SAME_PROJECT_REF is "${sameProjectRef}" but the configured project is "${configuredRef}" — ` +
        `remove the same-project authorisation or correct it`
    );
  }

  /* 3 — the buckets under test, and the buckets the operator authorised */
  const configuredBuckets = [
    cfg("SUPABASE_STORAGE_BUCKET_DOCUMENTS") || DEFAULT_BUCKET_NAMES[0],
    cfg("SUPABASE_STORAGE_BUCKET_ATTACHMENTS") || DEFAULT_BUCKET_NAMES[1],
  ];
  const qaBuckets = list(env("QA_STORAGE_BUCKETS"));
  if (qaBuckets.length === 0) {
    failures.push("QA_STORAGE_BUCKETS is unset — the writable buckets must be stated explicitly");
  } else {
    for (const bucket of configuredBuckets) {
      if (!qaBuckets.includes(bucket)) {
        failures.push(`configured bucket "${bucket}" is not in QA_STORAGE_BUCKETS — refusing to write to it`);
      }
    }
  }

  /* 4 — a default bucket name proves nothing about which project it is in */
  const usingDefaults = configuredBuckets.filter((b) => DEFAULT_BUCKET_NAMES.includes(b));
  if (usingDefaults.length > 0 && env("QA_ALLOW_DEFAULT_BUCKET_NAMES") !== "yes") {
    failures.push(
      `bucket(s) ${usingDefaults.map((b) => `"${b}"`).join(", ")} use the application's DEFAULT names, ` +
        `which production also uses — set QA_ALLOW_DEFAULT_BUCKET_NAMES=yes only if you have confirmed ` +
        `these are the QA project's buckets`
    );
  }

  /*
   * 5 — every object this run creates must be findable and removable by prefix.
   *
   * A same-project run shares its buckets with objects that are NOT ours, so
   * the prefix stops being a convenience and becomes the thing that decides
   * what may be deleted. It is required to be longer there, because a short
   * prefix could plausibly appear inside somebody else's filename.
   */
  const keyPrefix = env("QA_KEY_PREFIX");
  const minPrefix = sameProjectAuthorised ? 8 : 4;
  if (!keyPrefix || keyPrefix.length < minPrefix) {
    failures.push(
      `QA_KEY_PREFIX is unset or shorter than ${minPrefix} characters — every test object must carry a ` +
        `unique QA prefix${sameProjectAuthorised ? ", and a same-project run requires a longer one" : ""}`
    );
  }

  /* the service key is only ever checked for presence, never read or printed */
  const haveServiceKey =
    Boolean(env("SUPABASE_SERVICE_ROLE_KEY")) ||
    (appFallbackAllowed() && nonQaHasKey("SUPABASE_SERVICE_ROLE_KEY", root));
  if (!haveServiceKey) {
    failures.push("SUPABASE_SERVICE_ROLE_KEY is unset — the storage client cannot be built");
  }

  if (failures.length > 0) {
    throw new Error(
      [
        "STORAGE PREFLIGHT FAILED — refusing to run real-cloud storage tests.",
        "",
        ...failures.map((f) => `  - ${f}`),
        "",
        "QA isolation must be PROVEN, not assumed. An uploaded object is the one",
        "side effect a database restore cannot undo, so this check denies by",
        "default and has no bypass.",
        "",
        "To authorise a run against a dedicated QA project:",
        "",
        "  STORAGE_LIVE_TESTS=yes \\",
        "  QA_SUPABASE_PROJECT_REF=<the QA project ref> \\",
        "  QA_STORAGE_BUCKETS=<qa-documents>,<qa-attachments> \\",
        "  QA_KEY_PREFIX=qa-$(date +%s) \\",
        "  node tests/storage/<harness>.mjs ...",
        "",
        "and point NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY at that",
        "same QA project.",
      ].join("\n")
    );
  }

  /*
   * `sameProject` travels with the result because it changes what a harness is
   * allowed to do: sharing buckets with objects that are not ours means every
   * key must carry the prefix and every deletion must be an exact recorded
   * key. tests/storage/lib/qa-objects.mjs enforces both from this flag.
   */
  return {
    ok: true,
    projectRef: configuredRef,
    buckets: configuredBuckets,
    keyPrefix,
    sameProject: sameProjectAuthorised,
    /* where the project/bucket values came from, so a report can state it */
    configSource: env("NEXT_PUBLIC_SUPABASE_URL") !== undefined ? "qa" : appFallbackAllowed() ? "app-env" : "qa",
  };
}

/** Non-throwing form, for a report that wants to state the reason. */
export function storageSafetyReport(options = {}) {
  try {
    return { safe: true, ...assertStorageSafe(options) };
  } catch (error) {
    return { safe: false, reason: error instanceof Error ? error.message : String(error) };
  }
}
