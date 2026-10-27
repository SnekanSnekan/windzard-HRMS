/*
 * The storage preflight itself, as a unit test.
 *
 *   node --test tests/storage/storage-preflight.test.mjs
 *
 * This guard is the thing standing between a test run and the production
 * bucket, so it is worth more than a comment. Offline: it reads environment
 * variables only, opens no socket and touches no bucket.
 *
 * The first case is the one that matters today — the preflight must REFUSE
 * this repository's current configuration, because no dedicated QA Supabase
 * project has been provided.
 */
import assert from "node:assert/strict";
import test, { beforeEach, describe } from "node:test";

const { assertStorageSafe, storageSafetyReport, projectRef, DEFAULT_BUCKET_NAMES } = await import(
  "./lib/storage-preflight.mjs"
);
const { QA_ENV_FILE, NON_QA_ENV_FILES, qaEnv, qaFileExists, nonQaProjectRef, resetQaEnvCache } = await import(
  "./lib/qa-env.mjs"
);

/** Keys the preflight reads, so a case starts from a known state. */
const KEYS = [
  "STORAGE_LIVE_TESTS",
  "QA_SUPABASE_PROJECT_REF",
  "QA_STORAGE_BUCKETS",
  "QA_KEY_PREFIX",
  "QA_ALLOW_DEFAULT_BUCKET_NAMES",
  "QA_ALLOW_SAME_PROJECT",
  "QA_SAME_PROJECT_REF",
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
  "SUPABASE_STORAGE_BUCKET_DOCUMENTS",
  "SUPABASE_STORAGE_BUCKET_ATTACHMENTS",
];

/** A fully authorised QA environment, for the one case that must pass. */
const authorised = {
  STORAGE_LIVE_TESTS: "yes",
  QA_SUPABASE_PROJECT_REF: "qaproject1234567890a",
  QA_STORAGE_BUCKETS: "qa-documents,qa-attachments",
  QA_KEY_PREFIX: "qa-1793000000",
  NEXT_PUBLIC_SUPABASE_URL: "https://qaproject1234567890a.supabase.co",
  SUPABASE_SERVICE_ROLE_KEY: "not-a-real-key",
  SUPABASE_STORAGE_BUCKET_DOCUMENTS: "qa-documents",
  SUPABASE_STORAGE_BUCKET_ATTACHMENTS: "qa-attachments",
};

import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/* An empty temporary root, so a variable the case omits is genuinely absent
   rather than answered from this repository's own QA file. */
let ROOT = process.cwd();
const freshRoot = () => {
  ROOT = mkdtempSync(join(tmpdir(), "wz-qa-"));
  resetQaEnvCache();
  return ROOT;
};

const apply = (overrides) => {
  for (const k of KEYS) delete process.env[k];
  freshRoot();
  for (const [k, v] of Object.entries(overrides)) if (v !== "") process.env[k] = v;
};
const check = () => assertStorageSafe({ root: ROOT });
const report = () => storageSafetyReport({ root: ROOT });

beforeEach(() => apply({}));

describe("today's configuration", () => {
  test("the preflight REFUSES this repository as it stands", () => {
    for (const k of KEYS) delete process.env[k];
    resetQaEnvCache();
    const r = storageSafetyReport({ root: process.cwd() });
    assert.equal(r.safe, false, "live storage tests must not be authorised from this repository's own config");
    assert.match(r.reason, /STORAGE PREFLIGHT FAILED/);
    /*
     * Deliberately NOT asserting which condition fails. It has already changed
     * once — the QA file held REPLACE_ME placeholders, and now holds a project
     * reference that is the application's own — and pinning the wording here
     * turned a real safety outcome into a red test about phrasing. Each
     * individual cause has its own case below; this one asserts only that the
     * repository as it stands is not authorised.
     */
    assert.ok(r.reason.includes("no bypass"), "the refusal must state that there is no bypass");
  });

  test("a file still holding REPLACE_ME is refused even if everything else is right", () => {
    apply({ ...authorised, SUPABASE_SERVICE_ROLE_KEY: "REPLACE_ME_qa_service_role_key" });
    assert.throws(check, /still holds the template placeholder/);
  });
});

describe("each condition on its own", () => {
  test("a fully authorised QA environment passes", () => {
    apply(authorised);
    const result = check();
    assert.equal(result.ok, true);
    assert.equal(result.projectRef, "qaproject1234567890a");
    assert.deepEqual(result.buckets, ["qa-documents", "qa-attachments"]);
  });

  test("without the opt-in it refuses, however well configured", () => {
    apply({ ...authorised, STORAGE_LIVE_TESTS: "" });
    assert.throws(check, /STORAGE_LIVE_TESTS/);
  });

  test('"true" is not the opt-in — only the exact word "yes"', () => {
    apply({ ...authorised, STORAGE_LIVE_TESTS: "true" });
    assert.throws(check, /STORAGE_LIVE_TESTS/);
  });

  test("a project mismatch refuses, and names both sides", () => {
    apply({ ...authorised, NEXT_PUBLIC_SUPABASE_URL: "https://someotherproject00.supabase.co" });
    assert.throws(check, /does not match the authorised QA project/);
  });

  test("an unauthorised bucket refuses", () => {
    apply({ ...authorised, SUPABASE_STORAGE_BUCKET_DOCUMENTS: "prod-documents" });
    assert.throws(check, /"prod-documents" is not in QA_STORAGE_BUCKETS/);
  });

  test("a missing bucket allowlist refuses", () => {
    apply({ ...authorised, QA_STORAGE_BUCKETS: "" });
    assert.throws(check, /QA_STORAGE_BUCKETS is unset/);
  });

  test("a missing or short key prefix refuses", () => {
    apply({ ...authorised, QA_KEY_PREFIX: "" });
    assert.throws(check, /QA_KEY_PREFIX/);
    apply({ ...authorised, QA_KEY_PREFIX: "qa" });
    assert.throws(check, /QA_KEY_PREFIX/);
  });

  test("a missing service key refuses", () => {
    apply({ ...authorised, SUPABASE_SERVICE_ROLE_KEY: "" });
    assert.throws(check, /SUPABASE_SERVICE_ROLE_KEY is unset/);
  });
});

describe("the default bucket names cannot be used silently", () => {
  const withDefaults = {
    ...authorised,
    QA_STORAGE_BUCKETS: DEFAULT_BUCKET_NAMES.join(","),
    SUPABASE_STORAGE_BUCKET_DOCUMENTS: DEFAULT_BUCKET_NAMES[0],
    SUPABASE_STORAGE_BUCKET_ATTACHMENTS: DEFAULT_BUCKET_NAMES[1],
  };

  test("allowlisting them is not enough on its own", () => {
    apply(withDefaults);
    assert.throws(check, /DEFAULT names/);
  });

  test("they are permitted only with the extra, conscious acknowledgement", () => {
    apply({ ...withDefaults, QA_ALLOW_DEFAULT_BUCKET_NAMES: "yes" });
    assert.equal(check().ok, true);
  });

  test("this is the trap it closes: a QA project ref with production bucket names", () => {
    // the bucket name alone cannot distinguish the projects, which is the whole
    // reason the acknowledgement exists
    apply(withDefaults);
    assert.throws(check, /production also uses/);
  });
});

describe("QA configuration is loaded in isolation", () => {
  test("a QA value is NOT answered from .env.local", () => {
    const root = freshRoot();
    // a non-QA file that DOES define a QA key, and no QA file at all
    writeFileSync(join(root, ".env.local"), 'QA_KEY_PREFIX="leaked-from-env-local"\n');
    resetQaEnvCache();
    for (const k of KEYS) delete process.env[k];
    assert.equal(qaEnv("QA_KEY_PREFIX", root), undefined, ".env.local must not supply a QA value");
  });

  test("the QA file DOES supply the value when it is there", () => {
    const root = freshRoot();
    writeFileSync(join(root, QA_ENV_FILE), 'QA_KEY_PREFIX="from-qa-file"\n');
    resetQaEnvCache();
    for (const k of KEYS) delete process.env[k];
    assert.equal(qaEnv("QA_KEY_PREFIX", root), "from-qa-file");
  });

  test("the differs-from-production check reads only the PUBLIC project url", async () => {
    const source = await (await import("node:fs/promises")).readFile(
      new URL("./lib/qa-env.mjs", import.meta.url),
      "utf8"
    );
    const body = source.slice(source.indexOf("export function nonQaProjectRef"));
    assert.match(body, /NEXT_PUBLIC_SUPABASE_URL/);
    assert.ok(!body.includes("SERVICE_ROLE"), "it must never read the service key from a non-QA file");
  });

  test("the QA project must not be the project .env.local points at", () => {
    apply(authorised);
    // the SAME project, declared in a non-QA file inside this temp root
    const ref = authorised.QA_SUPABASE_PROJECT_REF;
    writeFileSync(join(ROOT, ".env.local"), 'NEXT_PUBLIC_SUPABASE_URL="https://' + ref + '.supabase.co"\n');
    resetQaEnvCache();
    assert.throws(check, /SAME project configured in/);
  });

  test("a QA project that differs from .env.local is accepted", () => {
    apply(authorised);
    writeFileSync(join(ROOT, ".env.local"), 'NEXT_PUBLIC_SUPABASE_URL="https://someotherproject00.supabase.co"\n');
    resetQaEnvCache();
    assert.equal(check().ok, true);
  });

  test("the QA bucket names carry a qa- prefix, so the name itself proves isolation", () => {
    apply({
      ...authorised,
      QA_STORAGE_BUCKETS: "qa-hrms-documents,qa-hrms-attachments",
      SUPABASE_STORAGE_BUCKET_DOCUMENTS: "qa-hrms-documents",
      SUPABASE_STORAGE_BUCKET_ATTACHMENTS: "qa-hrms-attachments",
    });
    const result = check();
    assert.equal(result.ok, true);
    for (const bucket of result.buckets) {
      assert.ok(!DEFAULT_BUCKET_NAMES.includes(bucket), `${bucket} must not be a default name`);
      assert.match(bucket, /^qa-/, "a QA bucket should be recognisable from its name alone");
    }
  });
});

describe("same-project mode — the documented exception", () => {
  /* the clash 2b normally refuses: QA target == the project .env.local names */
  const ref = authorised.QA_SUPABASE_PROJECT_REF;
  const clashing = () => {
    apply(authorised);
    writeFileSync(join(ROOT, ".env.local"), 'NEXT_PUBLIC_SUPABASE_URL="https://' + ref + '.supabase.co"\n');
    resetQaEnvCache();
  };

  test("still refused when neither variable is set — the default is unchanged", () => {
    clashing();
    assert.throws(check, /SAME project configured in/);
  });

  test("the opt-in alone is NOT enough; the exact project must be named", () => {
    clashing();
    process.env.QA_ALLOW_SAME_PROJECT = "yes";
    assert.throws(check, /does not name the configured project/);
  });

  test("naming the WRONG project is refused", () => {
    clashing();
    process.env.QA_ALLOW_SAME_PROJECT = "yes";
    process.env.QA_SAME_PROJECT_REF = "someotherproject00";
    assert.throws(check, /does not name the configured project/);
  });

  test("opt-in plus the exact project is accepted, and says so in the result", () => {
    clashing();
    process.env.QA_ALLOW_SAME_PROJECT = "yes";
    process.env.QA_SAME_PROJECT_REF = ref;
    process.env.QA_KEY_PREFIX = "qa-live-20261027";
    const result = check();
    assert.equal(result.ok, true);
    assert.equal(result.sameProject, true);
  });

  test("a same-project run demands a LONGER key prefix", () => {
    clashing();
    process.env.QA_ALLOW_SAME_PROJECT = "yes";
    process.env.QA_SAME_PROJECT_REF = ref;
    process.env.QA_KEY_PREFIX = "qa-1234"; // 7 chars: fine normally, not here
    assert.throws(check, /QA_KEY_PREFIX/);
  });

  test("it relaxes 2b ONLY — an unauthorised bucket is still refused", () => {
    clashing();
    process.env.QA_ALLOW_SAME_PROJECT = "yes";
    process.env.QA_SAME_PROJECT_REF = ref;
    process.env.QA_KEY_PREFIX = "qa-live-20261027";
    process.env.SUPABASE_STORAGE_BUCKET_DOCUMENTS = "prod-documents";
    assert.throws(check, /is not in QA_STORAGE_BUCKETS/);
  });

  test("it does not imply the default-bucket-name acknowledgement", () => {
    clashing();
    process.env.QA_ALLOW_SAME_PROJECT = "yes";
    process.env.QA_SAME_PROJECT_REF = ref;
    process.env.QA_KEY_PREFIX = "qa-live-20261027";
    process.env.QA_STORAGE_BUCKETS = DEFAULT_BUCKET_NAMES.join(",");
    process.env.SUPABASE_STORAGE_BUCKET_DOCUMENTS = DEFAULT_BUCKET_NAMES[0];
    process.env.SUPABASE_STORAGE_BUCKET_ATTACHMENTS = DEFAULT_BUCKET_NAMES[1];
    assert.throws(check, /DEFAULT names/);
  });

  test("a stale authorisation naming another project is refused even without a clash", () => {
    apply(authorised); // no .env.local in this root, so no clash
    process.env.QA_ALLOW_SAME_PROJECT = "yes";
    process.env.QA_SAME_PROJECT_REF = "someotherproject00";
    assert.throws(check, /remove the same-project authorisation/);
  });

  test("with the authorisation present, project and buckets may come from .env.local", () => {
    /* no QA file in this root at all: the app's own env supplies them */
    const root = freshRoot();
    for (const k of KEYS) delete process.env[k];
    writeFileSync(
      join(root, ".env.local"),
      'NEXT_PUBLIC_SUPABASE_URL="https://' + ref + '.supabase.co"\n' +
        'SUPABASE_SERVICE_ROLE_KEY="not-a-real-key"\n' +
        'SUPABASE_STORAGE_BUCKET_DOCUMENTS="hrms-documents"\n' +
        'SUPABASE_STORAGE_BUCKET_ATTACHMENTS="hrms-attachments"\n'
    );
    resetQaEnvCache();
    Object.assign(process.env, {
      STORAGE_LIVE_TESTS: "yes",
      QA_SUPABASE_PROJECT_REF: ref,
      QA_STORAGE_BUCKETS: "hrms-documents,hrms-attachments",
      QA_KEY_PREFIX: "qa-live-20261027",
      QA_ALLOW_SAME_PROJECT: "yes",
      QA_SAME_PROJECT_REF: ref,
      QA_ALLOW_DEFAULT_BUCKET_NAMES: "yes",
    });
    const result = check();
    assert.equal(result.ok, true);
    assert.equal(result.sameProject, true);
    assert.equal(result.configSource, "app-env");
    assert.deepEqual(result.buckets, ["hrms-documents", "hrms-attachments"]);
  });

  test("WITHOUT the authorisation, .env.local supplies nothing — the old guarantee holds", () => {
    const root = freshRoot();
    for (const k of KEYS) delete process.env[k];
    writeFileSync(
      join(root, ".env.local"),
      'NEXT_PUBLIC_SUPABASE_URL="https://' + ref + '.supabase.co"\n' +
        'SUPABASE_STORAGE_BUCKET_DOCUMENTS="hrms-documents"\n'
    );
    resetQaEnvCache();
    Object.assign(process.env, {
      STORAGE_LIVE_TESTS: "yes",
      QA_SUPABASE_PROJECT_REF: ref,
      QA_STORAGE_BUCKETS: "hrms-documents,hrms-attachments",
      QA_KEY_PREFIX: "qa-live-20261027",
    });
    assert.throws(check, /NEXT_PUBLIC_SUPABASE_URL is unset or unparseable/);
  });

  test("the fallback never yields a credential, in either mode", async () => {
    const { nonQaValue, NON_QA_READABLE } = await import("./lib/qa-env.mjs");
    assert.ok(!NON_QA_READABLE.includes("SUPABASE_SERVICE_ROLE_KEY"));
    assert.throws(() => nonQaValue("SUPABASE_SERVICE_ROLE_KEY"), /not readable from a non-QA file/);
  });
});

describe("projectRef reads the public reference only", () => {
  test("a Supabase URL yields its project reference", () => {
    assert.equal(projectRef("https://abcdefghijklmnopqrst.supabase.co"), "abcdefghijklmnopqrst");
  });
  test("a non-Supabase host is returned as-is, not silently accepted as a ref", () => {
    assert.equal(projectRef("https://storage.example.com"), "storage.example.com");
  });
  test("an unset or malformed URL yields null", () => {
    assert.equal(projectRef(undefined), null);
    assert.equal(projectRef("not a url"), null);
  });
});

describe("the failure message is actionable and leaks nothing", () => {
  test("it names every unmet condition at once, not just the first", () => {
    apply({ SUPABASE_SERVICE_ROLE_KEY: "", NEXT_PUBLIC_SUPABASE_URL: "" });
    const r = report();
    assert.equal(r.safe, false);
    for (const expected of ["STORAGE_LIVE_TESTS", "QA_SUPABASE_PROJECT_REF", "QA_STORAGE_BUCKETS", "QA_KEY_PREFIX"]) {
      assert.match(r.reason, new RegExp(expected), `${expected} must be reported`);
    }
  });

  test("it never echoes the service-role key", () => {
    apply({ ...authorised, STORAGE_LIVE_TESTS: "", SUPABASE_SERVICE_ROLE_KEY: "super-secret-value-abc123" });
    const r = report();
    assert.equal(r.safe, false);
    assert.ok(!r.reason.includes("super-secret-value-abc123"), "the key must never appear in the message");
  });

  test("it states that there is no bypass", () => {
    apply({});
    assert.match(report().reason, /no bypass/);
  });
});
