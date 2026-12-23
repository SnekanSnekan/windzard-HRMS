import type { Access } from '../api/types';

// The HRMS permission check, the same rule as the web's src/lib/rbac/can.ts:
//   can(access, module, action) = superAdmin || (module, action) ∈ grants
// (the web also checks the action is supported by the module; the server enforces that.)

export function can(access: Access | null | undefined, module: string, action: string): boolean {
  if (!access) return false;
  if (access.superAdmin) return true;
  return access.grants[module]?.includes(action) ?? false;
}

/** "LV-REQ:approve" form. */
export function canPerm(access: Access | null | undefined, perm: string): boolean {
  const at = perm.lastIndexOf(':');
  return can(access, perm.slice(0, at), perm.slice(at + 1));
}

export const canAny = (access: Access | null | undefined, perms: readonly string[]) =>
  perms.some((p) => canPerm(access, p));

/** Manager / HR view: decides leave or payslip requests, or sees everyone's attendance. */
export const isApprover = (access: Access | null | undefined) =>
  canAny(access, ['LV-REQ:approve', 'PY-REQ:approve', 'AT-ATT:view']);
