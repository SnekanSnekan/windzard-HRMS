"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { http } from "@/lib/http";
import { notify } from "@/lib/toast";

export type Doc = { _id: string; createdAt?: string; updatedAt?: string; [key: string]: unknown };

/** Query key = the API path, so every screen reading a list shares one cache entry. */
export const resourceKey = (endpoint: string) => ["resource", endpoint] as const;

export function useResourceList<T extends Doc = Doc>(endpoint: string, enabled = true) {
  return useQuery({
    queryKey: resourceKey(endpoint),
    queryFn: async () => (await http.get<T[]>(endpoint)).data ?? [],
    enabled,
  });
}

/**
 * Create / update / delete with the legacy contract:
 * POST /api/x, PUT /api/x with `_id` in the body, DELETE /api/x/:id.
 * Success shows the server's own message; the list is refetched (no page reload).
 */
export function useResourceMutations(endpoint: string, listEndpoint = endpoint) {
  const queryClient = useQueryClient();
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: resourceKey(endpoint) }),
      listEndpoint !== endpoint && queryClient.invalidateQueries({ queryKey: resourceKey(listEndpoint) }),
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
  };
}
