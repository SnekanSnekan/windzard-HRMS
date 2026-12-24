"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Lock } from "lucide-react";

import { cn } from "@/lib/cn";
import { rbacApi, rbacKeys, type Role } from "@/features/rbac/api";
import { isSensitiveRole, MIN_REASON } from "@/features/rbac/matrix";
import { useCan } from "@/features/rbac/use-permissions";
import { Checkbox } from "@/ui/checkbox";
import { FieldShell, TextArea } from "@/ui/form-controls";
import { FormSection } from "@/ui/stepper-form";
import type { ReviewGroup } from "@/ui/stepper";

/**
 * Roles picked on the Add User form.
 *
 * A new account always starts with the Employee system role (the register
 * route sets it; a user write never carries roles). What is picked here is
 * applied straight after the user is created, through the same
 * PUT /api/users/[id]/roles the record's Access tab uses, so the server's
 * rules still decide: AD-USR:edit, only roles within the caller's own rights,
 * and a reason (kept in the audit log) when a sensitive role is involved.
 *
 * Only offered to someone who could do that on the Access tab anyway
 * (AD-USR:edit and AD-ROL:view, to list the roles).
 */
export function useNewUserRoles() {
  const canAssign = useCan("AD-USR", "edit");
  const canListRoles = useCan("AD-ROL", "view");
  const enabled = canAssign && canListRoles;
  const roles = useQuery({ queryKey: rbacKeys.roles(), queryFn: rbacApi.roles, enabled, retry: false });

  const list: Role[] = roles.data ?? [];
  const employee = list.find((role) => role.key === "employee");
  /* null = untouched, which means the Employee default */
  const [picked, setPicked] = useState<string[] | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string>();

  const defaults = employee ? [employee._id] : [];
  const roleIds = picked ?? defaults;
  const changed = picked !== null && !(picked.length === defaults.length && picked.every((id) => defaults.includes(id)));
  const sensitive = list.filter((role) => roleIds.includes(role._id) && isSensitiveRole(role)).length > 0;
  const needsReason = changed && sensitive;

  const toggle = (id: string, on: boolean) => {
    setError(undefined);
    setPicked((current) => {
      const base = current ?? defaults;
      return on ? [...base.filter((x) => x !== id), id] : base.filter((x) => x !== id);
    });
  };

  /** Checked before the user is created, so nothing is half-done. */
  const validate = (): string | undefined => {
    if (!enabled || !changed) return undefined;
    const message =
      roleIds.length === 0
        ? "A user needs at least one role."
        : needsReason && reason.trim().length < MIN_REASON
          ? `Give a reason of at least ${MIN_REASON} characters — a sensitive role is picked.`
          : undefined;
    setError(message);
    return message;
  };

  /** Applies the picked roles to the new user; nothing to do when the default was kept. */
  const apply = async (userId: string) => {
    if (!enabled || !changed) return;
    const current = await rbacApi.userRoles(userId);
    await rbacApi.setUserRoles(userId, { roleIds, revision: current.revision, reason: reason.trim() || undefined });
  };

  const names = list.filter((role) => roleIds.includes(role._id)).map((role) => role.name);
  const review: ReviewGroup | undefined = enabled
    ? { title: "Roles", step: 0, items: [{ label: "Roles", value: names.join(", ") || "-" }] }
    : undefined;

  const section = enabled ? (
    <FormSection id="roles" heading="Roles">
      {roles.isLoading ? (
        <p className="text-sm text-muted">Loading roles…</p>
      ) : roles.isError ? (
        <p className="text-sm text-muted">Couldn&apos;t load roles. The user will get the Employee role; change it later on their Access tab.</p>
      ) : (
        <div className="flex flex-col gap-3">
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((role) => {
              const id = `new-user-role-${role._id}`;
              return (
                <li key={role._id} className="flex items-start gap-2.5 rounded-xl bg-surface px-3 py-2 ring-1 ring-line">
                  <Checkbox id={id} checked={roleIds.includes(role._id)} onChange={(event) => toggle(role._id, event.target.checked)} className="mt-0.5" />
                  <label htmlFor={id} className="min-w-0 cursor-pointer text-[13px]">
                    <span className="flex flex-wrap items-center gap-1.5 font-medium text-ink">
                      {role.name}
                      {isSensitiveRole(role) && <Lock size={11} className="text-brand" aria-label="Sensitive" />}
                    </span>
                    {role.description && <span className="block truncate text-xs text-muted">{role.description}</span>}
                  </label>
                </li>
              );
            })}
          </ul>
          {needsReason && (
            <FieldShell
              id="new-user-role-reason"
              label="Reason"
              required
              hint={`A sensitive role is picked; the reason is kept in the audit log (at least ${MIN_REASON} characters).`}
            >
              <TextArea id="new-user-role-reason" value={reason} onValueChange={setReason} maxLength={500} placeholder="Why does this user need it?" />
            </FieldShell>
          )}
          {error && (
            <p role="alert" className={cn("rounded-xl bg-brand-50 px-3 py-2 text-[13px] text-brand")}>
              {error}
            </p>
          )}
        </div>
      )}
    </FormSection>
  ) : null;

  return { section, review, validate, apply };
}
