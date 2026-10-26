"use client";

import { useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

/**
 * One TanStack Query client for the whole app (replaces the legacy TanstackProvider).
 *
 * `staleTime` was previously unset, i.e. 0, so every list was considered stale
 * the moment it arrived and refetched on each mount. Moving between two screens
 * and back re-requested everything, which is where most of the repeated
 * requests came from.
 *
 * 30 seconds is chosen to be shorter than anything a person would notice as
 * out of date, while collapsing the burst of identical requests that
 * navigation produces. It does NOT make a screen stale after a write:
 * `invalidateQueries` marks data stale regardless of `staleTime`, and every
 * mutation in this app invalidates, so a save still refetches immediately.
 */
export function QueryProvider({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { refetchOnWindowFocus: false, retry: 1, staleTime: 30_000 } },
      })
  );
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
