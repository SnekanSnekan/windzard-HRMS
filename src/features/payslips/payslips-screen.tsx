
"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { parseAsString, useQueryStates } from "nuqs";
import { ExternalLink, Pencil, Plus, Trash2 } from "lucide-react";

import { legacyDeleteConfirm } from "@/features/resources/types";
import {
  useResourceList,
  useServerList,
  useResourceMutations,
} from "@/features/resources/use-resource";
import { SearchableSelect } from "@/components/filters/searchable-select";
import { DatePicker } from "@/ui/date-picker";
import { FilterDrawer } from "@/ui/filter-drawer";
import { FieldShell } from "@/ui/form-controls";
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

  // the filter drawer's values live in the URL, like the table's own q / sort / page
  const [filters, setFilters] = useQueryStates({
    employee: parseAsString.withDefault(""),
    from: parseAsString.withDefault(""),
    to: parseAsString.withDefault(""),
  });
  const setFilter = (key: keyof typeof filters, value: string) => void setFilters({ [key]: value || null });
  const resetFilters = () => void setFilters({ employee: null, from: null, to: null });
  const active = Object.values(filters).filter(Boolean).length;

  // Employee is only for someone who sees everyone's payslips
  const { data: users = [] } = useResourceList("/api/users/allusers", allRows);
  const employeeOptions = useMemo(
    () =>
      users.map((user) => {
        const name = `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim();
        return { value: String(user._id), label: name ? `${name} (${user.email ?? ""})` : String(user.email ?? "") };
      }),
    [users]
  );

  const { rows, total, isLoading } = useServerList<Payslip>(ENDPOINT, true, filters);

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
        // Filters sits on the search row, right of the search box
        toolbar={
        <FilterDrawer active={active} onReset={resetFilters}>
          {allRows && (
            <FieldShell id="filter-employee" label="Employee" className="sm:col-span-2">
              <SearchableSelect
                id="filter-employee"
                options={employeeOptions}
                value={filters.employee}
                onValueChange={(value) => setFilter("employee", value)}
                placeholder="All Employees"
                searchPlaceholder="Search employee..."
                clearable
              />
            </FieldShell>
          )}
          <FieldShell id="filter-from" label="Period From">
            <DatePicker
              id="filter-from"
              kind="month"
              value={filters.from}
              max={filters.to || undefined}
              onValueChange={(value) => setFilter("from", value)}
              placeholder="Select month"
            />
          </FieldShell>
          <FieldShell id="filter-to" label="Period To">
            <DatePicker
              id="filter-to"
              kind="month"
              value={filters.to}
              min={filters.from || undefined}
              onValueChange={(value) => setFilter("to", value)}
              placeholder="Select month"
            />
          </FieldShell>
        </FilterDrawer>
        }
        rows={rows}
        columns={columns}
        rowKey={(row) => row._id}
        isLoading={isLoading}
        server={{ total }}
        alwaysPaginate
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
