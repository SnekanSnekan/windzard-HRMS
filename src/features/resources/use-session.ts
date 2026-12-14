"use client";

import { useMemo } from "react";

import { usePermissions } from "@/features/rbac/use-permissions";
import { can, canAny, type Perm } from "@/lib/rbac/can";
import type { Action, ModuleKey } from "@/lib/rbac/catalogue";
import { useSessionUser } from "@/queries/dashboard";
import type { Session } from "./types";

/**
 * The signed-in user and what they may do, as every screen checks it (RBAC
 * blueprint §10). `can` / `canAny` read the permissions from
 * GET /api/me/permissions; while they load every check is false, so nothing
 * that needs a permission is offered early.
 */
export function useSession(): Session {
  const { user } = useSessionUser();
  const { access } = usePermissions();
  return useMemo(
    () => ({
      user,
      access,
      can: (module: ModuleKey, action: Action) => can(access, module, action),
      canAny: (perms: readonly Perm[]) => canAny(access, perms),
    }),
    [user, access]
  );
}
