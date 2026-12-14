/*
 * The two built-in (system) roles and their default matrix (RBAC blueprint §5,
 * adapted: Windzard keeps exactly two system roles; every other role is a
 * custom role an admin creates in the roles editor).
 *
 *  admin     Every supported action on every module, always — including modules
 *            added to the catalogue later. Locked: cannot be edited or deleted.
 *            Existing `userType: "employer"` users are migrated to it.
 *  employee  Self-service only, exactly what an employee can do today. Locked.
 *            Existing `userType: "employee"` users are migrated to it.
 *
 * Changing a default needs a product-owner sign-off. tests/rbac/catalogue.test.ts
 * pins this file, so a change fails CI until the test is updated on purpose.
 */

import { allGrants, type Grants } from "./catalogue";

export const SYSTEM_ROLE_KEYS = ["admin", "employee"] as const;
export type SystemRoleKey = (typeof SYSTEM_ROLE_KEYS)[number];

export type SystemRoleDef = {
  key: SystemRoleKey;
  name: string;
  description: string;
  /** Holds every supported action on every module, resolved at read time. */
  superAdmin: boolean;
  /** The stored matrix. Empty for `superAdmin` roles, which are never read from it. */
  grants: Grants;
};

export const EMPLOYEE_GRANTS: Grants = {
  "HR-DIR": ["view"],
  "SS-PRF": ["view", "edit"],
  "SS-ATT": ["view", "create"],
  "SS-LV": ["view", "create", "edit", "delete"],
  "SS-PSL": ["view", "create", "edit", "delete"],
  "SS-TSK": ["view", "create", "edit"],
  "SS-SLS": ["view", "edit"],
  "SS-LTR": ["view"],
};

export const SYSTEM_ROLES: readonly SystemRoleDef[] = [
  {
    key: "admin",
    name: "Admin",
    description: "Full access to every module. Cannot be edited or deleted.",
    superAdmin: true,
    grants: {},
  },
  {
    key: "employee",
    name: "Employee",
    description: "Self-service: own attendance, leave, payslips, tasks, letters and profile.",
    superAdmin: false,
    grants: EMPLOYEE_GRANTS,
  },
];

/** The effective default matrix of a system role (Admin expanded to everything). */
export function defaultGrantsFor(key: SystemRoleKey): Grants {
  const role = SYSTEM_ROLES.find((r) => r.key === key);
  if (!role) throw new Error(`Unknown system role "${key}"`);
  return role.superAdmin ? allGrants() : role.grants;
}

/** The system role a legacy `userType` migrates to. */
export const systemRoleForUserType = (userType?: string): SystemRoleKey =>
  userType === "employer" ? "admin" : "employee";

/**
 * The system roles a user holds by default: everyone holds Employee; a legacy
 * `employer` also holds Admin (so removing Admin later leaves a normal employee).
 */
export const initialRoleKeysFor = (userType?: string): SystemRoleKey[] =>
  systemRoleForUserType(userType) === "admin" ? ["employee", "admin"] : ["employee"];
