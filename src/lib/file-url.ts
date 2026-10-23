"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { classifyFileRef } from "./file-ref";

/*
 * The hybrid resolver, client side.
 *
 * Given stored values of any kind, hand back something a browser can open:
 *
 *   legacy http(s) URL   → returned unchanged, so every Firebase attachment
 *                          keeps opening exactly as it did. The driver flag
 *                          never disables this path.
 *   blob: / data:        → returned unchanged (demo mode, local previews).
 *   supabase key         → exchanged for a short-lived signed URL at
 *                          /api/files/sign, which authorizes each key.
 *   placeholder / empty  → null; there is no file to open.
 *
 * Keys are batched into one request per render pass, so a table of twenty
 * rows costs one round trip rather than twenty. Signed URLs are cached until
 * shortly before they expire.
 */

/** Signed URLs last SUPABASE_SIGNED_URL_TTL (300s). Re-sign a minute early. */
const CACHE_MS = 240_000;

type Entry = { url: string | null; expiresAt: number };
const cache = new Map<string, Entry>();

/** Keys already in flight, so concurrent components do not each request them. */
const inFlight = new Map<string, Promise<void>>();

function cached(key: string): string | null | undefined {
  const hit = cache.get(key);
  if (!hit) return undefined;
  if (hit.expiresAt <= Date.now()) {
    cache.delete(key);
    return undefined;
  }
  return hit.url;
}

async function signKeys(keys: string[]): Promise<void> {
  const response = await fetch("/api/files/sign", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ keys }),
  });

  const expiresAt = Date.now() + CACHE_MS;
  if (!response.ok) {
    // cache the failure briefly so a forbidden key is not re-requested per row
    for (const key of keys) cache.set(key, { url: null, expiresAt: Date.now() + 15_000 });
    return;
  }

  const body = (await response.json().catch(() => null)) as { urls?: Record<string, string | null> } | null;
  const urls = body?.urls ?? {};
  for (const key of keys) cache.set(key, { url: urls[key] ?? null, expiresAt });
}

/** Resolve a list of stored values. Returns a map from the ORIGINAL value. */
export function useResolvedFileUrls(refs: Array<string | null | undefined>): {
  urls: Record<string, string | null>;
  loading: boolean;
} {
  // a stable key for the effect, so a new array of the same refs does not refetch
  const signature = refs.filter(Boolean).join("|");
  const list = useMemo(() => refs.filter((ref): ref is string => typeof ref === "string" && ref.length > 0), [signature]); // eslint-disable-line react-hooks/exhaustive-deps

  const [, forceRender] = useState(0);
  const [loading, setLoading] = useState(false);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  useEffect(() => {
    const needed = list.filter((ref) => classifyFileRef(ref) === "supabase" && cached(ref) === undefined);
    if (needed.length === 0) return;

    const pending = needed.filter((key) => !inFlight.has(key));
    if (pending.length > 0) {
      const promise = signKeys(pending).finally(() => {
        for (const key of pending) inFlight.delete(key);
      });
      for (const key of pending) inFlight.set(key, promise);
    }

    setLoading(true);
    Promise.all(needed.map((key) => inFlight.get(key)).filter(Boolean)).then(() => {
      if (!alive.current) return;
      setLoading(false);
      forceRender((n) => n + 1);
    });
  }, [list]);

  const urls = useMemo(() => {
    const out: Record<string, string | null> = {};
    for (const ref of list) {
      const kind = classifyFileRef(ref);
      if (kind === "legacy" || kind === "ephemeral") out[ref] = ref;
      else if (kind === "none") out[ref] = null;
      else out[ref] = cached(ref) ?? null;
    }
    return out;
    // `loading` is in the deps so the map is rebuilt once signing completes
  }, [list, loading]);

  return { urls, loading };
}

/** Single-value convenience wrapper. */
export function useResolvedFileUrl(ref: string | null | undefined): { url: string | null; loading: boolean } {
  const { urls, loading } = useResolvedFileUrls([ref]);
  return { url: ref ? (urls[ref] ?? null) : null, loading };
}
