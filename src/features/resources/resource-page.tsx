"use client";

import { useState } from "react";
import {
  ChevronDown,
  Pencil,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";

import { DatePicker } from "@/ui/date-picker";
import { SearchableSelect } from "@/components/filters/searchable-select";
import { cn } from "@/lib/cn";
import { Button } from "@/ui/button";
import { Confirm } from "@/ui/confirm";
import { DataTable } from "@/ui/data-table";
import { Dialog } from "@/ui/dialog";
import { Page } from "@/ui/page";
import { ResourceForm } from "./resource-form";
import { arrayKinds } from "@/fields/kinds";
import { legacyDeleteConfirm, type FormValue, type FormValues, type ResourceConfig } from "./types";
import { useResourceList, useResourceMutations, useResourcePage, type Doc } from "./use-resource";
import { listSearchParams } from "./list-query";
import { DEFAULT_PAGE_SIZE } from "@/components/table/page-sizes";
import { parseAsInteger, parseAsString, useQueryStates } from "nuqs";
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
  const isSalesTasks = config.endpoint === "/api/sales-tasks";

const [filtersOpen, setFiltersOpen] = useState(false);

/*
 * The Sales Tasks filter panel lives in the URL (nuqs) rather than in React
 * state, so the API receives it, the view can be shared, and it survives a
 * reload. Changing a filter also goes back to page 1.
 */
const [salesFilters, setSalesQuery] = useQueryStates({
  from: parseAsString.withDefault(""),
  to: parseAsString.withDefault(""),
  client: parseAsString.withDefault(""),
  assignedTo: parseAsString.withDefault(""),
  status: parseAsString.withDefault(""),
  page: parseAsInteger,
});

const setSalesFilters = (
  next: Partial<typeof salesFilters> | ((current: typeof salesFilters) => typeof salesFilters)
) => {
  const value = typeof next === "function" ? next(salesFilters) : next;
  void setSalesQuery({
    ...Object.fromEntries(Object.entries(value).map(([key, item]) => [key, item || null])),
    page: null,
  });
};

const resetSalesFilters = () => void setSalesQuery({ from: null, to: null, client: null, assignedTo: null, status: null, page: null });
  const listEndpoint =
    typeof config.listEndpoint === "function" ? config.listEndpoint(session) : (config.listEndpoint ?? config.endpoint);

  /*
   * Server-driven screens (config.server) let the API do the search, sort and
   * paging. The DataTable writes those to the URL, so this reads the same nuqs
   * keys and turns them into query parameters; the table is then told the
   * filtered total so its pager is right.
   */
  /*
   * Configured dropdown filters (config.selectFilters) live in the URL like
   * every other list control, so the API receives them, the view can be
   * shared, and Back works. Keys are per resource, hence the built map.
   */
  const selectFilters = config.selectFilters ?? [];
  /*
   * `page` is in this map on purpose, not only the filter keys: nuqs ignores a
   * key its parser map does not know, so without it narrowing the list while
   * on page 4 would leave ?page=4 in the URL over a result that may now be one
   * page long — an empty table that looks like "no matches".
   */
  const [filterValues, setFilterValues] = useQueryStates(
    {
      ...Object.fromEntries(selectFilters.map((filter) => [filter.key, parseAsString.withDefault("")])),
      page: parseAsInteger,
    },
    { history: "replace" }
  );
  const setSelectFilter = (key: string, value: string) =>
    void setFilterValues({ [key]: value || null, page: null });
  /* the parser map is built at runtime, so the keys are not in its type */
  const filterValue = (key: string) => String((filterValues as Record<string, unknown>)[key] ?? "");

  const [tableState] = useQueryStates({
    q: parseAsString.withDefault(""),
    sort: parseAsString.withDefault(""),
    page: parseAsInteger.withDefault(1),
    size: parseAsInteger.withDefault(DEFAULT_PAGE_SIZE),
  });
  const serverParams = listSearchParams(tableState);
  if (isSalesTasks) {
    for (const key of ["from", "to", "client", "assignedTo", "status"] as const) {
      if (salesFilters[key]) serverParams.set(key, salesFilters[key]);
    }
  }
  for (const filter of selectFilters) {
    const value = filterValue(filter.key);
    if (value) serverParams.set(filter.key, value);
  }
  const serverEndpoint = `${listEndpoint}?${serverParams}`;

  const clientList = useResourceList<T>(listEndpoint, !config.server);
  const serverList = useResourcePage<T>(serverEndpoint, Boolean(config.server));

  const data = (config.server ? serverList.data?.rows : clientList.data) ?? [];
  const isLoading = config.server ? serverList.isLoading : clientList.isLoading;
  const serverTotal = config.server ? (serverList.data?.total ?? 0) : undefined;
  const baseRows = config.selectRows
  ? config.selectRows(data, session)
  : data;

const getRefId = (value: unknown) => {
  if (!value) return "";

  if (typeof value === "object" && "_id" in value) {
    return String((value as Doc)._id);
  }

  return String(value);
};

const getRefLabel = (value: unknown, key: string) => {
  if (!value || typeof value !== "object") return "";

  return String(
    (value as Record<string, unknown>)[key] ?? ""
  );
};

const salesRows = isSalesTasks && !config.server
  ? baseRows.filter((row) => {
      const date = String(row.date ?? "").slice(0, 10);

      if (salesFilters.from && (!date || date < salesFilters.from)) {
        return false;
      }

      if (salesFilters.to && (!date || date > salesFilters.to)) {
        return false;
      }

      if (
        salesFilters.client &&
        getRefId(row.client) !== salesFilters.client
      ) {
        return false;
      }

      if (
        salesFilters.assignedTo &&
        getRefId(row.assignedTo) !== salesFilters.assignedTo
      ) {
        return false;
      }

      if (
        salesFilters.status &&
        getRefId(row.salesStatus) !== salesFilters.status
      ) {
        return false;
      }

      return true;
    })
  : baseRows;

const rows = salesRows;

const salesFilterOptions = (
  key: string,
  labelKey: string
) => {
  const map = new Map<string, string>();

  baseRows.forEach((row) => {
    const value = row[key];
    const id = getRefId(value);
    const label = getRefLabel(value, labelKey);

    if (id && label) {
      map.set(id, label);
    }
  });

  return Array.from(map, ([value, label]) => ({
    value,
    label,
  }));
};

const activeSalesFilters = Object.values(salesFilters).filter(
  Boolean
).length;
  /*
   * Buttons follow the screen's module (RBAC blueprint §10): New → create,
   * Edit → edit, Delete → delete. A config with a self-service twin (leave,
   * payslip requests) decides in its own `can`, which wins.
   */
  const moduleCan = config.module
    ? {
        create: session.can(config.module, "create"),
        update: session.can(config.module, "edit"),
        delete: session.can(config.module, "delete"),
      }
    : { create: true, update: true, delete: true };
  const can = { ...moduleCan, ...config.can?.(session) };
  const { create, update, remove, createMany } = useResourceMutations(config.endpoint, listEndpoint);
  // `editing` is reset on every Add, so Add after Edit always creates (ledger #37)
  const [modal, setModal] = useState<{ open: boolean; record: T | null }>({ open: false, record: null });
  const confirm = config.deleteConfirm ?? legacyDeleteConfirm;

  const close = () => setModal((state) => ({ ...state, open: false }));

  const submit = async (values: FormValues) => {
    const record = modal.record;
    const body = config.toPayload ? await config.toPayload(values, record, session) : { ...values };
    const many = !record && config.createMany ? config.createMany(values, session) : null;
    if (record) await update.mutateAsync({ ...body, _id: record._id });
    else if (many && many.length > 1) await createMany.mutateAsync({ bodies: many, noun: config.title.toLowerCase() });
    else await create.mutateAsync(many?.[0] ?? body);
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

{isSalesTasks && (
  <section className="overflow-hidden rounded-2xl bg-canvas ring-1 ring-line">
    <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
      <button
        type="button"
        aria-expanded={filtersOpen}
        aria-controls="sales-task-filters"
        onClick={() => setFiltersOpen((prev) => !prev)}
        className="flex min-w-0 flex-1 items-center gap-2 text-left text-sm font-semibold text-ink"
      >
        <SlidersHorizontal size={16} className="text-brand" />

        <span>Filters</span>

        {activeSalesFilters > 0 && (
          <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand">
            {activeSalesFilters}
          </span>
        )}

        <ChevronDown
          size={16}
          className={cn(
            "ml-1 text-muted transition-transform duration-200",
            filtersOpen && "rotate-180"
          )}
        />
      </button>

      <Button size="sm" onClick={resetSalesFilters}>
        <RotateCcw size={13} />
        Reset
      </Button>
    </div>

    <div
      id="sales-task-filters"
      aria-hidden={!filtersOpen}
      inert={!filtersOpen}
      className={cn(
        "grid transition-[grid-template-rows,opacity] duration-300 ease-in-out",
        filtersOpen
          ? "grid-rows-[1fr] opacity-100"
          : "grid-rows-[0fr] opacity-0"
      )}
    >
      <div className="min-h-0 overflow-hidden">
        <div className="grid grid-cols-1 gap-3 border-t border-line p-4 sm:grid-cols-2 lg:grid-cols-4">

<div className="flex flex-col gap-1.5">
  <label
    htmlFor="sales-from-date"
    className="text-xs font-medium text-ink"
  >
    From Date
  </label>

  <DatePicker
    id="sales-from-date"
    kind="date"
    value={salesFilters.from}
    max={salesFilters.to || undefined}
    onValueChange={(value) =>
      setSalesFilters((prev) => ({
        ...prev,
        from: value,
      }))
    }
    placeholder="Select from date"
  />
</div>

<div className="flex flex-col gap-1.5">
  <label
    htmlFor="sales-to-date"
    className="text-xs font-medium text-ink"
  >
    To Date
  </label>

  <DatePicker
    id="sales-to-date"
    kind="date"
    value={salesFilters.to}
    min={salesFilters.from || undefined}
    onValueChange={(value) =>
      setSalesFilters((prev) => ({
        ...prev,
        to: value,
      }))
    }
    placeholder="Select to date"
  />
</div>


          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-ink">
              Client
            </label>
            <SearchableSelect
              options={salesFilterOptions("client", "clientName")}
              value={salesFilters.client}
              onValueChange={(value) =>
                setSalesFilters((prev) => ({
                  ...prev,
                  client: value,
                }))
              }
              placeholder="All Clients"
              searchPlaceholder="Search client..."
              clearable
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-ink">
              Assigned To
            </label>
            <SearchableSelect
              options={salesFilterOptions("assignedTo", "firstName")}
              value={salesFilters.assignedTo}
              onValueChange={(value) =>
                setSalesFilters((prev) => ({
                  ...prev,
                  assignedTo: value,
                }))
              }
              placeholder="All Members"
              searchPlaceholder="Search member..."
              clearable
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-ink">
              Status
            </label>
            <SearchableSelect
              options={salesFilterOptions("salesStatus", "name")}
              value={salesFilters.status}
              onValueChange={(value) =>
                setSalesFilters((prev) => ({
                  ...prev,
                  status: value,
                }))
              }
              placeholder="All Statuses"
              searchPlaceholder="Search status..."
              clearable
            />
          </div>
        </div>
      </div>
    </div>
  </section>
)}

      <DataTable
        rows={rows}
        columns={config.columns}
        rowKey={(row) => row._id}
        isLoading={isLoading}
        server={serverTotal === undefined ? undefined : { total: serverTotal }}
        searchPlaceholder={config.searchPlaceholder}
        emptyText={typeof config.emptyText === "string" ? config.emptyText : undefined}
        /* the table puts its toolbar on the search row, to the right of the box */
        toolbar={selectFilters.map((filter) => (
          <div key={filter.key} data-labelled-filter className="flex w-full flex-col gap-1.5 sm:w-48">
            <label htmlFor={`filter-${filter.key}`} className="text-xs font-medium text-ink-2">
              {filter.label}
            </label>
            <SearchableSelect
              id={`filter-${filter.key}`}
              options={filter.choices}
              value={filterValue(filter.key)}
              onValueChange={(value) => setSelectFilter(filter.key, value)}
              placeholder={filter.placeholder ?? "All"}
              searchPlaceholder={filter.placeholder ?? "All"}
              allLabel="All"
            />
          </div>
        ))}
        actions={(row) => (
          <>
            {config.rowActions?.(row, session)}
            {can.update && (
              <Button size="icon-sm" aria-label="Edit" title="Edit" onClick={() => setModal({ open: true, record: row })}>
                <Pencil size={14} />
              </Button>
            )}
            {can.delete && (config.canDeleteRow?.(row, session) ?? true) && (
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
            fields={modal.record ? config.fields.filter((field) => !field.createOnly) : config.fields}
            initialValues={defaultFormValues(config, modal.record)}
            submitting={create.isPending || update.isPending || createMany.isPending}
            onSubmit={submit}
            onCancel={close}
          />
        )}
      </Dialog>
    </Page>
  );
}
