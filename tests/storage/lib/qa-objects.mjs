/**
 * Every object a live storage run creates, and the rules for removing them.
 *
 * This is the B5 fix. The preflight has always validated QA_KEY_PREFIX and
 * described it as making "every object this run creates findable and removable
 * by prefix" — but nothing applied it, so keys carried no prefix and cleanup
 * depended entirely on an in-memory list. A crash mid-run left objects that
 * could not be identified afterwards at all.
 *
 * It matters far more in a same-project run, where the buckets also hold
 * objects that are NOT ours. There the prefix is what separates "mine, delete
 * it" from "somebody else's, never touch it", so this module refuses to record
 * or delete a key that does not carry it.
 *
 * How the prefix reaches the key
 * ------------------------------
 * Keys are built server-side as
 * `{module}/{ownerId}/{yyyy}/{mm}/{uuid}-{sanitizedFilename}`
 * (src/server/storage/paths.ts) and the only segment a caller influences is
 * the filename. So `qaName()` prefixes the filename, and the prefix then
 * appears inside every key the server derives from it. `sanitizeFilename`
 * keeps `[A-Za-z0-9._-]`, so a prefix of that alphabet survives intact.
 *
 * Deletion rules enforced here
 * ----------------------------
 *   - a key must be in the manifest to be deletable — recorded by THIS run;
 *   - it must also carry the prefix, checked independently;
 *   - there is no prefix-wide or bucket-wide removal, by construction: the
 *     only exported remover takes one exact key.
 */

/** The alphabet sanitizeFilename preserves, so a prefix survives unchanged. */
const SAFE_PREFIX = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

export class QaObjects {
  /**
   * @param {object} safety the object `assertStorageSafe()` returned
   */
  constructor(safety) {
    if (!safety?.ok) throw new Error("QaObjects requires a passed storage preflight");
    if (!SAFE_PREFIX.test(safety.keyPrefix)) {
      throw new Error(
        `QA_KEY_PREFIX "${safety.keyPrefix}" contains characters the filename sanitiser would rewrite, ` +
          `so it would not survive into the object key. Use [A-Za-z0-9._-] only.`
      );
    }
    this.prefix = safety.keyPrefix;
    this.buckets = safety.buckets;
    this.sameProject = Boolean(safety.sameProject);
    /** @type {Map<string, {bucket: string|null, note: string}>} key → record */
    this.created = new Map();
    this.removed = new Set();
  }

  /** A filename carrying this run's prefix, for any upload request. */
  qaName(name) {
    return `${this.prefix}-${name}`;
  }

  /** True when a key demonstrably belongs to this run. */
  owns(key) {
    return typeof key === "string" && key.includes(this.prefix);
  }

  /**
   * Record an object this run created. Refuses a key without the prefix,
   * because an unprefixed object could not later be told apart from the
   * pre-existing ones sharing these buckets.
   */
  record(key, { bucket = null, note = "" } = {}) {
    if (!this.owns(key)) {
      throw new Error(
        `refusing to record object key "${key}": it does not carry QA_KEY_PREFIX "${this.prefix}". ` +
          `Every test object must be identifiable as this run's, or cleanup cannot be verified.`
      );
    }
    if (this.created.has(key)) throw new Error(`key recorded twice — an upload overwrote something: ${key}`);
    this.created.set(key, { bucket, note });
    return key;
  }

  /**
   * The gate every deletion passes. Returns the key, or throws.
   *
   * Both conditions are checked, not one: the manifest alone would trust a
   * bookkeeping bug, and the prefix alone would trust a key that arrived from
   * somewhere other than this run's own uploads.
   */
  assertDeletable(key) {
    if (!this.created.has(key)) {
      throw new Error(`refusing to delete "${key}": not recorded as created by this run`);
    }
    if (!this.owns(key)) {
      throw new Error(`refusing to delete "${key}": does not carry QA_KEY_PREFIX "${this.prefix}"`);
    }
    return key;
  }

  markRemoved(key) {
    this.removed.add(key);
  }

  /** Keys recorded but not yet removed — the orphan list for the final report. */
  outstanding() {
    return [...this.created.keys()].filter((k) => !this.removed.has(k));
  }

  manifest() {
    return [...this.created.entries()].map(([key, meta]) => ({ key, ...meta, removed: this.removed.has(key) }));
  }
}
