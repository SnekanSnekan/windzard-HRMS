import { z } from "zod";

import { DEFAULT_PAGE_SIZE, PAGE_SIZES } from "@/components/table/page-sizes";

/*
 * The list contract every server-driven table shares: the DataTable's URL keys
 * (q / sort / page / size) and the query parameters the API reads. Defined once
 * so the browser and the server cannot drift apart.
 *
 * Note the two names for one thing: the table writes `size` to the URL (it is
 * shorter to read) and the API takes `limit` (the legacy routes' name).
 */

export const listQuerySchema = z.object({
  /** free-text search */
  q: z.string().trim().max(120).catch("").default(""),
  /** "<column>.asc" | "<column>.desc" */
  sort: z.string().trim().max(64).catch("").default(""),
  page: z.coerce.number().int().min(1).catch(1).default(1),
  limit: z.coerce
    .number()
    .int()
    .refine((value) => (PAGE_SIZES as readonly number[]).includes(value))
    .catch(DEFAULT_PAGE_SIZE)
    .default(DEFAULT_PAGE_SIZE),
});

export type ListQuery = z.infer<typeof listQuerySchema>;

/**
 * `"email.desc"` → `{ field: "email", direction: -1 }`.
 * `allowed` maps a table column id to the document field it sorts on; a column
 * that is not in it returns null, so user input can never reach `.sort()`.
 */
export function parseSort(sort: string, allowed: Record<string, string>) {
  if (!sort) return null;
  const direction = sort.endsWith(".desc") ? -1 : (1 as const);
  const field = allowed[sort.replace(/\.(asc|desc)$/, "")];
  return field ? { field, direction: direction as 1 | -1 } : null;
}

/** ledger #16: user input is matched literally, never as a regular expression. */
export const literal = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Builds the query string a server-driven table sends. */
export function listSearchParams(state: { q?: string; sort?: string; page: number; size: number }) {
  const params = new URLSearchParams({ page: String(state.page), limit: String(state.size) });
  if (state.q) params.set("q", state.q);
  if (state.sort) params.set("sort", state.sort);
  return params;
}
