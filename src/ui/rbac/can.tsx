"use client";

import type { ReactNode } from "react";

import { usePermissions } from "@/features/rbac/use-permissions";
import { canAny, type Perm } from "@/lib/rbac/can";

/**
 * Renders `children` only when the signed-in user holds at least one of
 * `perms` (RBAC blueprint §10):
 *
 *   <Can perms={["PY-PSL:create"]}><Button>Add Payslip</Button></Can>
 *
 * Nothing renders while the permissions load. This only hides a control; the
 * server refuses the call regardless.
 */
export function Can({ perms, children, fallback = null }: { perms: readonly Perm[]; children: ReactNode; fallback?: ReactNode }) {
  const { access } = usePermissions();
  return <>{canAny(access, perms) ? children : fallback}</>;
}
