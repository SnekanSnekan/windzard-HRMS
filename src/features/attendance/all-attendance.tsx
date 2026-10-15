"use client";

import { useMemo, useState } from "react";
import { parseAsString, useQueryStates } from "nuqs";
import { Pencil, Trash2 } from "lucide-react";

import { Button } from "@/ui/button";
import { Confirm } from "@/ui/confirm";
import { DataTable } from "@/ui/data-table";
import { SearchableSelect } from "@/components/filters/searchable-select";
import { FieldShell } from "@/ui/form-controls";
import { legacyDeleteConfirm } from "@/features/resources/types";
import { useResourceList } from "@/features/resources/use-resource";
import { AttendanceForm } from "./attendance-form";
import { allAttendanceColumns } from "./columns";
import { DateRangeFilterControls, useDateRangeFilter } from "./date-range-filter";
import { formatMonthYear } from "./format";
import type { Attendance, AttendanceUser } from "./types";
import { attendanceEndpoints, useAttendanceDelete, useAttendanceList } from "./use-attendance";

/**
 * Status header filter of the legacy table: the values differ in case, as today.
 * The pinned "Reset" (all) entry stands in for the antd filter dropdown's own "Reset" link.
 */
const statusChoices = [
  { value: "Present", label: "Present" },
  { value: "absent", label: "Absent" },
];

const unique = (values: (string | undefined)[]) => [...new Set(values.filter((value): value is string => Boolean(value)))];

/**
 * attendance/page.js: every attendance record with the Month / Email / User Code
 * search boxes (now native suggestion lists), the Status filter, Reset, and
 * edit / delete per row. Filters live in the URL.
 */
export function AllAttendance() {
  const { data = [], isLoading } = useAttendanceList(attendanceEndpoints.all);
  // GET /api/users feeds the email and user-code suggestions, as on the legacy page
  const { data: users = [] } = useResourceList<AttendanceUser & { _id: string }>("/api/users");
  const dateFilter = useDateRangeFilter();
  const remove = useAttendanceDelete();
  const [editing, setEditing] = useState<{ open: boolean; record: Attendance | null }>({ open: false, record: null });

  const [filters, setFilters] = useQueryStates({
    month: parseAsString.withDefault(""),
    email: parseAsString.withDefault(""),
    code: parseAsString.withDefault(""),
    status: parseAsString.withDefault(""),
  });

  const rows = useMemo(() => {
    const month = filters.month.toLowerCase();
    return (
      data
        // Rows whose user no longer exists (populate → null) were never listed
        .filter((row) => row.user)
        .filter(
          (row) =>
            !month ||
            String(row.date).toLowerCase().includes(month) ||
            formatMonthYear(row.date).toLowerCase().includes(month)
        )
        // Email, user code and status keep the legacy case-sensitive "starts with" match
        .filter((row) => !filters.email || (row.user?.email ?? "").startsWith(filters.email))
        .filter((row) => !filters.code || (row.user?.userCode ?? "").startsWith(filters.code))
        .filter((row) => !filters.status || (row.status ?? "").startsWith(filters.status))
        .filter((row) => dateFilter.matches(row.date))
        // Default order: Date descending
        .toSorted((a, b) => String(b.date ?? "").localeCompare(String(a.date ?? "")))
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, filters, dateFilter.range, dateFilter.from, dateFilter.to]);

  const asOptions = (values: string[]) => values.map((value) => ({ value, label: value }));
  const monthOptions = asOptions(unique(data.map((row) => (row.date ? formatMonthYear(row.date) : undefined))));
  const emailOptions = asOptions(unique(users.map((user) => user.email)));
  const codeOptions = asOptions(unique(users.map((user) => user.userCode)));

  const set = (key: keyof typeof filters) => (value: string) => void setFilters({ [key]: value || null });

  // Reset clears Month, Email and User Code; the Status filter stays, as today
  const reset = () => void setFilters({ month: null, email: null, code: null });

  return (
    <>
      <div className="grid grid-cols-1 gap-3 rounded-2xl bg-canvas p-3 ring-1 ring-line sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
        <FieldShell id="filter-month" label="Search by Month: ">
          <SearchableSelect id="filter-month" options={monthOptions} value={filters.month} onValueChange={set("month")} placeholder="Ente your Month here" searchPlaceholder="Ente your Month here" allowCustomValue clearable />
        </FieldShell>
        <FieldShell id="filter-email" label="Search by Email: ">
          <SearchableSelect id="filter-email" options={emailOptions} value={filters.email} onValueChange={set("email")} placeholder="Enter email to filter" searchPlaceholder="Enter email to filter" allowCustomValue clearable />
        </FieldShell>
        <FieldShell id="filter-code" label="Search by User Code: ">
          <SearchableSelect id="filter-code" options={codeOptions} value={filters.code} onValueChange={set("code")} placeholder="Enter your User Code here" searchPlaceholder="Enter your User Code here" allowCustomValue clearable />
        </FieldShell>
        <FieldShell id="filter-status" label="Status">
          <SearchableSelect id="filter-status" options={statusChoices} value={filters.status} onValueChange={set("status")} placeholder="Status" searchPlaceholder="Search status" allLabel="ALL" />
        </FieldShell>
        <Button onClick={reset}>Reset</Button>
        <DateRangeFilterControls filter={dateFilter} className="sm:col-span-2 lg:col-span-5" />
      </div>

      <DataTable
        rows={rows}
        columns={allAttendanceColumns}
        rowKey={(row) => row._id}
        isLoading={isLoading}
        actions={(row) => (
          <>
            <Button size="icon-sm" aria-label="Edit" title="Edit" onClick={() => setEditing({ open: true, record: row })}>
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

      <AttendanceForm
        record={editing.record}
        open={editing.open}
        onClose={() => setEditing((state) => ({ ...state, open: false }))}
      />
    </>
  );
}
