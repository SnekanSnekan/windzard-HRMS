"use client";

import { useState } from "react";
import { ExternalLink, Pencil, Plus, Trash2 } from "lucide-react";

import { legacyDeleteConfirm } from "@/features/resources/types";
import { useResourceList, useResourceMutations } from "@/features/resources/use-resource";
import { formatMonth } from "@/lib/dates";
import { Button } from "@/ui/button";
import { Confirm } from "@/ui/confirm";
import { DataTable, type TableColumn } from "@/ui/data-table";
import { Dialog } from "@/ui/dialog";
import { Page } from "@/ui/page";
import { PayslipForm } from "./payslip-form";
import { PayslipViewDialog } from "./payslip-view-dialog";
import type { Payslip } from "./types";

const ENDPOINT = "/api/payslips";

const amount = (value: Payslip["totalEarnings"]) => (value == null ? "" : String(value));

/** Columns verbatim from payslips/page.js (leading spaces kept); amounts print raw. */
const columns: TableColumn<Payslip>[] = [
  { id: "firstName", header: " Name", value: (row) => row.user?.firstName, sortable: true },
  { id: "email", header: "Email", value: (row) => row.user?.email, sortable: true },
  { id: "mobileNumber", header: "Mobile", value: (row) => row.user?.mobileNumber },
  { id: "totalEarnings", header: "Total Earnings", value: (row) => amount(row.totalEarnings) },
  { id: "totalDeductions", header: " Total Deductions", value: (row) => amount(row.totalDeductions) },
  { id: "netEarnings", header: " Net Earnings", value: (row) => amount(row.netEarnings) },
  {
    id: "payslipDateAndTime",
    header: "Payslip Period",
    value: (row) => formatMonth(row.payslipDateAndTime),
  },
];

/**
 * /payslips (admin menu "All payslips"): list, create/update with the salary
 * calculation, view/print/download the payslip, delete.
 */
export function PayslipsScreen() {
  const { data = [], isLoading } = useResourceList<Payslip>(ENDPOINT);
  const { create, update, remove } = useResourceMutations(ENDPOINT);
  // reset on every Add, so Add after Edit always creates (ledger #37)
  const [form, setForm] = useState<{ open: boolean; record: Payslip | null }>({ open: false, record: null });
  const [view, setView] = useState<{ open: boolean; record: Payslip | null }>({ open: false, record: null });

  const closeForm = () => setForm((state) => ({ ...state, open: false }));

  const submit = async (body: Record<string, unknown>) => {
    if (form.record) await update.mutateAsync(body);
    else await create.mutateAsync(body);
    closeForm();
  };

  return (
    <Page
      title="All payslips"
      description="Payslips"
      actions={
        <Button variant="primary" onClick={() => setForm({ open: true, record: null })}>
          <Plus size={15} />
          Add Payslip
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
            <Button size="icon-sm" aria-label="Edit" title="Edit" onClick={() => setForm({ open: true, record: row })}>
              <Pencil size={14} />
            </Button>
            <Button size="icon-sm" aria-label="View" title="View" onClick={() => setView({ open: true, record: row })}>
              <ExternalLink size={14} />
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
        open={form.open}
        onOpenChange={(open) => (open ? null : closeForm())}
        title={form.record ? "Update Payslip" : "Create Payslip"}
        size="xl"
      >
        {form.open && (
          <PayslipForm
            // remount per record so the form never keeps the previous values
            key={form.record?._id ?? "new"}
            record={form.record}
            submitting={create.isPending || update.isPending}
            onSubmit={submit}
            onCancel={closeForm}
          />
        )}
      </Dialog>

      <PayslipViewDialog
        open={view.open}
        onOpenChange={(open) => setView((state) => ({ ...state, open }))}
        employee={view.record?.user}
        payslip={view.record}
      />
    </Page>
  );
}
