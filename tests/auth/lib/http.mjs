/**
 * Minimal HTTP client with a cookie jar, for the auth regression harness.
 *
 * Deliberately zero-dependency: Node 24 ships `fetch` and `node:test`, so the
 * harness adds nothing to package.json. That matters here for two reasons —
 * the lockfile currently carries the in-flight Supabase Hybrid Storage work and
 * must not be rewritten, and the baseline has to be recordable against the
 * CURRENT app before any auth dependency changes.
 *
 * `fetch` follows redirects by default; we never want that, because a 307 to
 * /login IS the behaviour under test.
 */

export class Client {
  /**
   * @param {string} baseUrl e.g. http://127.0.0.1:3100
   * @param {object} [options]
   * @param {string} [options.ip] value sent as x-forwarded-for — the limiter in
   *   src/server/http/rate-limit.ts keys off it, so distinct values give
   *   independent per-IP buckets without needing real network interfaces.
   */
  constructor(baseUrl, { ip } = {}) {
    this.baseUrl = baseUrl.replace(/\/$/, "");
    this.ip = ip ?? "127.0.0.1";
    /** @type {Map<string, string>} cookie name → value */
    this.jar = new Map();
  }

  /** Raw cookie header for the current jar, or undefined when empty. */
  cookieHeader() {
    if (this.jar.size === 0) return undefined;
    return [...this.jar.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
  }

  /** Replaces the jar contents. Pass nothing to clear it. */
  setCookies(entries = []) {
    this.jar = new Map(entries);
  }

  /**
   * Applies Set-Cookie headers to the jar, honouring deletions
   * (`Max-Age=0` or an empty value), which is how logout is observed.
   */
  #absorb(setCookieList) {
    for (const raw of setCookieList) {
      const [pair, ...attrs] = raw.split(";");
      const eq = pair.indexOf("=");
      if (eq < 0) continue;
      const name = pair.slice(0, eq).trim();
      const value = pair.slice(eq + 1).trim();
      const maxAge = attrs
        .map((a) => a.trim().toLowerCase())
        .find((a) => a.startsWith("max-age="));
      const deleted = value === "" || maxAge === "max-age=0";
      if (deleted) this.jar.delete(name);
      else this.jar.set(name, value);
    }
  }

  /**
   * @param {string} method
   * @param {string} path
   * @param {object} [options]
   * @param {unknown} [options.body] JSON-encoded when present
   * @param {Record<string,string>} [options.headers]
   * @param {boolean} [options.absorb] update the jar from Set-Cookie (default true)
   */
  async request(method, path, { body, headers = {}, absorb = true } = {}) {
    const cookie = this.cookieHeader();
    const response = await fetch(`${this.baseUrl}${path}`, {
      method,
      redirect: "manual",
      headers: {
        "x-forwarded-for": this.ip,
        ...(body !== undefined ? { "content-type": "application/json" } : {}),
        ...(cookie ? { cookie } : {}),
        ...headers,
      },
      ...(body !== undefined ? { body: typeof body === "string" ? body : JSON.stringify(body) } : {}),
    });

    const setCookie = response.headers.getSetCookie?.() ?? [];
    if (absorb) this.#absorb(setCookie);

    const text = await response.text();
    let json;
    try {
      json = text === "" ? null : JSON.parse(text);
    } catch {
      json = undefined; // not JSON — recorded as such by the normaliser
    }

    return {
      status: response.status,
      headers: response.headers,
      setCookie,
      text,
      json,
    };
  }

  get(path, options) {
    return this.request("GET", path, options);
  }
  post(path, body, options) {
    return this.request("POST", path, { ...options, body: body ?? {} });
  }
  put(path, body, options) {
    return this.request("PUT", path, { ...options, body: body ?? {} });
  }
  delete(path, options) {
    return this.request("DELETE", path, options);
  }

  /** Logs in and keeps the session cookie in the jar. Returns the raw response. */
  async login(email, password) {
    return this.post("/api/users/login", { email, password });
  }
}

/** A fresh client that shares nothing with another one. */
export function anonymous(baseUrl, ip) {
  return new Client(baseUrl, { ip });
}
