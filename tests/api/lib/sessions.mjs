/* Test sessions in the shape readSession() produces: identity plus `access`.

   `access` is what every authorization decision reads now (RBAC); `userType`
   is kept only because it is still on the real Session as a legacy field.
   The employee grants are the real system-role matrix, imported rather than
   copied, so a change to the default matrix is exercised here at once. */
import { EMPLOYEE_GRANTS } from "../../../src/lib/rbac/default-matrix.ts";

export const ADMIN_ACCESS = Object.freeze({ version: 1, superAdmin: true, grants: {}, roleIds: ["system:admin"] });
export const EMPLOYEE_ACCESS = Object.freeze({ version: 1, superAdmin: false, grants: EMPLOYEE_GRANTS, roleIds: ["system:employee"] });

/** A custom role's access from its grants. */
export const customAccess = (grants) => ({ version: 1, superAdmin: false, grants, roleIds: ["custom"] });

export const adminSession = (_id) => ({ _id, userType: "employer", access: ADMIN_ACCESS });
export const employeeSession = (_id) => ({ _id, userType: "employee", access: EMPLOYEE_ACCESS });
export const customSession = (_id, grants) => ({ _id, userType: "employee", access: customAccess(grants) });
