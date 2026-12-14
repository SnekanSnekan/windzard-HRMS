import type { Session } from "@/server/auth/session";
import { canAny, splitPerm } from "@/lib/rbac/can";
import { ACTION_LABELS, getModule, type Action } from "@/lib/rbac/catalogue";
import { routeAccess } from "@/server/rbac/route-permissions";

/*
 * Server-side authorization for /api/*, enforced in proxy.ts before any route
 * runs (RBAC blueprint §9, layer 2).
 *
 * The rules are no longer hand-written lists here: every route and method is
 * declared ONCE in src/server/rbac/route-permissions.ts — public, any signed-in
 * user, or "holds at least one of these permissions". This is the coarse gate;
 * each route then applies its exact rule with requirePermission() and its row
 * scoping (layers 3 and 4).
 *
 * Deny by default: an /api path or method with no declaration is refused.
 */

export type Denial = {
  status: number;
  message: string;
  code: "UNAUTHENTICATED" | "FORBIDDEN";
  details?: { module: string; action: string };
};

/** @returns null = allowed, otherwise why not */
export function authorize(method: string, pathname: string, session: Session | null | undefined): Denial | null {
  const access = routeAccess(method, pathname);

  if (access === "public") return null;
  if (!session) return { status: 401, message: "Please log in to continue", code: "UNAUTHENTICATED" };
  if (access === null) return { status: 403, message: "You do not have permission to do this", code: "FORBIDDEN" };
  if (access === "authenticated") return null;

  if (canAny(session.access, access)) return null;

  const [module, action] = splitPerm(access[0]);
  const label = ACTION_LABELS[action as Action]?.toLowerCase() ?? action;
  return {
    status: 403,
    message: `You don't have permission to ${label} ${getModule(module)?.name ?? module}.`,
    code: "FORBIDDEN",
    details: { module, action },
  };
}
