"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { parseAsInteger, parseAsString, useQueryStates } from "nuqs";

import { DEFAULT_PAGE_SIZE, PAGE_SIZES } from "@/components/table/page-sizes";
import { NAV_BADGE_KEY, feedsBadges } from "@/features/notifications/badge-queries";
import { listSearchParams } from "./list-query";
import { http } from "@/lib/http";
import { notify } from "@/lib/toast";

export type Doc = { _id: string; createdAt?: string; updatedAt?: string; [key: string]: unknown };

/**
 * Query key for an API path: `["resource", path]`, with the search string as a
 * third segment when the endpoint carries one.
 *
 * The split is what makes invalidation work. A server-driven list is keyed by
 * its *whole* URL — "/api/users?page=1&limit=10" — while a write only knows the
 * bare endpoint, "/api/users". TanStack matches a key prefix element by
 * element, so a single `["resource", "/api/users?page=1&limit=10"]` segment can
 * never be matched by `["resource", "/api/users"]`: after a create, update or
 * delete the list was left untouched and the row stayed on screen until a
 * manual refresh. Holding the search apart makes the bare endpoint a real
 * prefix, so one invalidation reaches every page, filter and sort of that list.
 *
 * This mirrors the tasks module, which has always keyed on `["tasks", url]`
 * and invalidated `["tasks"]`.
 */
export const resourceKey = (endpoint: string) => {
  const split = endpoint.indexOf("?");
  return split === -1
    ? (["resource", endpoint] as const)
    : (["resource", endpoint.slice(0, split), endpoint.slice(split + 1)] as const);
};

/**
 * One record of a collection: `["resource", "/api/users", "doc", id]`.
 *
 * Keyed UNDER the collection's own key, so the invalidation every save already
 * makes (`resourceKey("/api/users")`) refreshes the record too. It used to be
 * `resourceKey("/api/users/<id>")` — a sibling key no save ever invalidated —
 * so reopening an edit form within the cache window filled it from the copy
 * loaded before the last save: a Last Name just entered came back empty.
 */
export const resourceDocKey = (endpoint: string, id: string | undefined) =>
  [...resourceKey(endpoint), "doc", id ?? null] as const;

export function useResourceList<T extends Doc = Doc>(endpoint: string, enabled = true) {
  return useQuery({
    queryKey: resourceKey(endpoint),
    queryFn: async () => (await http.get<T[]>(endpoint)).data ?? [],
    enabled,
  });
}

/** One server-paged list: the rows plus the filtered `total` the pager needs. */
export type ResourcePage<T> = { rows: T[]; total: number };

/**
 * Server-driven list: the endpoint already carries the search, filter, sort and
 * paging parameters, so it is the whole cache key. `placeholderData` keeps the
 * previous page on screen while the next one loads, instead of flashing empty.
 */
export function useResourcePage<T extends Doc = Doc>(endpoint: string, enabled = true) {
  return useQuery({
    queryKey: resourceKey(endpoint),
    queryFn: async (): Promise<ResourcePage<T>> => {
      const response = (await http.get<T[]>(endpoint)) as { data: T[] | null; total?: number };
      const rows = response.data ?? [];
      return { rows, total: response.total ?? rows.length };
    },
    placeholderData: keepPreviousData,
    enabled,
  });
}

/*
 * Every row a server-driven list matches, for an export.
 *
 * The table holds one page, so the rest has to be fetched — and it has to be
 * fetched a page at a time, because `listQuerySchema` only accepts a `limit`
 * that is one of PAGE_SIZES and quietly falls back to the default for anything
 * else. Asking for "all of them" would therefore return ten rows and look
 * entirely successful.
 *
 * The loop ends on a short page, with `total` as a second brake in case the
 * server ever keeps answering full ones.
 */
const MAX_PAGE_SIZE = PAGE_SIZES[PAGE_SIZES.length - 1];

export async function fetchAllPages<T extends Doc = Doc>(endpoint: string): Promise<T[]> {
  const url = new URL(endpoint, window.location.origin);
  url.searchParams.set("limit", String(MAX_PAGE_SIZE));

  const all: T[] = [];
  for (let page = 1; ; page += 1) {
    url.searchParams.set("page", String(page));
    const response = (await http.get<T[]>(`${url.pathname}${url.search}`)) as { data: T[] | null; total?: number };
    const rows = response.data ?? [];
    all.push(...rows);
    if (rows.length < MAX_PAGE_SIZE || all.length >= (response.total ?? all.length)) return all;
  }
}

/**
 * Create / update / delete with the legacy contract:
 * POST /api/x, PUT /api/x with `_id` in the body, DELETE /api/x/:id.
 * Success shows the server's own message; the list is refetched (no page reload).
 */
export function useResourceMutations(endpoint: string, listEndpoint = endpoint) {
  const queryClient = useQueryClient();
  /*
   * The sidebar badge is refetched here too, when this endpoint is one it
   * counts.
   *
   * The badge keeps its own query key on purpose — its requests are projected
   * down to two columns and must never be served to a screen that needs whole
   * records — which also meant no write ever marked it stale. A new request
   * therefore sat invisible until the two-minute poll came round, or until the
   * tab was refocused, which is why it looked as though a reload were needed.
   *
   * Invalidating is not sharing: the keys stay separate, the badge simply asks
   * again. It costs one small request at the moment of a write, so nothing is
   * added to the steady state — unlike polling faster, which would.
   *
   * Scoped with `feedsBadges` so renaming a Designation does not trigger it.
   */
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: resourceKey(endpoint) }),
      listEndpoint !== endpoint && queryClient.invalidateQueries({ queryKey: resourceKey(listEndpoint) }),
      (feedsBadges(endpoint) || feedsBadges(listEndpoint)) &&
        queryClient.invalidateQueries({ queryKey: NAV_BADGE_KEY }),
    ]);
  const handlers = {
    onSuccess: (response: { message?: string }) => {
      notify.success(response.message);
      return refresh();
    },
    onError: notify.error,
  };

  return {
    create: useMutation({ mutationFn: (body: Record<string, unknown>) => http.post(endpoint, body), ...handlers }),
    update: useMutation({ mutationFn: (body: Record<string, unknown>) => http.put(endpoint, body), ...handlers }),
    remove: useMutation({ mutationFn: (id: string) => http.delete(`${endpoint}/${id}`), ...handlers }),
    /** Several creates, one at a time; a failure says how many went through. */
    createMany: useMutation({
      mutationFn: async ({ bodies, noun }: { bodies: Record<string, unknown>[]; noun: string }) => {
        let done = 0;
        for (const body of bodies) {
          try {
            await http.post(endpoint, body);
          } catch (error) {
            if (done) await refresh();
            const reason = error instanceof Error ? error.message : String(error);
            throw new Error(`${done} of ${bodies.length} saved. ${reason}`);
          }
          done++;
        }
        return { message: `${bodies.length} ${noun} added` };
      },
      ...handlers,
    }),
    /** Several updates (each body carries its `_id`), one at a time; a failure says how many went through. */
    updateMany: useMutation({
      mutationFn: async ({ bodies, message }: { bodies: Record<string, unknown>[]; message: string }) => {
        let done = 0;
        for (const body of bodies) {
          try {
            await http.put(endpoint, body);
          } catch (error) {
            if (done) await refresh();
            const reason = error instanceof Error ? error.message : String(error);
            throw new Error(`${done} of ${bodies.length} updated. ${reason}`);
          }
          done++;
        }
        return { message };
      },
      ...handlers,
    }),
  };
}

/**
 * The URL keys the DataTable owns (q / sort / page / size), turned into the
 * query string the API reads. Lets a plain list screen be server-driven
 * without reimplementing search, sorting or paging.
 */
export function useServerList<T extends Doc>(endpoint: string, enabled = true, extra: Record<string, string> = {}) {
  const [tableState] = useQueryStates({
    q: parseAsString.withDefault(""),
    sort: parseAsString.withDefault(""),
    page: parseAsInteger.withDefault(1),
    size: parseAsInteger.withDefault(DEFAULT_PAGE_SIZE),
  });
  // `extra`: a screen's own filters (e.g. ?employee=), sent alongside q / sort / page
  const params = listSearchParams(tableState);
  for (const [key, value] of Object.entries(extra)) if (value) params.set(key, value);
  const query = useResourcePage<T>(`${endpoint}?${params}`, enabled);
  return {
    rows: query.data?.rows ?? [],
    total: query.data?.total ?? 0,
    isLoading: query.isLoading,
  };
}

/** One record by id: `GET /api/x/{id}`. Used by the editor screens. */
export function useResourceDoc<T extends Doc = Doc>(endpoint: string, id?: string) {
  return useQuery({
    queryKey: resourceDocKey(endpoint, id),
    queryFn: async () => (await http.get<T>(`${endpoint}/${id}`)).data ?? null,
    enabled: Boolean(id),
  });
}
