/* Stand-in for @/server/storage/supabase — an in-memory bucket.
 *
 * This is the ONLY thing stubbed in the storage path. `service.ts`, `paths.ts`,
 * `authorize.ts`, `config.ts`, `file-ref.ts` and all six route handlers are the
 * real modules, so what these tests exercise is the real key grammar, the real
 * ACL, the real driver gate and the real upload limits. Only the network call
 * at the very bottom is replaced.
 *
 * Stubbing here rather than at `service.ts` is deliberate: stubbing the service
 * would mean asserting against a reimplementation of the logic under test,
 * which proves nothing. Stubbing the client means NO cloud request can be made
 * even by accident — there is no credential and no socket in this process.
 *
 * `StorageError` must be the same class the routes compare with `instanceof`,
 * so it is defined here and every module under test receives this one.
 */

export class StorageError extends Error {
  constructor(message, status = 500) {
    super(message);
    this.name = "StorageError";
    this.status = status;
  }
}

/** bucket -> key -> { body, contentType, size } */
const buckets = new Map();

const bucketOf = (name) => {
  if (!buckets.has(name)) buckets.set(name, new Map());
  return buckets.get(name);
};

/* ------------------------------------------------------------------ *
 * test-facing controls, reached through globalThis so a test needs no
 * import of this file
 * ------------------------------------------------------------------ */
export const mockStorage = {
  /** Every call the service made, in order — proves which backend was used. */
  calls: [],

  reset() {
    buckets.clear();
    mockStorage.calls = [];
    mockStorage.failNext = null;
    mockStorage.configured = true;
  },

  /** Make the next client operation fail, to exercise the upload-failure path. */
  failNext: null,

  /** When false, storageClient() throws 503 exactly as the real one does. */
  configured: true,

  /** Pre-place an object, as if it had been uploaded earlier. */
  seed(bucket, key, { body = Buffer.from("seeded"), contentType = "application/pdf" } = {}) {
    bucketOf(bucket).set(key, { body, contentType, size: body.length });
  },

  list(bucket) {
    return [...bucketOf(bucket).keys()];
  },

  has(bucket, key) {
    return bucketOf(bucket).has(key);
  },

  total() {
    let n = 0;
    for (const b of buckets.values()) n += b.size;
    return n;
  },
};
globalThis.__MOCK_STORAGE__ = mockStorage;

const record = (op, bucket, key) => {
  mockStorage.calls.push({ op, bucket, key, backend: "supabase" });
};

const maybeFail = () => {
  if (!mockStorage.failNext) return null;
  const message = mockStorage.failNext;
  mockStorage.failNext = null;
  return { message };
};

function api(bucket) {
  return {
    async upload(key, body, opts = {}) {
      record("upload", bucket, key);
      const failure = maybeFail();
      if (failure) return { data: null, error: failure };
      const buf = Buffer.isBuffer(body) ? body : Buffer.from(body ?? "");
      bucketOf(bucket).set(key, { body: buf, contentType: opts.contentType ?? "application/octet-stream", size: buf.length });
      return { data: { path: key }, error: null };
    },

    async createSignedUrl(key, ttl) {
      record("createSignedUrl", bucket, key);
      const failure = maybeFail();
      if (failure) return { data: null, error: failure };
      if (!bucketOf(bucket).has(key)) return { data: null, error: { message: "Object not found" } };
      // a shape, never a real credential
      return { data: { signedUrl: `mock-signed://${bucket}/${key}?ttl=${ttl}` }, error: null };
    },

    async createSignedUrls(keys, ttl) {
      record("createSignedUrls", bucket, keys.join(","));
      const failure = maybeFail();
      if (failure) return { data: null, error: failure };
      return {
        data: keys.map((k) => ({
          path: k,
          signedUrl: bucketOf(bucket).has(k) ? `mock-signed://${bucket}/${k}?ttl=${ttl}` : null,
          error: bucketOf(bucket).has(k) ? null : "Object not found",
        })),
        error: null,
      };
    },

    async createSignedUploadUrl(key) {
      record("createSignedUploadUrl", bucket, key);
      const failure = maybeFail();
      if (failure) return { data: null, error: failure };
      return { data: { signedUrl: `mock-upload://${bucket}/${key}`, token: "mock-token", path: key }, error: null };
    },

    async download(key) {
      record("download", bucket, key);
      const failure = maybeFail();
      if (failure) return { data: null, error: failure };
      const hit = bucketOf(bucket).get(key);
      if (!hit) return { data: null, error: { message: "Object not found" } };
      return { data: { arrayBuffer: async () => hit.body }, error: null };
    },

    async list(folder, { search, limit } = {}) {
      record("list", bucket, `${folder}/${search ?? ""}`);
      const failure = maybeFail();
      if (failure) return { data: null, error: failure };
      const prefix = folder ? `${folder}/` : "";
      const hits = [...bucketOf(bucket).entries()]
        .filter(([k]) => k.startsWith(prefix) && (!search || k.endsWith(search)))
        .slice(0, limit ?? 100)
        .map(([k, v]) => ({
          name: k.slice(prefix.length),
          metadata: { size: v.size, mimetype: v.contentType },
        }));
      return { data: hits, error: null };
    },

    async remove(keys) {
      record("remove", bucket, keys.join(","));
      const failure = maybeFail();
      if (failure) return { data: null, error: failure };
      for (const k of keys) bucketOf(bucket).delete(k);
      return { data: keys.map((k) => ({ name: k })), error: null };
    },
  };
}

export function storageClient() {
  if (!mockStorage.configured) throw new StorageError("File storage is not configured", 503);
  return { storage: { from: (bucket) => api(bucket) } };
}
