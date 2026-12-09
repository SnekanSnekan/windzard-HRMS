import "server-only";

import { isAdminType, type Session } from "@/server/auth/session";

import type { ParsedKey, StorageModule } from "./paths";

/*
 * Who may read a stored object, decided from the key's own module and owner.
 *
 * The matrix is the approved one. It is deliberately stricter than the API's
 * generic rules in src/helpers/access.ts: an employee may GET /api/tasks, but
 * that must not become a way to read a candidate's résumé or another
 * employee's PAN card just because the key was mentioned in a response.
 *
 *   job-applications   admin only          (résumés)
 *   user-documents     admin only          (PAN / Aadhaar / documentChecklist)
 *   employee-letters   admin or the owner
 *   payslips           admin or the owner
 *   user-photos        any signed-in user  (rendered in list views)
 *   tasks / notices / events / sales-tasks
 *                      any signed-in user  (matches the existing GET rules)
 *   job-posts          any signed-in user  (job images; admins upload them,
 *                      and the public page gets a server-signed link)
 *   letterheads        any signed-in user  (the letter background; every
 *                      employee viewing their own letter needs it)
 *
 * Deletion is admin-only for every module, without exception.
 */

type ReadPolicy = "admin" | "admin-or-owner" | "authenticated";

const READ_POLICY: Record<StorageModule, ReadPolicy> = {
  "job-applications": "admin",
  "user-documents": "admin",
  "employee-letters": "admin-or-owner",
  payslips: "admin-or-owner",
  "user-photos": "authenticated",
  tasks: "authenticated",
  notices: "authenticated",
  events: "authenticated",
  "sales-tasks": "authenticated",
  "job-posts": "authenticated",
  letterheads: "authenticated",
};

/** May this session read the object this key names? */
export function canReadObject(key: ParsedKey, session: Session | null | undefined): boolean {
  if (!session) return false;
  const policy = READ_POLICY[key.module];
  if (isAdminType(session.userType)) return true;
  if (policy === "admin") return false;
  if (policy === "admin-or-owner") return key.ownerId === session._id;
  return true;
}

/** Deletion is admin-only everywhere. */
export function canDeleteObject(session: Session | null | undefined): boolean {
  return Boolean(session && isAdminType(session.userType));
}

/**
 * May this session upload into `module` on behalf of `ownerId`?
 *
 * An employee may only ever store against their own id. An admin may act for
 * another user, which is what the user editor does when it attaches a photo or
 * a document to someone else's record. This is the check that makes a
 * client-supplied ownerId safe to accept at all.
 */
export function canUploadAs(module: StorageModule, ownerId: string, session: Session): boolean {
  if (isAdminType(session.userType)) return true;
  // employees may not write into the admin-only document modules at all
  if (module === "user-documents" || module === "employee-letters" || module === "payslips" || module === "job-posts" || module === "letterheads") return false;
  return ownerId === session._id;
}
