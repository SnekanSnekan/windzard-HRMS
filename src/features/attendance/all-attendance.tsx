"use client";

import { useMemo, useState } from "react";
import { parseAsString, useQueryStates } from "nuqs";
import { Pencil, Trash2 } from "lucide-react";

import { Button } from "@/ui/button";
import { Confirm } from "@/ui/confirm";
import { DataTable } from "@/ui/data-table";
import { FieldShell, Select, TextInput } from "@/ui/form-controls";
import { legacyDeleteConfirm } from "@/features/resources/types";
import { useResourceList } from "@/features/resources/use-resource";
import { AttendanceForm } from "./attendance-form";
import { allAttendanceColumns } from "./columns";
import { formatMonthYear } from "./format";
import type { Attendance, AttendanceUser } from "./types";
import { attendanceEndpoints, useAttendanceDelete, useAttendanceList } from "./use-attendance";

/**
 * Status header filter of the legacy table: the values differ in case, as today.
 * The first entry stands in for the antd filter dropdown's own "Reset" link.
 */
const statusChoices = [
  { value: "", label: "Reset" },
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
        // Default order: Date descending
        .toSorted((a, b) => String(b.date ?? "").localeCompare(String(a.date ?? "")))
    );
  }, [data, filters]);

  const monthOptions = unique(data.map((row) => (row.date ? formatMonthYear(row.date) : undefined)));
  const emailOptions = unique(users.map((user) => user.email));
  const codeOptions = unique(users.map((user) => user.userCode));

  const set = (key: keyof typeof filters) => (value: string) => void setFilters({ [key]: value || null });

  // Reset clears Month, Email and User Code; the Status filter stays, as today
  const reset = () => void setFilters({ month: null, email: null, code: null });

  return (
    <>
      <div className="grid grid-cols-1 gap-3 rounded-2xl bg-canvas p-3 ring-1 ring-line sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
        <FieldShell id="filter-month" label="Search by Month: ">
          <TextInput id="filter-month" kind="text" list="filter-month-options" value={filters.month} onValueChange={set("month")} placeholder="Ente your Month here" />
        </FieldShell>
        <FieldShell id="filter-email" label="Search by Email: ">
          <TextInput id="filter-email" kind="text" list="filter-email-options" value={filters.email} onValueChange={set("email")} placeholder="Enter email to filter" />
        </FieldShell>
        <FieldShell id="filter-code" label="Search by User Code: ">
          <TextInput id="filter-code" kind="text" list="filter-code-options" value={filters.code} onValueChange={set("code")} placeholder="Enter your User Code here" />
        </FieldShell>
        <FieldShell id="filter-status" label="Status">
          <Select id="filter-status" value={filters.status} onValueChange={set("status")} options={statusChoices} placeholder="Status" />
        </FieldShell>
        <Button onClick={reset}>Reset</Button>

        <datalist id="filter-month-options">
          {monthOptions.map((value) => (
            <option key={value} value={value} />
          ))}
        </datalist>
        <datalist id="filter-email-options">
          {emailOptions.map((value) => (
            <option key={value} value={value} />
          ))}
        </datalist>
        <datalist id="filter-code-options">
          {codeOptions.map((value) => (
            <option key={value} value={value} />
          ))}
        </datalist>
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
