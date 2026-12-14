/*
 * The ONE permission check (blueprint §6.1), shared by the server guard and the
 * browser's useCan(). Pure: no imports beyond the catalogue.
 *
 *   can(access, module, action) = superAdmin ? supported(module, action)
 *                                            : (module, action) ∈ grants
 *
 * Deny by default: no access object, an unknown module or an unsupported
 * action is always false — even for a super admin.
 */
import { supports, type Action, type Grants, type ModuleKey } from "./catalogue";

/** What a caller holds. The server's Access and the browser's /api/me/permissions both satisfy it. */
export type AccessLike = { superAdmin: boolean; grants: Grants };

/** "LV-REQ:approve" — how route declarations and checks name one permission. */
export type Perm = `${ModuleKey}:${Action}`;

export function can(access: AccessLike | null | undefined, module: ModuleKey | string, action: Action | string): boolean {
  if (!access || !supports(module, action)) return false;
  if (access.superAdmin) return true;
  return (access.grants as Record<string, readonly string[] | undefined>)[module]?.includes(action) ?? false;
}

export const splitPerm = (perm: Perm | string): [string, string] => {
  const at = perm.lastIndexOf(":");
  return [perm.slice(0, at), perm.slice(at + 1)];
};

export const canPerm = (access: AccessLike | null | undefined, perm: Perm | string) => can(access, ...splitPerm(perm));

/** True when the caller holds at least one of `perms`. */
export const canAny = (access: AccessLike | null | undefined, perms: readonly (Perm | string)[]) =>
  perms.some((perm) => canPerm(access, perm));

/** Is every grant in `subset` also held by `access`? (rule R7: no privilege escalation) */
export function holdsAll(access: AccessLike | null | undefined, subset: AccessLike): boolean {
  if (!access) return false;
  if (access.superAdmin) return true;
  if (subset.superAdmin) return false;
  return Object.entries(subset.grants).every(([module, actions]) => (actions ?? []).every((a) => can(access, module, a)));
}
