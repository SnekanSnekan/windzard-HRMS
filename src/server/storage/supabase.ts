import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { isSupabaseConfigured } from "./config";

/*
 * The Supabase client, server side only.
 *
 * `server-only` is the hard guarantee: if a client component ever reaches this
 * module — directly or through an import chain — the build fails rather than
 * bundling SUPABASE_SERVICE_ROLE_KEY into browser JavaScript.
 *
 * The service-role key bypasses RLS, which is exactly why no policy is needed
 * on the buckets and why this file must never be reachable from the client.
 * Every access decision is made in src/server/storage/authorize.ts instead.
 */

/** A failure a route can answer with, rather than a 500 carrying driver text. */
export class StorageError extends Error {
  status: number;
  constructor(message: string, status = 500) {
    super(message);
    this.name = "StorageError";
    this.status = status;
  }
}

let cached: SupabaseClient | null = null;

export function storageClient(): SupabaseClient {
  if (cached) return cached;

  if (!isSupabaseConfigured()) {
    throw new StorageError("File storage is not configured", 503);
  }

  /*
   * `.origin` normalises the configured value: a URL carrying a path
   * (…/rest/v1/) would otherwise be concatenated with the client's own
   * /storage/v1 paths and every call would 404 in a way that reads like a
   * credentials fault. Taking the origin makes that misconfiguration harmless.
   */
  const origin = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL as string).origin;

  cached = createClient(origin, process.env.SUPABASE_SERVICE_ROLE_KEY as string, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return cached;
}
