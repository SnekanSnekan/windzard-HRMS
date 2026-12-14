import "server-only";

import { can, type Session } from "@/server/auth/session";

import type { ParsedKey, StorageModule } from "./paths";

/*
 * Who may read, upload and delete a stored object, decided from the key's own
 * module and owner, by RBAC permission (blueprint §9). `userType` plays no part.
 *
 * Deliberately stricter than the API's route rules: an employee may GET
 * /api/tasks, but that must not become a way to read a candidate's résumé or
 * another employee's PAN card just because the key was mentioned in a response.
 *
 *   READ
 *   job-applications   RC-CAN:view                         (résumés)
 *   user-documents     HR-DOC:view                         (PAN / Aadhaar / checklist)
 *   employee-letters   LT-ISS:view, or the owner with SS-LTR:view
 *   payslips           PY-PSL:view, or the owner with SS-PSL:view
 *   everything else    any signed-in user (photos, tasks, notices, events,
 *                      sales tasks, job images, letterheads)
 *
 * With the two system roles this is exactly the old matrix: Admin (super admin)
 * reads everything, an Employee reads their own letters and payslips.
 */

type Perm = readonly [module: string, action: string];

/** module → the permission that reads ANY owner's object; "own" = the self-service one. */
const READ_POLICY: Record<StorageModule, { all: Perm; own?: Perm } | "authenticated"> = {
  "job-applications": { all: ["RC-CAN", "view"] },
  "user-documents": { all: ["HR-DOC", "view"] },
  "employee-letters": { all: ["LT-ISS", "view"], own: ["SS-LTR", "view"] },
  payslips: { all: ["PY-PSL", "view"], own: ["SS-PSL", "view"] },
  "user-photos": "authenticated",
  tasks: "authenticated",
  notices: "authenticated",
  events: "authenticated",
  "sales-tasks": "authenticated",
  "job-posts": "authenticated",
  letterheads: "authenticated",
};

/** module → the permissions (any of) that let a caller store against ANOTHER owner's id. */
const UPLOAD_FOR_OTHERS: Record<StorageModule, readonly Perm[]> = {
  "user-documents": [["HR-DOC", "create"], ["HR-DOC", "edit"]],
  "employee-letters": [["LT-ISS", "create"], ["LT-ISS", "edit"]],
  payslips: [["PY-PSL", "create"], ["PY-PSL", "edit"]],
  "job-posts": [["RC-JOB", "create"], ["RC-JOB", "edit"]],
  letterheads: [["LT-TPL", "create"], ["LT-TPL", "edit"]],
  "job-applications": [["RC-CAN", "edit"]],
  "user-photos": [["HR-EMP", "create"], ["HR-EMP", "edit"]],
  tasks: [["TK-TSK", "create"], ["TK-TSK", "edit"]],
  "sales-tasks": [["SL-TSK", "create"], ["SL-TSK", "edit"]],
  notices: [["CM-NTC", "create"], ["CM-NTC", "edit"]],
  events: [["CM-NTC", "create"], ["CM-NTC", "edit"]],
};

/** Modules nobody may write into, even against their own id, without that module's write permission. */
const MANAGED_ONLY = new Set<StorageModule>(["user-documents", "employee-letters", "payslips", "job-posts", "letterheads"]);

/** module → the permission that deletes an object there. */
const DELETE_POLICY: Record<StorageModule, Perm> = {
  "user-documents": ["HR-DOC", "delete"],
  "employee-letters": ["LT-ISS", "delete"],
  payslips: ["PY-PSL", "delete"],
  "job-applications": ["RC-CAN", "delete"],
  "user-photos": ["HR-EMP", "edit"],
  tasks: ["TK-TSK", "delete"],
  "sales-tasks": ["SL-TSK", "delete"],
  notices: ["CM-NTC", "delete"],
  events: ["CM-NTC", "delete"],
  "job-posts": ["RC-JOB", "delete"],
  letterheads: ["LT-TPL", "delete"],
};

const holds = (session: Session | null | undefined, [module, action]: Perm) => can(session, module, action);

/** May this session read the object this key names? */
export function canReadObject(key: ParsedKey, session: Session | null | undefined): boolean {
  if (!session) return false;
  const policy = READ_POLICY[key.module];
  if (!policy) return false;
  if (policy === "authenticated") return true;
  if (holds(session, policy.all)) return true;
  return Boolean(policy.own && key.ownerId === session._id && holds(session, policy.own));
}

/** May this session delete the object this key names? Per module, never by ownership. */
export function canDeleteObject(key: ParsedKey, session: Session | null | undefined): boolean {
  if (!session) return false;
  const perm = DELETE_POLICY[key.module];
  return Boolean(perm && holds(session, perm));
}

/**
 * May this session upload into `module` on behalf of `ownerId`?
 *
 * A caller holding the module's write permission may act for another user (the
 * user editor attaching a document to someone else's record). Everyone else may
 * only store against their own id — and not at all in the managed document
 * modules. This is the check that makes a client-supplied ownerId safe to accept.
 */
export function canUploadAs(module: StorageModule, ownerId: string, session: Session | null | undefined): boolean {
  if (!session) return false;
  if ((UPLOAD_FOR_OTHERS[module] ?? []).some((perm) => holds(session, perm))) return true;
  if (MANAGED_ONLY.has(module)) return false;
  return ownerId === session._id;
}
