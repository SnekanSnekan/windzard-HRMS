"use client";

import { can } from "@/lib/rbac/can";
import { usePermissions } from "@/features/rbac/use-permissions";

/*
 * What the signed-in user may see and do on an employee record (RBAC
 * blueprint §8 S3). Replaces the old isAdmin checks; the API re-checks all of
 * it, and strips what the caller may not read, so this only decides what is
 * drawn.
 *
 *   HR-EMP  the record itself: view / create / edit / delete
 *   HR-PAY  the salary, bank and earnings sections: hidden without view, read-only without edit
 *   HR-DOC  PAN, Aadhaar and the document checklist
 *   AD-USR  activation (the Status field) and role assignment
 */

/** The form sections HR-PAY covers. */
export const PAY_SECTIONS = ["salary", "bank", "earnings"] as const;

/** The fields HR-DOC covers. */
export const DOCUMENT_FIELDS = ["aadhar", "panNumber", "documentChecklist"] as const;

/** The field AD-USR:edit covers. */
export const ACTIVATION_FIELD = "activeStatus";

export function useUserRecordAccess() {
  const { access, isLoading } = usePermissions();
  return {
    isLoading,
    view: can(access, "HR-EMP", "view"),
    create: can(access, "HR-EMP", "create"),
    edit: can(access, "HR-EMP", "edit"),
    remove: can(access, "HR-EMP", "delete"),
    payView: can(access, "HR-PAY", "view"),
    payEdit: can(access, "HR-PAY", "edit"),
    docView: can(access, "HR-DOC", "view"),
    docCreate: can(access, "HR-DOC", "create"),
    docEdit: can(access, "HR-DOC", "edit"),
    activate: can(access, "AD-USR", "edit"),
    accessView: can(access, "AD-USR", "view"),
  };
}

export type UserRecordAccess = ReturnType<typeof useUserRecordAccess>;

/**
 * Which form fields to leave out entirely (`hidden`) and which to show but not
 * let anyone change (`locked`). Both are left out of validation and of the
 * request body, so a field the caller may not touch is never sent.
 */
export function formFieldRules(
  rights: UserRecordAccess,
  sectionFields: (sectionId: string) => string[],
  isEdit: boolean
): { hidden: Set<string>; locked: Set<string> } {
  const hidden = new Set<string>();
  const locked = new Set<string>();
  for (const section of PAY_SECTIONS) {
    for (const name of sectionFields(section)) {
      if (!rights.payView) hidden.add(name);
      else if (!rights.payEdit) locked.add(name);
    }
  }
  const docWrite = isEdit ? rights.docEdit : rights.docCreate || rights.docEdit;
  for (const name of DOCUMENT_FIELDS) {
    if (!rights.docView && !docWrite) hidden.add(name);
    else if (!docWrite) locked.add(name);
  }
  if (!rights.activate) locked.add(ACTIVATION_FIELD);
  return { hidden, locked };
}
