"use client";

import { useMemo, useState } from "react";
import { parseAsInteger, parseAsString, useQueryStates } from "nuqs";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FilterX, Pencil, Plus, Trash2 } from "lucide-react";

import { http } from "@/lib/http";
import { notify } from "@/lib/toast";
import { toDateInput } from "@/lib/dates";
import { legacyDeleteConfirm } from "@/features/resources/types";
import { fetchAllPages, resourceKey, useResourceList, useResourcePage } from "@/features/resources/use-resource";
import { datedFilename } from "@/lib/csv";
import { DEFAULT_PAGE_SIZE } from "@/components/table/page-sizes";
import { SearchableSelect } from "@/components/filters/searchable-select";
import { Button } from "@/ui/button";
import { Confirm } from "@/ui/confirm";
import { DataTable, type TableColumn } from "@/ui/data-table";
import { Dialog } from "@/ui/dialog";
import { Page } from "@/ui/page";
import { FilterDrawer } from "@/ui/filter-drawer";
import { FieldShell } from "@/ui/form-controls";
import { DateRangePicker } from "@/ui/date-picker";
import { jobTypeChoices, shiftChoices, workingForChoices } from "./fields";
import { isDemoActive } from "@/lib/demo";
import { rbacApi, rbacKeys } from "@/features/rbac/api";
import { RoleChips } from "@/features/rbac/user-access-panel";
import { useCan } from "@/features/rbac/use-permissions";
import { UserForm } from "./user-form";
import { useUserRecordAccess } from "./user-access";
import type { UserDoc } from "./user-model";
import { useRouter } from "next/navigation";
const LIST = "/api/users/allusers";
/** Legacy forms posted to the relative "api/users/register" (ledger #52: now absolute) */
const REGISTER = "/api/users/register";

const refName = (value: UserDoc["department"]) => (value && typeof value === "object" ? value.name : undefined);

/** Legacy page's local getDateFormat: YYYY-MM-DD in the browser's time zone; missing → "-" */
const joinedDate = (value?: string) => toDateInput(value) || "-";

const columns: TableColumn<UserDoc>[] = [
  { id: "userCode", header: "User Code", value: (row) => row.userCode, sortable: true },
  { id: "user", header: "User", value: (row) => [row.firstName, row.lastName].filter(Boolean).join(" "), sortable: true },
  { id: "mobileNumber", header: "Phone", value: (row) => row.mobileNumber },
  { id: "email", header: "Email", value: (row) => row.email || "-" },
  { id: "department", header: "Department", value: (row) => refName(row.department) || "-" },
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

const statusOptions = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
];

/**
 * /allusers (blueprint §9.3 module 5): users list with Add / Edit / Delete and
 * the one user form (ledger #49). Writes go to /api/users/register (POST create,
 * PUT update) and DELETE /api/users/:id, as in the legacy screen.
 */
export function UsersPage() {
  const rights = useUserRecordAccess();
  if (rights.isLoading || !rights.view) return null;
  return <UsersList rights={rights} />;
}

/** Role ids on a list row, when the API includes them. */
const rowRoleIds = (row: UserDoc): string[] | null => {
  const ids = (row as UserDoc & { roleIds?: unknown }).roleIds;
  return Array.isArray(ids) ? ids.map(String) : null;
};

/** The filters in the Users page's drawer; each is a query parameter of /api/users/allusers. */
const DRAWER_KEYS = ["dept", "status", "designation", "location", "role", "jobType", "shift", "workingFor", "joinedFrom", "joinedTo"] as const;

function UsersList({ rights }: { rights: ReturnType<typeof useUserRecordAccess> }) {
  const queryClient = useQueryClient();
  const { data: departments = [] } = useResourceList("/api/departments");
  const { data: designations = [] } = useResourceList("/api/designations");
  const { data: cities = [] } = useResourceList("/api/cities");
  /*
   * Every one of these is sent to the API; the table owns q / sort / page / size
   * and this page owns dept / status, but they all live in the same URL (nuqs),
   * so a filtered view can be shared and survives a reload.
   */
  const [filters, setFilters] = useQueryStates({
    dept: parseAsString.withDefault(""),
    status: parseAsString.withDefault(""),
    designation: parseAsString.withDefault(""),
    location: parseAsString.withDefault(""),
    role: parseAsString.withDefault(""),
    jobType: parseAsString.withDefault(""),
    shift: parseAsString.withDefault(""),
    workingFor: parseAsString.withDefault(""),
    joinedFrom: parseAsString.withDefault(""),
    joinedTo: parseAsString.withDefault(""),
    q: parseAsString.withDefault(""),
    sort: parseAsString.withDefault(""),
    page: parseAsInteger.withDefault(1),
    size: parseAsInteger.withDefault(DEFAULT_PAGE_SIZE),
  });

  const endpoint = useMemo(() => {
    const params = new URLSearchParams({ page: String(filters.page), limit: String(filters.size) });
    if (filters.q) params.set("q", filters.q);
    for (const key of DRAWER_KEYS) if (filters[key]) params.set(key, filters[key]);
    if (filters.sort) params.set("sort", filters.sort);
    return `${LIST}?${params}`;
  }, [filters]);

  const { data: page, isLoading, isFetching } = useResourcePage<UserDoc>(endpoint);
  const rows = page?.rows ?? [];
  const total = page?.total ?? 0;

  /*
   * Role chips, when cheap: only if the list rows already carry `roleIds` and
   * the caller may read the roles list (one request, cached with the RBAC
   * screens). Otherwise no column at all rather than a column of blanks.
   */
  const canSeeRoles = useCan("AD-ROL", "view");
  const demo = isDemoActive();
  const rolesQuery = useQuery({ queryKey: rbacKeys.roles(), queryFn: rbacApi.roles, enabled: canSeeRoles && !demo, retry: false });
  const tableColumns = useMemo(() => {
    const roles = rolesQuery.data;
    if (!roles || !rows.some((row) => rowRoleIds(row))) return columns;
    const byId = new Map(roles.map((role) => [role._id, role]));
    const held = (row: UserDoc) => (rowRoleIds(row) ?? []).map((id) => byId.get(id)).filter((role) => role !== undefined);
    const roleColumn: TableColumn<UserDoc> = {
      id: "roles",
      header: "Roles",
      value: (row) => held(row).map((role) => role.name).join(", ") || "-",
      cell: (row) => <RoleChips roles={held(row)} />,
    };
    const at = columns.findIndex((column) => column.id === "department") + 1;
    return [...columns.slice(0, at), roleColumn, ...columns.slice(at)];
  }, [rolesQuery.data, rows]);

  const departmentOptions = useMemo(
    () => departments.map((doc) => ({ value: String(doc._id), label: String(doc.name ?? doc._id) })),
    [departments]
  );
  const toOptions = (docs: { _id: unknown; name?: unknown }[]) =>
    docs.map((doc) => ({ value: String(doc._id), label: String(doc.name ?? doc._id) }));
  const designationOptions = useMemo(() => toOptions(designations), [designations]);
  const locationOptions = useMemo(() => toOptions(cities), [cities]);
  const roleOptions = useMemo(() => (rolesQuery.data ?? []).map((role) => ({ value: role._id, label: role.name })), [rolesQuery.data]);
  const trimmed = (choices: { value: string; label: string }[]) => choices.map((choice) => ({ ...choice, label: choice.label.trim() }));

  // one count per filter; the joined-date range counts once
  const activeFilters =
    (["dept", "status", "designation", "location", "role", "jobType", "shift", "workingFor"] as const).filter((key) => filters[key]).length +
    (filters.joinedFrom || filters.joinedTo ? 1 : 0);
  const hasFilters = activeFilters > 0 || Boolean(filters.q);
  const router = useRouter();

  const setFilter = (key: (typeof DRAWER_KEYS)[number]) => (value: string) => void setFilters({ [key]: value || null, page: null });
  const resetDrawer = () => void setFilters({ ...Object.fromEntries(DRAWER_KEYS.map((key) => [key, null])), page: null });
  const clearFilters = () => void setFilters({ q: null, ...Object.fromEntries(DRAWER_KEYS.map((key) => [key, null])), page: null });

  /** One searchable dropdown in the drawer. */
  const select = (key: (typeof DRAWER_KEYS)[number], label: string, options: { value: string; label: string }[], all: string) => (
    <FieldShell id={`users-filter-${key}`} label={label}>
      <SearchableSelect
        id={`users-filter-${key}`}
        options={options}
        value={filters[key]}
        onValueChange={setFilter(key)}
        allLabel={all}
        placeholder={all}
        searchPlaceholder={`Search ${label.toLowerCase()}`}
        emptyText="Nothing found"
      />
    </FieldShell>
  );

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
        rights.create && (
          <Button variant="primary" onClick={() => router.push("/allusers/new")}>
            <Plus size={15} />
            Add User
          </Button>
        )
      }
    >
      <p className="text-xs text-muted" aria-live="polite">
        {isLoading ? "Loading…" : `${total} user${total === 1 ? "" : "s"}${hasFilters ? " match your filters" : ""}`}
      </p>
      <DataTable
        rows={rows}
        columns={tableColumns}
        /*
         * Export as CSV: every user the current search and filters match (all
         * pages, not just this one), in the table's own columns. Needs
         * HR-EMP:export; without it the button is not shown.
         */
        exportCsv={{
          filename: datedFilename("users"),
          module: "HR-EMP",
          fetchAll: () => fetchAllPages<UserDoc>(endpoint),
        }}
        rowKey={(row) => row._id}
        isLoading={isLoading}
        server={{ total }}
        /* the row opens the employee's record, read only; the Edit icon still
           goes straight to the form (clicks on it, and on Delete, do not also
           open the row) */
        onRowClick={(row) => router.push(`/allusers/${row._id}`)}
        toolbar={
          /* the Filters button sits right of the search box; every filter is in its drawer */
          <FilterDrawer active={activeFilters} onReset={resetDrawer}>
            {select("dept", "Department", departmentOptions, "All departments")}
            {select("designation", "Designation", designationOptions, "All designations")}
            {select("status", "Status", statusOptions, "All statuses")}
            {roleOptions.length > 0 && select("role", "Role", roleOptions, "All roles")}
            {select("location", "Work Location", locationOptions, "All locations")}
            {select("jobType", "Job Type", trimmed(jobTypeChoices), "All job types")}
            {select("shift", "Working Shift", trimmed(shiftChoices), "All shifts")}
            {select("workingFor", "Working For", trimmed(workingForChoices), "All companies")}
            <FieldShell id="users-filter-joined" label="Joined Date" className="sm:col-span-2">
              <DateRangePicker
                id="users-filter-joined"
                from={filters.joinedFrom}
                to={filters.joinedTo}
                onChange={(from, to) => void setFilters({ joinedFrom: from || null, joinedTo: to || null, page: null })}
                placeholder="Any date"
              />
            </FieldShell>
          </FilterDrawer>
        }
        emptyState={
          hasFilters ? (
            <div className="flex flex-col items-center gap-3">
              <p className="font-medium text-ink-2">No users match your filters</p>
              <Button onClick={clearFilters}>
                <FilterX size={14} />
                Clear Filters
              </Button>
            </div>
          ) : undefined
        }
        actions={
          rights.edit || rights.remove
            ? (row) => (
          <>
            {rights.edit && (
            <Button size="icon-sm" aria-label="Edit" title="Edit" onClick={() => router.push(`/allusers/${row._id}/edit`)}>
              <Pencil size={14} />
            </Button>
            )}
            {rights.remove && (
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
        )
            : undefined
        }
      />

      <Dialog
        open={modal.open}
        onOpenChange={(open) => (open ? null : close())}
        title={modal.record ? "Update User" : "Add User"}
        size="xl"
      >
        {modal.open && <UserForm key={modal.record?._id ?? "new"} record={modal.record} onSubmit={submit} onCancel={close} submitting={save.isPending} />}
      </Dialog>
    </Page>
  );
}
