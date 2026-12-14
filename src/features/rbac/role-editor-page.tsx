"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Copy, Info, Lock, Pencil, RotateCcw, Users } from "lucide-react";
import { toast } from "sonner";

import { formatDateTime } from "@/lib/dates";
import { getModule } from "@/lib/rbac/catalogue";
import { Button } from "@/ui/button";
import { Dialog } from "@/ui/dialog";
import { FieldShell, TextArea } from "@/ui/form-controls";
import { Page } from "@/ui/page";
import { isConflict, rbacApi, rbacErrorMessage, rbacKeys, RbacError, useInvalidateRbac, type Role } from "./api";
import { EmptyState, RbacPage } from "./gate";
import { MIN_REASON, changeCount, cleanGrants, describeChange, diffGrants, touchesSensitive, type GrantsDiff, type Matrix } from "./matrix";
import { PermissionGrid } from "./permission-grid";
import { CreateRoleDialog, RenameRoleDialog } from "./role-dialogs";
import { RoleTypeBadge } from "./roles-page";
import { useUnsavedChanges } from "./unsaved-changes";
import { useCan } from "./use-permissions";


/** /admin/roles/[roleId] (blueprint §8 S2). */
export function RoleEditorPage({ roleId }: { roleId: string }) {
  return (
    <RbacPage title="Role" module="AD-ROL" action="view">
      <RoleEditor roleId={roleId} />
    </RbacPage>
  );
}

/** The matrix being edited, and the role revision it was started from (sent on save). */
type Draft = { grants: Matrix; revision: number };

function RoleEditor({ roleId }: { roleId: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const invalidate = useInvalidateRbac();
  const canEdit = useCan("AD-ROL", "edit");
  const canCreate = useCan("AD-ROL", "create");

  const roleQuery = useQuery({ queryKey: rbacKeys.role(roleId), queryFn: () => rbacApi.role(roleId) });
  const role = roleQuery.data;
  // the list feeds "Copy to customise"'s Start-from choices
  const rolesQuery = useQuery({ queryKey: rbacKeys.roles(), queryFn: rbacApi.roles, enabled: canCreate });

  const baseline = useMemo(() => cleanGrants(role?.grants), [role?.grants]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const current = draft?.grants ?? baseline;
  const diff = useMemo(() => diffGrants(baseline, current), [baseline, current]);
  const changes = changeCount(diff);
  const dirty = changes > 0;
  const confirmLeave = useUnsavedChanges(dirty);

  const [reviewing, setReviewing] = useState(false);
  const [copying, setCopying] = useState(false);
  const [renaming, setRenaming] = useState<Role | null>(null);

  // the matrix opens read-only; Edit (beside the search box) turns the ticks on
  const [editing, setEditing] = useState(false);
  const editableRole = Boolean(role) && !role?.superAdmin && canEdit;
  const readOnly = !editableRole || !editing;

  const stopEditing = () => {
    if (dirty && !window.confirm("Discard your unsaved changes?")) return;
    setDraft(null);
    setEditing(false);
  };

  const edit = (next: Matrix) => {
    if (!role) return;
    setDraft((existing) => ({ grants: next, revision: existing?.revision ?? role.revision }));
  };

  const reload = async () => {
    setDraft(null);
    setReviewing(false);
    setEditing(false);
    await Promise.all([roleQuery.refetch(), invalidate()]);
  };

  const back = () => {
    if (confirmLeave()) router.push("/admin/roles");
  };

  if (roleQuery.isLoading) {
    return (
      <Page title="Role">
        <p className="text-sm text-muted">Loading role…</p>
      </Page>
    );
  }

  if (roleQuery.isError || !role) {
    const notFound = roleQuery.error instanceof RbacError && roleQuery.error.status === 404;
    return (
      <Page title="Role" actions={<BackButton onClick={back} />}>
        <EmptyState title={notFound ? "Role not found" : "Couldn't load this role"} action={!notFound && <Button onClick={() => void roleQuery.refetch()}>Try again</Button>}>
          {notFound ? "It may have been deleted." : rbacErrorMessage(roleQuery.error)}
        </EmptyState>
      </Page>
    );
  }

  return (
    <Page
      title={role.name}
      description="Role"
      className="min-w-0"
      actions={
        <>
          <BackButton onClick={back} />
          {role.isSystem && canCreate && (
            <Button variant="primary" onClick={() => setCopying(true)}>
              <Copy size={15} /> Copy to customise
            </Button>
          )}
          {!role.isSystem && canEdit && (
            <Button onClick={() => setRenaming(role)}>
              <Pencil size={15} /> Rename
            </Button>
          )}
        </>
      }
    >
      <section className="flex flex-wrap items-center gap-4 rounded-2xl bg-brand-50 p-4 ring-1 ring-brand-100 sm:p-5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate text-lg font-medium text-ink">{role.name}</h2>
            <RoleTypeBadge role={role} />
          </div>
          <p className="mt-1 text-[13px] text-ink-2">{role.description || <span className="text-subtle">No description</span>}</p>
          {(role.updatedBy || role.updatedAt) && (
            <p className="mt-1 text-xs text-muted">
              Last changed{role.updatedBy ? ` by ${role.updatedBy.name}` : ""}
              {role.updatedAt ? ` · ${formatDateTime(role.updatedAt)}` : ""}
            </p>
          )}
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-surface px-3 py-1 text-xs font-medium text-ink ring-1 ring-line">
          <Users size={13} aria-hidden />
          {role.userCount} user{role.userCount === 1 ? "" : "s"}
        </span>
      </section>

      {role.superAdmin ? (
        <Notice icon={<Info size={15} aria-hidden />}>Admin always has every permission, including modules added later. It can't be edited.</Notice>
      ) : !canEdit ? (
        <Notice icon={<Lock size={15} aria-hidden />}>You can view this role but not change it.</Notice>
      ) : role.isSystem ? (
        <Notice icon={<Info size={15} aria-hidden />}>
          Every user has the {role.name} role, so changes here apply to everyone. It can't be renamed or deleted.
        </Notice>
      ) : null}

      <PermissionGrid
        grants={current}
        superAdmin={role.superAdmin}
        onChange={readOnly ? undefined : edit}
        baseline={readOnly ? undefined : baseline}
        toolbar={
          editableRole &&
          (editing ? (
            <Button variant="outline" onClick={stopEditing}>
              Cancel
            </Button>
          ) : (
            <Button variant="primary" onClick={() => setEditing(true)}>
              <Pencil size={15} /> Edit
            </Button>
          ))
        }
      />

      {!readOnly && (
        <div
          className={
            "sticky bottom-3 z-30 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface px-4 py-3 shadow-[0_12px_30px_-12px_rgb(28_28_32/0.35)] ring-1 ring-line"
          }
        >
          <p className="text-[13px] text-ink-2" aria-live="polite">
            {dirty ? `${changes} change${changes === 1 ? "" : "s"}` : "No changes"}
          </p>
          <div className="flex gap-2">
            <Button variant="ghost" disabled={!dirty} onClick={() => setDraft(null)}>
              <RotateCcw size={14} /> Discard
            </Button>
            <Button variant="primary" disabled={!dirty} onClick={() => setReviewing(true)}>
              Review &amp; save
            </Button>
          </div>
        </div>
      )}

      {reviewing && draft && (
        <ReviewDialog
          role={role}
          draft={draft}
          diff={diff}
          onClose={() => setReviewing(false)}
          onReload={reload}
          onSaved={(saved) => {
            queryClient.setQueryData(rbacKeys.role(roleId), saved);
            setDraft(null);
            setReviewing(false);
            setEditing(false);
          }}
        />
      )}

      <CreateRoleDialog open={copying} onOpenChange={setCopying} roles={rolesQuery.data ?? [role]} copyFrom={role} />
      <RenameRoleDialog role={renaming} onOpenChange={(open) => !open && setRenaming(null)} />
    </Page>
  );
}

function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <Button variant="outline" onClick={onClick}>
      <ArrowLeft size={15} /> Back to Roles
    </Button>
  );
}

function Notice({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-2 rounded-xl bg-well px-3 py-2.5 text-[13px] text-ink-2">
      <span className="mt-0.5 text-brand">{icon}</span>
      <span>{children}</span>
    </p>
  );
}

function ChangeList({ title, items, tone }: { title: string; items: GrantsDiff["granted"]; tone: "add" | "remove" }) {
  if (items.length === 0) return null;
  return (
    <div>
      <p className="mb-1.5 text-xs font-medium text-muted">{title}</p>
      <ul className="flex flex-col gap-1">
        {items.map((change) => (
          <li key={change.module} className="flex items-start gap-2 text-[13px]">
            <span className={tone === "add" ? "font-semibold text-emerald-600" : "font-semibold text-brand"}>{tone === "add" ? "+" : "−"}</span>
            <span className="text-ink">
              {describeChange(change)}
              {getModule(change.module)?.sensitive && <Lock size={11} className="ml-1 inline text-brand" aria-label="Sensitive" />}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ReviewDialog({
  role,
  draft,
  diff,
  onClose,
  onReload,
  onSaved,
}: {
  role: Role;
  draft: Draft;
  diff: GrantsDiff;
  onClose: () => void;
  onReload: () => Promise<unknown>;
  onSaved: (role: Role) => void;
}) {
  const invalidate = useInvalidateRbac();
  const [reason, setReason] = useState("");
  const [forceReason, setForceReason] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);
  const needsReason = touchesSensitive(diff) || forceReason;
  const reasonShort = needsReason && reason.trim().length < MIN_REASON;

  const save = useMutation({
    mutationFn: () => rbacApi.savePermissions(role._id, { revision: draft.revision, grants: draft.grants, reason: reason.trim() || undefined }),
    onSuccess: async (response) => {
      toast.success(response.message ?? "Permissions saved");
      onSaved(response.data);
      await invalidate();
    },
    onError: (failure) => {
      if (isConflict(failure)) setConflict(true);
      if (failure instanceof RbacError && failure.code === "REASON_REQUIRED") setForceReason(true);
      setError(rbacErrorMessage(failure));
    },
  });

  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Save changes to ${role.name}?`}
      description="Everyone holding this role gets the new permissions straight away."
      size="lg"
      footer={
        conflict ? (
          <>
            <Button variant="ghost" onClick={onClose}>
              Keep editing
            </Button>
            <Button variant="primary" onClick={() => void onReload()}>
              <RotateCcw size={14} /> Reload (discard my changes)
            </Button>
          </>
        ) : (
          <>
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button
              variant="primary"
              loading={save.isPending}
              onClick={() => {
                if (reasonShort) {
                  setError(`Give a reason of at least ${MIN_REASON} characters.`);
                  return;
                }
                setError(null);
                save.mutate();
              }}
            >
              Save
            </Button>
          </>
        )
      }
    >
      <div className="flex flex-col gap-4">
        <ChangeList title="Granted" items={diff.granted} tone="add" />
        <ChangeList title="Removed" items={diff.removed} tone="remove" />
        {needsReason && !conflict && (
          <FieldShell
            id="permissions-reason"
            label="Reason"
            required
            hint={`Sensitive permissions changed — the reason is kept in the audit log (at least ${MIN_REASON} characters).`}
          >
            <TextArea id="permissions-reason" value={reason} onValueChange={setReason} maxLength={500} placeholder="Why is this change needed?" invalid={Boolean(error) && reasonShort} />
          </FieldShell>
        )}
        {error && (
          <p role="alert" className="rounded-xl bg-brand-50 px-3 py-2 text-[13px] text-brand">
            {error}
          </p>
        )}
      </div>
    </Dialog>
  );
}
