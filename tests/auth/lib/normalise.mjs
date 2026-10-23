/**
 * Turns a response into a stable, committable snapshot.
 *
 * Two rules decide what is kept verbatim and what is redacted:
 *
 * 1. `message` is NEVER touched. The blueprint's ICPR rule freezes response
 *    wording byte for byte (double spaces, "User is inactive , please contact
 *    admin"), and that is the main thing the NextAuth cut-over can break. The
 *    comparison is exact, including whitespace.
 *
 * 2. Anything that is a live credential or varies per run is redacted, because
 *    snapshots get committed. Session cookie VALUES are real bearer tokens —
 *    recording one would publish a working session into git history. Object
 *    ids, dates and `Retry-After` seconds vary per run and would make every
 *    comparison fail for no reason.
 */

const OID = /^[0-9a-fA-F]{24}$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}T[\d:.]+Z?$/;
const JWT_LIKE = /^[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]{8,}\./;

/** Keys whose value is always replaced, whatever it looks like. */
const SECRET_KEYS = new Set(["password", "token", "accessToken", "sessionToken", "secret"]);

/** Recursively redacts volatile and secret values, preserving structure. */
export function redact(value) {
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === "object") {
    const out = {};
    for (const [key, raw] of Object.entries(value)) {
      if (SECRET_KEYS.has(key)) out[key] = "<redacted>";
      else if (key === "_id" || key === "id" || key.endsWith("Id")) out[key] = typeof raw === "string" && OID.test(raw) ? "<oid>" : redact(raw);
      else out[key] = redact(raw);
    }
    return out;
  }
  if (typeof value === "string") {
    if (OID.test(value)) return "<oid>";
    if (ISO_DATE.test(value)) return "<date>";
    if (JWT_LIKE.test(value)) return "<jwt>";
  }
  return value;
}

/**
 * Records a Set-Cookie header as its NAME and ATTRIBUTES only.
 *
 * The attributes are the security contract (HttpOnly, SameSite, Max-Age,
 * Secure, Path) and must survive the migration unchanged — §8.2 of the
 * blueprint pins them. The value is replaced by its length, which is enough to
 * tell "a session was issued" from "the cookie was cleared" without storing a
 * usable token.
 */
export function describeCookie(raw) {
  const [pair, ...attrs] = raw.split(";");
  const eq = pair.indexOf("=");
  const name = eq < 0 ? pair.trim() : pair.slice(0, eq).trim();
  const value = eq < 0 ? "" : pair.slice(eq + 1).trim();

  const flags = {};
  for (const attr of attrs) {
    const [k, v] = attr.split("=").map((s) => s?.trim());
    if (!k) continue;
    flags[k.toLowerCase()] = v === undefined ? true : v;
  }

  /*
   * `expires` is recorded as past/future rather than as a date: the date itself
   * changes every run, but whether it is in the past (a deletion) or the future
   * (a lifetime) is the contract. Needed because Max-Age and Expires are two
   * encodings of the same thing and implementations pick different ones — the
   * jose code sent `Max-Age=0` to clear a cookie, NextAuth sends an epoch
   * `Expires`. compare.mjs derives a single `lifetime` from both.
   */
  const expiresRaw = typeof flags.expires === "string" ? Date.parse(flags.expires) : NaN;
  const expires = Number.isNaN(expiresRaw) ? null : expiresRaw <= Date.now() ? "<past>" : "<future>";

  return {
    name,
    value: value === "" ? "<cleared>" : `<redacted len=${value.length}>`,
    httpOnly: Boolean(flags.httponly),
    secure: Boolean(flags.secure),
    sameSite: flags.samesite ?? null,
    path: flags.path ?? null,
    maxAge: flags["max-age"] ?? null,
    expires,
  };
}

/** Headers worth asserting on. Everything else is noise that changes per build. */
const KEPT_HEADERS = ["content-type", "location", "retry-after", "www-authenticate"];

/**
 * @param {{status:number, headers:Headers, setCookie:string[], text:string, json:unknown}} response
 */
export function snapshot(response) {
  const headers = {};
  for (const name of KEPT_HEADERS) {
    const value = response.headers.get(name);
    if (value === null) continue;
    if (name === "retry-after") {
      // the exact second count varies per run; what matters is that it is a
      // positive integer and that the header is present at all
      const seconds = Number(value);
      headers[name] = Number.isInteger(seconds) && seconds > 0 ? "<positive-int>" : `<unexpected:${value}>`;
    } else if (name === "location") {
      // absolute URLs carry the port the harness happened to use
      headers[name] = value.replace(/^https?:\/\/[^/]+/, "<origin>");
    } else {
      headers[name] = value;
    }
  }

  const body = response.json === undefined ? { nonJsonBody: response.text.slice(0, 200) } : redact(response.json);

  return {
    status: response.status,
    headers,
    // message is extracted separately AND left inside body: the top-level copy
    // is what the byte-for-byte comparison reports on, so a wording change
    // shows up as its own diff line instead of being buried in a nested object
    message: response.json && typeof response.json === "object" ? (response.json.message ?? null) : null,
    cookies: response.setCookie.map(describeCookie),
    body,
  };
}

/** Stable key order, so the committed JSON does not churn. */
export function stableStringify(value) {
  return JSON.stringify(value, (_key, raw) => {
    if (raw && typeof raw === "object" && !Array.isArray(raw)) {
      return Object.fromEntries(Object.entries(raw).sort(([a], [b]) => a.localeCompare(b)));
    }
    return raw;
  }, 2);
}
