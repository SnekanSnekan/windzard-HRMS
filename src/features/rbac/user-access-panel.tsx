"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Lock, RotateCcw, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/cn";
import { isDemoActive } from "@/lib/demo";
import { Button } from "@/ui/button";
import { Checkbox } from "@/ui/checkbox";
import { FieldShell, TextArea } from "@/ui/form-controls";
import { isConflict, rbacApi, rbacErrorMessage, rbacKeys, RbacError, useInvalidateRbac, type Role, type UserRoles } from "./api";
import { DEMO_NOTICE, EmptyState } from "./gate";
import { cleanGrants, diffIds, isSensitiveRole, sameIds } from "./matrix";
import { PermissionGrid } from "./permission-grid";
import { MIN_REASON } from "./matrix";
import { useCan } from "./use-permissions";

type RoleOption = { _id: string; name: string; description?: string; superAdmin: boolean; isSystem?: boolean; sensitive: boolean };

/** Role chips, e.g. in the record header and the users list. */
export function RoleChips({ roles, className }: { roles: Array<{ _id: string; name: string; superAdmin?: boolean }>; className?: string }) {
  if (roles.length === 0) return <span className="text-xs text-subtle">No roles</span>;
  return (
    <span className={cn("flex flex-wrap gap-1", className)}>
      {roles.map((role) => (
        <span
          key={role._id}
          className={cn(
            "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium",
            role.superAdmin ? "bg-brand-50 text-brand" : "bg-well text-ink-2"
          )}
        >
          {role.superAdmin && <ShieldCheck size={11} aria-hidden />}
          {role.name}
        </span>
      ))}
    </span>
  );
}

/**
 * The "Access" section of a user's record (blueprint §8 S3): their roles, the
 * role picker for AD-USR:edit holders, and the effective permissions with the
 * roles each one comes from.
 */
export function UserAccessPanel({ userId }: { userId: string }) {
  if (isDemoActive()) return <EmptyState title="Not available in demo mode">{DEMO_NOTICE}</EmptyState>;
  return <AccessPanel userId={userId} />;
}

function AccessPanel({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const invalidate = useInvalidateRbac();
  const canAssign = useCan("AD-USR", "edit");
  const canListRoles = useCan("AD-ROL", "view");

  const access = useQuery({ queryKey: rbacKeys.userRoles(userId), queryFn: () => rbacApi.userRoles(userId) });
  // full roles (with grants) tell which are sensitive; without AD-ROL:view only the held ones are known
  const rolesQuery = useQuery({ queryKey: rbacKeys.roles(), queryFn: rbacApi.roles, enabled: canListRoles || canAssign, retry: false });

  const data = access.data;
  const options = useMemo<RoleOption[]>(() => {
    const full: Role[] = rolesQuery.data ?? [];
    if (full.length) {
      return full.map((role) => ({
        _id: role._id,
        name: role.name,
        description: role.description,
        superAdmin: role.superAdmin,
        isSystem: role.isSystem,
        sensitive: isSensitiveRole({ superAdmin: role.superAdmin, grants: role.grants }),
      }));
    }
    return (data?.roles ?? []).map((role) => ({ _id: role._id, name: role.name, superAdmin: role.superAdmin, sensitive: role.superAdmin }));
  }, [rolesQuery.data, data?.roles]);

  const [draft, setDraft] = useState<{ roleIds: string[]; revision: number } | null>(null);
  const selected = draft?.roleIds ?? data?.roleIds ?? [];
  const dirty = Boolean(data && draft && !sameIds(data.roleIds, draft.roleIds));
  const { added, removed } = diffIds(data?.roleIds ?? [], selected);
  const byId = new Map(options.map((option) => [option._id, option]));
  const touchesSensitive = [...added, ...removed].some((id) => byId.get(id)?.sensitive ?? true);
  const [forceReason, setForceReason] = useState(false);
  const needsReason = dirty && (touchesSensitive || forceReason);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);

  const editable = Boolean(data) && canAssign && !data?.self;
  const assignable = new Set(data?.assignable ?? []);

  const toggle = (roleId: string, on: boolean) => {
    if (!data) return;
    setError(null);
    setDraft((current) => {
      const base = current ?? { roleIds: data.roleIds, revision: data.revision };
      const roleIds = on ? [...base.roleIds.filter((id) => id !== roleId), roleId] : base.roleIds.filter((id) => id !== roleId);
      return { ...base, roleIds };
    });
  };

  const reset = () => {
    setDraft(null);
    setReason("");
    setError(null);
    setConflict(false);
    setForceReason(false);
  };

  const save = useMutation({
    mutationFn: () => rbacApi.setUserRoles(userId, { roleIds: selected, revision: draft?.revision ?? data!.revision, reason: reason.trim() || undefined }),
    onSuccess: async (response) => {
      toast.success(response.message ?? "Roles updated");
      queryClient.setQueryData<UserRoles>(rbacKeys.userRoles(userId), response.data);
      reset();
      await invalidate();
    },
    onError: (failure) => {
      if (isConflict(failure)) setConflict(true);
      if (failure instanceof RbacError && failure.code === "REASON_REQUIRED") setForceReason(true);
      setError(rbacErrorMessage(failure));
    },
  });

  const submit = () => {
    if (selected.length === 0) {
      setError("A user needs at least one role.");
      return;
    }
    if (needsReason && reason.trim().length < MIN_REASON) {
      setError(`Give a reason of at least ${MIN_REASON} characters — this change involves a sensitive role.`);
      return;
    }
    setError(null);
    save.mutate();
  };

  if (access.isLoading) return <p className="text-sm text-muted">Loading access…</p>;
  if (access.isError || !data) {
    return (
      <EmptyState title="Couldn't load this user's access" action={<Button onClick={() => void access.refetch()}>Try again</Button>}>
        {rbacErrorMessage(access.error)}
      </EmptyState>
    );
  }

  const effectiveGrants = cleanGrants(data.effective.grants);

  /*
   * While roles are being picked, the grid below previews what the user WOULD
   * get, so ticking Admin shows Admin's access before Save. It needs every
   * role's grants (rolesQuery); without them the saved access stays shown.
   * Changed boxes are marked against the saved access.
   */
  const fullRoles: Role[] = rolesQuery.data ?? [];
  const preview = dirty && fullRoles.length > 0
    ? (() => {
        const picked = fullRoles.filter((role) => selected.includes(role._id));
        const sources: Record<string, string[]> = {};
        const union: Record<string, string[]> = {};
        for (const role of picked) {
          for (const [moduleKey, actions] of Object.entries(cleanGrants(role.grants))) {
            union[moduleKey] = [...new Set([...(union[moduleKey] ?? []), ...actions])];
            for (const action of actions) (sources[`${moduleKey}:${action}`] ??= []).push(role.name);
          }
        }
        return { grants: cleanGrants(union), superAdmin: picked.some((role) => role.superAdmin), sources };
      })()
    : null;

  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="mb-2 text-xs font-medium text-muted">Roles</p>
        <RoleChips roles={data.roles} />
        {data.self && (
          <p className="mt-2 flex items-center gap-1.5 text-xs text-muted">
            <Lock size={12} aria-hidden /> This is your own account — another administrator has to change your roles.
          </p>
        )}
      </div>

      {editable && (
        <div className="flex flex-col gap-3 rounded-2xl bg-well p-4 ring-1 ring-line">
          <p className="text-[13px] font-medium text-ink">Assign roles</p>
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {options.map((option) => {
              const held = selected.includes(option._id);
              const allowed = assignable.has(option._id);
              const id = `assign-role-${option._id}`;
              return (
                <li
                  key={option._id}
                  title={allowed ? option.description || undefined : "Includes rights you don't have"}
                  className={cn("flex items-start gap-2.5 rounded-xl bg-surface px-3 py-2 ring-1 ring-line", !allowed && "opacity-60")}
                >
                  <Checkbox id={id} checked={held} disabled={!allowed || save.isPending} onChange={(event) => toggle(option._id, event.target.checked)} className="mt-0.5" />
                  <label htmlFor={id} className={cn("min-w-0 text-[13px]", allowed ? "cursor-pointer" : "cursor-not-allowed")}>
                    <span className="flex flex-wrap items-center gap-1.5 font-medium text-ink">
                      {option.name}
                      {option.sensitive && <Lock size={11} className="text-brand" aria-label="Sensitive" />}
                    </span>
                    {!allowed ? (
                      <span className="block text-xs text-muted">Includes rights you don&apos;t have</span>
                    ) : option.description ? (
                      <span className="block truncate text-xs text-muted">{option.description}</span>
                    ) : null}
                  </label>
                </li>
              );
            })}
          </ul>

          {needsReason && !conflict && (
            <FieldShell id="assign-reason" label="Reason" required hint={`This change involves a sensitive role; the reason is kept in the audit log (at least ${MIN_REASON} characters).`}>
              <TextArea id="assign-reason" value={reason} onValueChange={setReason} maxLength={500} placeholder="Why is this change needed?" />
            </FieldShell>
          )}

          {error && (
            <p role="alert" className="rounded-xl bg-brand-50 px-3 py-2 text-[13px] text-brand">
              {error}
            </p>
          )}

          <div className="flex flex-wrap justify-end gap-2">
            {conflict ? (
              <Button
                variant="primary"
                onClick={() => {
                  reset();
                  void access.refetch();
                }}
              >
                <RotateCcw size={14} /> Reload
              </Button>
            ) : (
              <>
                <Button variant="ghost" disabled={!dirty || save.isPending} onClick={reset}>
                  Discard
                </Button>
                <Button variant="primary" disabled={!dirty} loading={save.isPending} onClick={submit}>
                  Save roles
                </Button>
              </>
            )}
          </div>
        </div>
      )}

      <div>
        <p className="mb-2 text-xs font-medium text-muted">
          Effective permissions
          {preview && <span className="ml-2 rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-medium text-brand">Preview — not saved yet</span>}
        </p>
        <p className="mb-3 text-xs text-muted">
          {(preview ? preview.superAdmin : data.effective.superAdmin)
            ? preview
              ? "With the Admin role picked: every permission, always."
              : "Holds the Admin role: every permission, always."
            : preview
              ? "What the picked roles would allow together. Marked boxes change on Save roles."
              : "Everything this user's roles allow together. Hover a tick to see which role grants it."}
        </p>
        {preview ? (
          <PermissionGrid grants={preview.grants} superAdmin={preview.superAdmin} sources={preview.sources} baseline={data.effective.superAdmin ? undefined : effectiveGrants} />
        ) : (
          <PermissionGrid grants={effectiveGrants} superAdmin={data.effective.superAdmin} sources={data.sources} />
        )}
      </div>
    </div>
  );
}
