"use client";

import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";

import { Button } from "@/ui/button";
import { Confirm } from "@/ui/confirm";
import { DataTable } from "@/ui/data-table";
import { Dialog } from "@/ui/dialog";
import { Page } from "@/ui/page";
import { ResourceForm } from "./resource-form";
import { arrayKinds } from "@/fields/kinds";
import { legacyDeleteConfirm, type FormValue, type FormValues, type ResourceConfig } from "./types";
import { useResourceList, useResourceMutations, type Doc } from "./use-resource";
import { useSession } from "./use-session";

/** A populated reference → its _id; anything else → its string form. */
const refId = (raw: unknown) =>
  raw && typeof raw === "object" && "_id" in (raw as object) ? String((raw as Doc)._id) : raw == null ? "" : String(raw);

/** Default record → form values: strings as-is, populated references → their _id, arrays → ids. */
export function defaultFormValues<T extends Doc>(config: Pick<ResourceConfig<T>, "fields" | "toFormValues">, record: T | null): FormValues {
  if (config.toFormValues && record) return config.toFormValues(record);
  return Object.fromEntries(
    config.fields.map((field): [string, FormValue] => {
      const raw = record?.[field.name];
      if (arrayKinds.has(field.kind)) return [field.name, Array.isArray(raw) ? raw.map(refId) : []];
      return [field.name, refId(raw)];
    })
  );
}

/**
 * Generic CRUD screen (blueprint §9.3 "shared patterns"): list with S.No, search,
 * sort and pages; an "Add …" button and per-row edit/delete; one modal form for
 * create and edit. Every screen is a ResourceConfig.
 */
export function ResourcePage<T extends Doc>({ config }: { config: ResourceConfig<T> }) {
  const session = useSession();
  const listEndpoint =
    typeof config.listEndpoint === "function" ? config.listEndpoint(session) : (config.listEndpoint ?? config.endpoint);
  const { data = [], isLoading } = useResourceList<T>(listEndpoint);
  const rows = config.selectRows ? config.selectRows(data, session) : data;
  const can = { create: true, update: true, delete: true, ...config.can?.(session) };
  const { create, update, remove } = useResourceMutations(config.endpoint, listEndpoint);
  // `editing` is reset on every Add, so Add after Edit always creates (ledger #37)
  const [modal, setModal] = useState<{ open: boolean; record: T | null }>({ open: false, record: null });
  const confirm = config.deleteConfirm ?? legacyDeleteConfirm;

  const close = () => setModal((state) => ({ ...state, open: false }));

  const submit = async (values: FormValues) => {
    const record = modal.record;
    const body = config.toPayload ? await config.toPayload(values, record, session) : { ...values };
    if (record) await update.mutateAsync({ ...body, _id: record._id });
    else await create.mutateAsync(body);
    close();
  };

  return (
    <Page
      title={config.title}
      description={config.description}
      actions={
        <>
          {config.headerActions?.(session)}
          {can.create && (
            <Button variant="primary" onClick={() => setModal({ open: true, record: null })}>
              <Plus size={15} />
              {config.addLabel}
            </Button>
          )}
        </>
      }
    >
      {config.above?.(rows, session)}
      <DataTable
        rows={rows}
        columns={config.columns}
        rowKey={(row) => row._id}
        isLoading={isLoading}
        searchPlaceholder={config.searchPlaceholder}
        emptyText={typeof config.emptyText === "string" ? config.emptyText : undefined}
        actions={(row) => (
          <>
            {config.rowActions?.(row, session)}
            {can.update && (
              <Button size="icon-sm" aria-label="Edit" title="Edit" onClick={() => setModal({ open: true, record: row })}>
                <Pencil size={14} />
              </Button>
            )}
            {can.delete && (
            <Confirm
              title={confirm.title}
              okText={confirm.okText}
              cancelText={confirm.cancelText}
              onConfirm={() => remove.mutateAsync(row._id)}
            >
              <Button size="icon-sm" variant="danger" aria-label="Delete" title="Delete">
                <Trash2 size={14} />
              </Button>
            </Confirm>
            )}
          </>
        )}
      />

      <Dialog
        open={modal.open}
        onOpenChange={(open) => (open ? null : close())}
        title={modal.record ? config.modalTitle.update : config.modalTitle.create}
        size={config.modalSize}
      >
        {modal.open && (
          <ResourceForm
            // remount per record so the form never keeps the previous values
            key={modal.record?._id ?? "new"}
            fields={config.fields}
            initialValues={defaultFormValues(config, modal.record)}
            submitting={create.isPending || update.isPending}
            onSubmit={submit}
            onCancel={close}
          />
        )}
      </Dialog>
    </Page>
  );
}
