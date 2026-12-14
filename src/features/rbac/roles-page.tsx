"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Copy, ExternalLink, MoreHorizontal, Pencil, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { formatDateTime } from "@/lib/dates";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Button } from "@/ui/button";
import { DataTable, type TableColumn } from "@/ui/data-table";
import { Dialog } from "@/ui/dialog";
import { Page } from "@/ui/page";
import { rbacApi, rbacErrorMessage, rbacKeys, RbacError, useInvalidateRbac, type Role } from "./api";
import { EmptyState, RbacPage } from "./gate";
import { CreateRoleDialog, RenameRoleDialog } from "./role-dialogs";
import { useCan } from "./use-permissions";

export function RoleTypeBadge({ role }: { role: Pick<Role, "isSystem"> }) {
  return role.isSystem ? (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand">
      <ShieldCheck size={12} aria-hidden />
      System
    </span>
  ) : (
    <span className="inline-flex items-center rounded-full bg-well px-2.5 py-0.5 text-xs font-medium text-ink-2">Custom</span>
  );
}

const lastChanged = (role: Role) =>
  [role.updatedBy?.name ?? (role.isSystem ? "System" : null), role.updatedAt ? formatDateTime(role.updatedAt) : null].filter(Boolean).join(" · ");

const columns: TableColumn<Role>[] = [
  {
    id: "name",
    header: "Role name",
    value: (row) => row.name,
    sortable: true,
    cell: (row) => (
      <div className="min-w-0">
        <p className="font-medium text-ink">{row.name}</p>
        {row.description && <p className="max-w-md truncate text-xs text-muted">{row.description}</p>}
      </div>
    ),
  },
  { id: "type", header: "Type", value: (row) => (row.isSystem ? "System" : "Custom"), sortable: true, cell: (row) => <RoleTypeBadge role={row} /> },
  { id: "users", header: "Users", value: (row) => row.userCount ?? 0, sortable: true },
  { id: "changed", header: "Last changed", value: (row) => lastChanged(row) || "-", searchable: false },
];

/** /admin/roles (blueprint §8 S1). */
export function RolesPage() {
  return (
    <RbacPage title="Roles" module="AD-ROL" action="view">
      <RolesList />
    </RbacPage>
  );
}

function RolesList() {
  const router = useRouter();
  const invalidate = useInvalidateRbac();
  const canCreate = useCan("AD-ROL", "create");
  const canEdit = useCan("AD-ROL", "edit");
  const canDelete = useCan("AD-ROL", "delete");

  const { data: roles = [], isLoading, isError, error, refetch } = useQuery({ queryKey: rbacKeys.roles(), queryFn: rbacApi.roles });

  const [creating, setCreating] = useState<{ open: boolean; copyFrom: Role | null }>({ open: false, copyFrom: null });
  const [renaming, setRenaming] = useState<Role | null>(null);
  const [deleting, setDeleting] = useState<Role | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const remove = useMutation({
    mutationFn: (role: Role) => rbacApi.deleteRole(role._id, role.revision),
    onSuccess: async (response) => {
      toast.success(response.message ?? "Role deleted");
      setDeleting(null);
      await invalidate();
    },
    onError: async (failure) => {
      setDeleteError(rbacErrorMessage(failure));
      if (failure instanceof RbacError && failure.code === "REVISION_CONFLICT") await invalidate();
    },
  });

  return (
    <Page
      title="Roles"
      description="Who can see and do what"
      actions={
        canCreate && (
          <Button variant="primary" onClick={() => setCreating({ open: true, copyFrom: null })}>
            <Plus size={15} />
            New role
          </Button>
        )
      }
    >
      {isError ? (
        <EmptyState title="Couldn't load roles" action={<Button onClick={() => void refetch()}>Try again</Button>}>
          {rbacErrorMessage(error)}
        </EmptyState>
      ) : (
        <DataTable
          rows={roles}
          columns={columns}
          rowKey={(row) => row._id}
          isLoading={isLoading}
          searchPlaceholder="Search roles"
          emptyText="No roles yet."
          onRowClick={(row) => router.push(`/admin/roles/${row._id}`)}
          actions={(row) => (
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label={`Actions for ${row.name}`}
                title="Actions"
                className="flex size-8 items-center justify-center rounded-full bg-surface text-ink-2 ring-1 ring-line outline-none hover:ring-brand focus-visible:ring-2 focus-visible:ring-brand-100"
              >
                <MoreHorizontal size={15} />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                <DropdownMenuItem onClick={() => router.push(`/admin/roles/${row._id}`)}>
                  <ExternalLink /> Open
                </DropdownMenuItem>
                {canCreate && (
                  <DropdownMenuItem onClick={() => setCreating({ open: true, copyFrom: row })}>
                    <Copy /> Copy
                  </DropdownMenuItem>
                )}
                {canEdit && !row.isSystem && (
                  <DropdownMenuItem onClick={() => setRenaming(row)}>
                    <Pencil /> Rename
                  </DropdownMenuItem>
                )}
                {canDelete && !row.isSystem && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      variant="destructive"
                      onClick={() => {
                        setDeleteError(null);
                        setDeleting(row);
                      }}
                    >
                      <Trash2 /> Delete
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        />
      )}

      <CreateRoleDialog
        open={creating.open}
        onOpenChange={(open) => setCreating((current) => ({ ...current, open }))}
        roles={roles}
        copyFrom={creating.copyFrom}
      />
      <RenameRoleDialog role={renaming} onOpenChange={(open) => !open && setRenaming(null)} />

      <Dialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Delete ${deleting?.name ?? "role"}?`}
        description="The role is removed for good. The audit log keeps its history."
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleting(null)}>
              Cancel
            </Button>
            <Button variant="primary" loading={remove.isPending} onClick={() => deleting && remove.mutate(deleting)}>
              Delete role
            </Button>
          </>
        }
      >
        {deleteError ? (
          <p role="alert" className="rounded-xl bg-brand-50 px-3 py-2 text-[13px] text-brand">
            {deleteError}
          </p>
        ) : deleting && deleting.userCount > 0 ? (
          <p className="text-[13px] text-ink-2">
            {deleting.userCount} user{deleting.userCount === 1 ? " holds" : "s hold"} this role — reassign them first.
          </p>
        ) : (
          <p className="text-[13px] text-ink-2">Nobody holds this role.</p>
        )}
      </Dialog>
    </Page>
  );
}
