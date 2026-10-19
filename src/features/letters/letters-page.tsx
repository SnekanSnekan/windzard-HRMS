"use client";

import { useState, type ReactNode } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";

import { legacyDeleteConfirm } from "@/features/resources/types";
import { useResourceMutations, useServerList, type Doc } from "@/features/resources/use-resource";
import { Button } from "@/ui/button";
import { Confirm } from "@/ui/confirm";
import { DataTable, type TableColumn } from "@/ui/data-table";
import { Dialog } from "@/ui/dialog";
import { Page } from "@/ui/page";

export type LetterFormProps<T> = {
  record: T | null;
  submitting: boolean;
  onSubmit: (body: Record<string, unknown>) => Promise<unknown>;
  onCancel: () => void;
};

type LettersPageProps<T extends Doc> = {
  endpoint: string;
  title: string;
  modalTitle: { create: string; update: string };
  columns: TableColumn<T>[];
  Form: (props: LetterFormProps<T>) => ReactNode;
  /** row button(s) that open the letter, rendered before Edit / Delete */
  viewAction: (row: T, open: (row: T) => void) => ReactNode;
  /** the letter viewer for the opened row */
  viewer: (row: T | null, open: boolean, onOpenChange: (open: boolean) => void) => ReactNode;
};

/**
 * List + Add/Edit modal + letter viewer, the shape both letter pages share
 * (ResourcePage cannot host the custom letter forms or the view button).
 */
export function LettersPage<T extends Doc>({ endpoint, title, modalTitle, columns, Form, viewAction, viewer }: LettersPageProps<T>) {
  const { rows, total, isLoading } = useServerList<T>(endpoint);
  const { create, update, remove } = useResourceMutations(endpoint);
  // reset on every Add, so Add after Edit always creates (ledger #37)
  const [modal, setModal] = useState<{ open: boolean; record: T | null }>({ open: false, record: null });
  const [view, setView] = useState<{ open: boolean; record: T | null }>({ open: false, record: null });

  const close = () => setModal((state) => ({ ...state, open: false }));

  const submit = async (body: Record<string, unknown>) => {
    if (modal.record) await update.mutateAsync({ ...body, _id: modal.record._id });
    else await create.mutateAsync(body);
    close();
  };

  return (
    <Page
      title={title}
      actions={
        <Button variant="primary" onClick={() => setModal({ open: true, record: null })}>
          <Plus size={15} />
          Add Record
        </Button>
      }
    >
      <DataTable
        rows={rows}
        columns={columns}
        rowKey={(row) => row._id}
        isLoading={isLoading}
        server={{ total }}
        actions={(row) => (
          <>
            <Button size="icon-sm" aria-label="Edit" title="Edit" onClick={() => setModal({ open: true, record: row })}>
              <Pencil size={14} />
            </Button>
            {viewAction(row, (record) => setView({ open: true, record }))}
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
        title={modal.record ? modalTitle.update : modalTitle.create}
        size="xl"
      >
        {modal.open && (
          <Form
            // remount per record so the form never keeps the previous values
            key={modal.record?._id ?? "new"}
            record={modal.record}
            submitting={create.isPending || update.isPending}
            onSubmit={submit}
            onCancel={close}
          />
        )}
      </Dialog>

      {viewer(view.record, view.open, (open) => setView((state) => ({ ...state, open })))}
    </Page>
  );
}
