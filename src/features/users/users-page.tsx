"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react";

import { http } from "@/lib/http";
import { notify } from "@/lib/toast";
import { toDateInput } from "@/lib/dates";
import { legacyDeleteConfirm } from "@/features/resources/types";
import { resourceKey, useResourceList } from "@/features/resources/use-resource";
import { Button } from "@/ui/button";
import { Confirm } from "@/ui/confirm";
import { DataTable, type TableColumn } from "@/ui/data-table";
import { Dialog } from "@/ui/dialog";
import { Page } from "@/ui/page";
import { USER_FORM_ID, UserForm } from "./user-form";
import type { UserDoc } from "./user-model";

const LIST = "/api/users/allusers";
/** Legacy forms posted to the relative "api/users/register" (ledger #52: now absolute) */
const REGISTER = "/api/users/register";

const refName = (value: UserDoc["department"]) => (value && typeof value === "object" ? value.name : undefined);

/** Legacy page's local getDateFormat: YYYY-MM-DD in the browser's time zone; missing → "-" */
const joinedDate = (value?: string) => toDateInput(value) || "-";

const columns: TableColumn<UserDoc>[] = [
  { id: "userCode", header: "User Code", value: (row) => row.userCode, sortable: true },
  { id: "user", header: "User", value: (row) => `${row.firstName} ${row.lastName}`, sortable: true },
  { id: "mobileNumber", header: "Phone", value: (row) => row.mobileNumber },
  { id: "email", header: "Email", value: (row) => row.email || "-" },
  { id: "department", header: "Department", value: (row) => refName(row.department) || "-" },
  { id: "userType", header: "User Type", value: (row) => row.userType || "-" },
  { id: "joinedDate", header: "Joined Date", value: (row) => (row.joinedDate ? joinedDate(row.joinedDate) : "-") },
  {
    id: "activeStatus",
    header: " Status",
    value: (row) => (row.activeStatus ? (row.activeStatus === "active" ? "Active" : "Inactive") : "-"),
    cell: (row) =>
      row.activeStatus ? (
        row.activeStatus === "active" ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
            <span className="size-1.5 rounded-full bg-emerald-500" />
            Active
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand">
            <span className="size-1.5 rounded-full bg-brand" />
            Inactive
          </span>
        )
      ) : (
        "-"
      ),
  },
];

/**
 * /allusers (blueprint §9.3 module 5): users list with Add / Edit / Delete and
 * the one user form (ledger #49). Writes go to /api/users/register (POST create,
 * PUT update) and DELETE /api/users/:id, as in the legacy screen.
 */
export function UsersPage() {
  const queryClient = useQueryClient();
  const { data = [], isLoading } = useResourceList<UserDoc>(LIST);
  // reset on every Add, so Add after Edit always creates (ledger #37)
  const [modal, setModal] = useState<{ open: boolean; record: UserDoc | null }>({ open: false, record: null });
  const close = () => setModal((current) => ({ ...current, open: false }));

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: resourceKey(LIST) }),
      queryClient.invalidateQueries({ queryKey: resourceKey("/api/users") }),
    ]);
  const handlers = {
    onSuccess: (response: { message?: string }) => {
      notify.success(response.message);
      return refresh();
    },
    onError: notify.error,
  };

  const save = useMutation({
    mutationFn: (body: Record<string, unknown>) => (body._id ? http.put(REGISTER, body) : http.post(REGISTER, body)),
    ...handlers,
  });
  const remove = useMutation({ mutationFn: (id: string) => http.delete(`/api/users/${id}`), ...handlers });

  const submit = async (body: Record<string, unknown>) => {
    const record = modal.record;
    await save.mutateAsync(record ? { ...body, _id: record._id } : body);
    close();
  };

  return (
    <Page
      title="Users"
      actions={
        <Button variant="primary" onClick={() => setModal({ open: true, record: null })}>
          <Plus size={15} />
          Add User
        </Button>
      }
    >
      <DataTable
        rows={data}
        columns={columns}
        rowKey={(row) => row._id}
        isLoading={isLoading}
        actions={(row) => (
          <>
            <Button size="icon-sm" aria-label="Edit" title="Edit" onClick={() => setModal({ open: true, record: row })}>
              <Pencil size={14} />
            </Button>
            <Confirm
              title={legacyDeleteConfirm.title}
              okText={legacyDeleteConfirm.okText}
              cancelText={legacyDeleteConfirm.cancelText}
              onConfirm={() => remove.mutateAsync(row._id)}
            >
              <Button size="icon-sm" variant="danger" aria-label="Delete" title="Delete">
                <Trash2 size={14} />
              </Button>
            </Confirm>
          </>
        )}
      />

      <Dialog
        open={modal.open}
        onOpenChange={(open) => (open ? null : close())}
        title={modal.record ? "Update User" : "Add User"}
        size="xl"
        footer={
          <>
            {/* Cancel closes the dialog instead of reloading the page (ledger #40) */}
            <Button variant="ghost" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" form={USER_FORM_ID} variant="primary" loading={save.isPending}>
              Submit
            </Button>
          </>
        }
      >
        {modal.open && <UserForm key={modal.record?._id ?? "new"} record={modal.record} onSubmit={submit} />}
      </Dialog>
    </Page>
  );
}
