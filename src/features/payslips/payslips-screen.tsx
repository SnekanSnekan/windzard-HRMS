
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, Pencil, Plus, Trash2 } from "lucide-react";

import { legacyDeleteConfirm } from "@/features/resources/types";
import {
  useServerList,
  useResourceMutations,
} from "@/features/resources/use-resource";
import { formatMonth } from "@/lib/dates";
import { Button } from "@/ui/button";
import { Confirm } from "@/ui/confirm";
import { DataTable, type TableColumn } from "@/ui/data-table";
import { Page } from "@/ui/page";
import { useCan } from "@/features/rbac/use-permissions";
import { PayslipViewDialog } from "./payslip-view-dialog";
import type { Payslip } from "./types";

const ENDPOINT = "/api/payslips";

const amount = (value: Payslip["totalEarnings"]) =>
  value == null ? "" : String(value);

const columns: TableColumn<Payslip>[] = [
  {
    id: "firstName",
    header: " Name",
    value: (row) => row.user?.firstName,
    sortable: true,
  },
  {
    id: "email",
    header: "Email",
    value: (row) => row.user?.email,
    sortable: true,
  },
  {
    id: "mobileNumber",
    header: "Mobile",
    value: (row) => row.user?.mobileNumber,
  },
  {
    id: "totalEarnings",
    header: "Total Earnings",
    value: (row) => amount(row.totalEarnings),
  },
  {
    id: "totalDeductions",
    header: " Total Deductions",
    value: (row) => amount(row.totalDeductions),
  },
  {
    id: "netEarnings",
    header: " Net Earnings",
    value: (row) => amount(row.netEarnings),
  },
  {
    id: "payslipDateAndTime",
    header: "Payslip Period",
    value: (row) => formatMonth(row.payslipDateAndTime),
  },
];

/**
 * /payslips: PY-PSL:view lists every payslip; SS-PSL:view only the caller's
 * own (the API scopes the rows). Add / Edit / Delete follow PY-PSL.
 */
export function PayslipsScreen() {
  const router = useRouter();
  const allRows = useCan("PY-PSL", "view");
  const canCreate = useCan("PY-PSL", "create");
  const canEdit = useCan("PY-PSL", "edit");
  const canDelete = useCan("PY-PSL", "delete");

  const { rows, total, isLoading } = useServerList<Payslip>(ENDPOINT);

  const { remove } = useResourceMutations(ENDPOINT);

  const [view, setView] = useState<{
    open: boolean;
    record: Payslip | null;
  }>({
    open: false,
    record: null,
  });

  return (
    <Page
      title={allRows ? "All payslips" : "My payslips"}
      description="Payslips"
      actions={
        canCreate && (
        <Button
          variant="primary"
          onClick={() => router.push("/payslips/new")}
        >
          <Plus size={15} />
          Add Payslip
        </Button>
        )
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
            {canEdit && (
            <Button
              size="icon-sm"
              aria-label="Edit"
              title="Edit"
              onClick={() =>
                router.push(
                  `/payslips/${encodeURIComponent(row._id)}/edit`
                )
              }
            >
              <Pencil size={14} />
            </Button>
            )}

            <Button
              size="icon-sm"
              aria-label="View"
              title="View"
              onClick={() =>
                setView({
                  open: true,
                  record: row,
                })
              }
            >
              <ExternalLink size={14} />
            </Button>

            {canDelete && (
            <Confirm
              title={legacyDeleteConfirm.title}
              okText={legacyDeleteConfirm.okText}
              cancelText={legacyDeleteConfirm.cancelText}
              onConfirm={() => remove.mutateAsync(row._id)}
            >
              <Button
                size="icon-sm"
                variant="danger"
                aria-label="Delete"
                title="Delete"
              >
                <Trash2 size={14} />
              </Button>
            </Confirm>
            )}
          </>
        )}
      />

      <PayslipViewDialog
        open={view.open}
        onOpenChange={(open) =>
          setView((state) => ({
            ...state,
            open,
          }))
        }
        employee={view.record?.user}
        payslip={view.record}
      />
    </Page>
  );
}
