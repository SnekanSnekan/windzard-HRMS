"use client";

import { useMemo, useState } from "react";
import { parseAsInteger, parseAsString, useQueryStates } from "nuqs";
import { Pencil, Trash2 } from "lucide-react";

import { datedFilename } from "@/lib/csv";
import { Button } from "@/ui/button";
import { Confirm } from "@/ui/confirm";
import { DataTable } from "@/ui/data-table";
import { SearchableSelect } from "@/components/filters/searchable-select";
import { FieldShell } from "@/ui/form-controls";
import { FilterDrawer } from "@/ui/filter-drawer";
import { useCan } from "@/features/rbac/use-permissions";
import { legacyDeleteConfirm } from "@/features/resources/types";
import { fetchAllPages, useResourceList, useResourcePage } from "@/features/resources/use-resource";
import { listSearchParams } from "@/features/resources/list-query";
import { DEFAULT_PAGE_SIZE } from "@/components/table/page-sizes";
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
  // a day left open is closed at the next Office In (closeStaleSessions in src/server/services/attendance.ts)
  { value: "Auto Closed", label: "Auto Closed" },
];

const unique = (values: (string | undefined)[]) => [...new Set(values.filter((value): value is string => Boolean(value)))];

/** The All Attendance filters, in the URL: shared by the list and its Filters drawer. */
function useAllAttendanceFilters() {
  return useQueryStates({
    month: parseAsString.withDefault(""),
    email: parseAsString.withDefault(""),
    code: parseAsString.withDefault(""),
    status: parseAsString.withDefault(""),
    // the table's own keys, so a filter change can send the list back to page 1
    page: parseAsInteger,
    q: parseAsString,
    sort: parseAsString,
    size: parseAsInteger,
  });
}

/**
 * The "Filters" button beside the Attendance title and its drawer: Month,
 * Email, User Code, Status and the date range. They apply as they change.
 */
function AllAttendanceFilters() {
  const { data: users = [] } = useResourceList<AttendanceUser & { _id: string }>("/api/users");
  const dateFilter = useDateRangeFilter();
  const [filters, setFilters] = useAllAttendanceFilters();

  const asOptions = (values: string[]) => values.map((value) => ({ value, label: value }));
  /*
   * The last two years of months. The legacy list was built from whatever rows
   * happened to be loaded, which no longer makes sense now that one page is
   * loaded at a time; the box still accepts free text either way.
   */
  const monthOptions = asOptions(
    Array.from({ length: 24 }, (_, index) => formatMonthYear(new Date(new Date().getFullYear(), new Date().getMonth() - index, 1).toISOString()))
  );
  const emailOptions = asOptions(unique(users.map((user) => user.email)));
  const codeOptions = asOptions(unique(users.map((user) => user.userCode)));

  // a filter change always goes back to page 1
  const set = (key: "month" | "email" | "code" | "status") => (value: string) =>
    void setFilters({ [key]: value || null, page: null });

  const active = [filters.month, filters.email, filters.code, filters.status].filter(Boolean).length + (dateFilter.active ? 1 : 0);
  const reset = () => {
    void setFilters({ month: null, email: null, code: null, status: null, page: null });
    dateFilter.clear();
  };

  return (
    <FilterDrawer active={active} onReset={reset}>
      <FieldShell id="filter-month" label="Search by Month: ">
        <SearchableSelect id="filter-month" options={monthOptions} value={filters.month} onValueChange={set("month")} placeholder="Ente your Month here" searchPlaceholder="Ente your Month here" allowCustomValue clearable />
      </FieldShell>
      <FieldShell id="filter-status" label="Status">
        <SearchableSelect id="filter-status" options={statusChoices} value={filters.status} onValueChange={set("status")} placeholder="Status" searchPlaceholder="Search status" allLabel="ALL" />
      </FieldShell>
      <FieldShell id="filter-email" label="Search by Email: ">
        <SearchableSelect id="filter-email" options={emailOptions} value={filters.email} onValueChange={set("email")} placeholder="Enter email to filter" searchPlaceholder="Enter email to filter" allowCustomValue clearable />
      </FieldShell>
      <FieldShell id="filter-code" label="Search by User Code: ">
        <SearchableSelect id="filter-code" options={codeOptions} value={filters.code} onValueChange={set("code")} placeholder="Enter your User Code here" searchPlaceholder="Enter your User Code here" allowCustomValue clearable />
      </FieldShell>
      <DateRangeFilterControls filter={dateFilter} className="sm:col-span-2" />
    </FilterDrawer>
  );
}

/**
 * attendance/page.js: every attendance record with the Month / Email / User Code
 * search boxes (now native suggestion lists), the Status filter, Reset, and
 * edit / delete per row. Filters live in the URL.
 */
export function AllAttendance() {
  const dateFilter = useDateRangeFilter();
  const remove = useAttendanceDelete();
  const canEdit = useCan("AT-ATT", "edit");
  const canDelete = useCan("AT-ATT", "delete");
  const [editing, setEditing] = useState<{ open: boolean; record: Attendance | null }>({ open: false, record: null });

  // the filters themselves are in the Filters drawer beside the title (AllAttendanceFilters)
  const [filters] = useAllAttendanceFilters();

  /*
   * Month / Email / User Code / Status and the date range are all applied by
   * the API, so this screen loads one page instead of every attendance record.
   */
  const endpoint = useMemo(() => {
    const params = listSearchParams({
      q: filters.q ?? "",
      sort: filters.sort ?? "",
      page: filters.page ?? 1,
      size: filters.size ?? DEFAULT_PAGE_SIZE,
    });
    for (const key of ["month", "email", "code", "status"] as const) {
      if (filters[key]) params.set(key, filters[key]);
    }
    if (dateFilter.bounds.from) params.set("from", dateFilter.bounds.from);
    if (dateFilter.bounds.to) params.set("to", dateFilter.bounds.to);
    return `${attendanceEndpoints.all}?${params}`;
  }, [filters, dateFilter.bounds.from, dateFilter.bounds.to]);

  const { data: page, isLoading } = useResourcePage<Attendance>(endpoint);
  const data = page?.rows ?? [];
  const total = page?.total ?? 0;

  // The API has already filtered and ordered; only rows whose user was deleted
  // (populate → null) are dropped, as the legacy screen did.
  const rows = useMemo(() => data.filter((row) => row.user), [data]);

  return (
    <>
      <DataTable
        rows={rows}
        columns={allAttendanceColumns}
        rowKey={(row) => row._id}
        isLoading={isLoading}
        server={{ total }}
        // the Filters button sits right of the search box
        toolbar={<AllAttendanceFilters />}
        /*
         * Server-paged, so the table only has the page on screen. `fetchAll`
         * re-walks the SAME endpoint, which already carries the month, email,
         * user-code, status and date-range filters — the file is the list
         * being looked at, in full, not everything in the database.
         */
        exportCsv={{
          filename: datedFilename("attendance"),
          module: "AT-ATT",
          fetchAll: async () => (await fetchAllPages<Attendance>(endpoint)).filter((row) => row.user),
        }}
        actions={(row) => (
          <>
            {canEdit && (
              <Button size="icon-sm" aria-label="Edit" title="Edit" onClick={() => setEditing({ open: true, record: row })}>
                <Pencil size={14} />
              </Button>
            )}
            {canDelete && (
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
            )}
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
