"use client";

/*
 * Browser-side permissions (RBAC blueprint §10).
 *
 *   const canApprove = useCan("LV-REQ", "approve");
 *   const { access } = usePermissions();
 *
 * Loaded once from GET /api/me/permissions and refetched whenever an API
 * response carries a newer X-Permissions-Version header, or a 403 comes back.
 * This is convenience only: the server re-checks every call.
 *
 * In demo mode (no backend) access is derived from the demo role: the demo
 * admin is a super admin, the demo employee holds the Employee defaults.
 */
import { useEffect, useRef, useSyncExternalStore } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { http } from "@/lib/http";
import { isDemoActive } from "@/lib/demo";
import { can, canAny, type AccessLike, type Perm } from "@/lib/rbac/can";
import type { Action, Grants, ModuleKey } from "@/lib/rbac/catalogue";
import { EMPLOYEE_GRANTS } from "@/lib/rbac/default-matrix";
import { useSessionStore } from "@/features/session/session-store";
import {
  latestPermissionsVersion,
  permissionDenials,
  subscribePermissionsVersion,
} from "./version-signal";

export type MyPermissions = AccessLike & {
  version: number;
  grants: Grants;
  roles: Array<{ _id: string; key: string | null; name: string }>;
};

export const PERMISSIONS_QUERY_KEY = ["me", "permissions"] as const;

const signal = () => `${latestPermissionsVersion()}:${permissionDenials()}`;

export function usePermissions() {
  const user = useSessionStore((state) => state.user);
  const demo = isDemoActive();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: [...PERMISSIONS_QUERY_KEY, user?._id ?? null],
    queryFn: async () => (await http.get<MyPermissions>("/api/me/permissions")).data,
    enabled: Boolean(user?._id) && !demo,
    staleTime: Infinity,
  });

  // refetch when the server reports a newer version, or after a 403
  const seen = useSyncExternalStore(subscribePermissionsVersion, signal, () => "0:0");
  const [seenVersion, seenDenials] = seen.split(":").map(Number);
  const lastDenials = useRef(seenDenials);
  useEffect(() => {
    const denied = seenDenials !== lastDenials.current;
    lastDenials.current = seenDenials;
    if (!query.data) return;
    if (seenVersion > query.data.version || denied) {
      void queryClient.invalidateQueries({ queryKey: PERMISSIONS_QUERY_KEY });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seen]);

  if (demo) {
    const superAdmin = user?.userType === "employer";
    const access: MyPermissions = { version: 0, superAdmin, grants: superAdmin ? {} : EMPLOYEE_GRANTS, roles: [] };
    return { access: user ? access : null, isLoading: false };
  }

  return { access: query.data ?? null, isLoading: query.isLoading && Boolean(user?._id) };
}

/** May the signed-in user do `action` on `module`? False while loading. */
export function useCan(module: ModuleKey, action: Action): boolean {
  return can(usePermissions().access, module, action);
}

/** At least one of `perms` ("TK-TSK:view", …)? False while loading. */
export function useCanAny(perms: readonly Perm[]): boolean {
  return canAny(usePermissions().access, perms);
}
