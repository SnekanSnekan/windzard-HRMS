"use client";

import { useEffect, useMemo, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import {
  columnFilteringFeature,
  createColumnHelper,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFn_includesString,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  tableFeatures,
  useTable,
  type ColumnDef,
  type PaginationState,
  type SortingState,
  type Updater,
} from "@tanstack/react-table";
import { parseAsInteger, parseAsString, useQueryStates } from "nuqs";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsUpDown, Download, Search } from "lucide-react";

import { cn } from "@/lib/cn";
import { downloadCsv } from "@/lib/csv";
import { displayValue } from "@/lib/display";
import { notify } from "@/lib/toast";
import { Button } from "@/ui/button";
import { Checkbox } from "@/ui/checkbox";
import { tableToCsv } from "./table-csv";
import { usePermissions } from "@/features/rbac/use-permissions";
import { can } from "@/lib/rbac/can";
import type { ModuleKey } from "@/lib/rbac/catalogue";
import { DEFAULT_PAGE_SIZE, PAGE_SIZES, PageSizeSelect } from "@/components/table/page-size-select";

/*
 * House data table (blueprint §9.1): TanStack Table v9 with client-side search,
 * sort and pagination. Search, sort and page live in the URL (nuqs) so a
 * filtered view can be shared and survives a reload.
 */

const features = tableFeatures({
  rowSortingFeature,
  columnFilteringFeature,
  globalFilteringFeature,
  rowPaginationFeature,
  sortedRowModel: createSortedRowModel(),
  filteredRowModel: createFilteredRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric },
  filterFns: { includesString: filterFn_includesString },
});

type Row = Record<string, unknown>;

export type TableColumn<T> = {
  id: string;
  /** Column title, carried verbatim from the legacy table */
  header: string;
  /** Plain value used for display, sorting and search */
  value?: (row: T) => string | number | null | undefined;
  /** Custom cell; defaults to `value` */
  cell?: (row: T) => ReactNode;
  sortable?: boolean;
  /** Included in the search box (default: true when `value` is set) */
  searchable?: boolean;
  className?: string;
};

type DataTableProps<T> = {
  rows: T[];
  columns: TableColumn<T>[];
  rowKey: (row: T) => string;
  isLoading?: boolean;
  /** Prefix S.No column, as every legacy list had (index + 1 across pages) */
  serialNumber?: boolean;
  actions?: (row: T) => ReactNode;
  /**
   * Opens the row's own page. Optional, so every table that does not pass it
   * behaves exactly as before — no row of theirs becomes clickable.
   */
  onRowClick?: (row: T) => void;
  searchPlaceholder?: string;
  emptyText?: string;
  toolbar?: ReactNode;
  /** Replaces the default empty-row text (e.g. a message with a "Clear Filters" action) */
  emptyState?: ReactNode;
  /**
   * Adds a checkbox column (pinned left, before S.No) for bulk actions, as on
   * the Tasks table. `selected` holds `rowKey` values; the header box toggles
   * every row on the page in view.
   */
  selection?: { selected: string[]; onChange: (ids: string[]) => void };
  /**
   * Server-driven mode. `rows` is then one page the API already searched,
   * sorted and paged, and `total` is how many rows match the current query.
   * The table stops doing any of that itself and only reports state through
   * the same URL keys (q / sort / page / size).
   */
  server?: { total: number };
  /** Show the pager even when every row fits on one page (otherwise it appears from the 11th row). */
  alwaysPaginate?: boolean;
  /**
   * Adds an Export button next to the search box.
   *
   * It writes the columns that carry `value`, with their headings, in the
   * table's own order — the file matches what is on screen because it is
   * built from the same definition.
   *
   * Client mode exports every row the search box currently matches, not just
   * the page in view. Server mode cannot: `rows` is one page the API sent, so
   * `fetchAll` has to go and get the rest, and without it the button is not
   * offered rather than quietly handing over the first ten records.
   */
  exportCsv?: {
    filename: string;
    fetchAll?: () => Promise<T[]>;
    /**
     * The screen's RBAC module: the button shows only with its `export`
     * permission (blueprint §10). Leave it out only for the caller's OWN
     * records (a self-service list), which have no export permission of their
     * own and stay exportable as before.
     */
    module?: ModuleKey;
  };
};

/**
 * A click that landed on a control inside the row belongs to that control.
 *
 * Without this, pressing Edit or Delete would ALSO open the row — the delete
 * confirmation would appear over a page that was already navigating away.
 */
/*
 * A click the row should not treat as "open this row": one on a control, or
 * one from outside the row's own DOM. React passes events from a portal
 * (a row's action menu or the dialog it opens) up to the row, so without the
 * `contains` check, choosing "Delete" in the menu would also open the record.
 */
const isInteractive = (target: EventTarget | null, row: Element) =>
  !(target instanceof Node) ||
  !row.contains(target) ||
  (target instanceof Element && target.closest("button, a, input, select, textarea, label, [role='menuitem']") !== null);

const helper = createColumnHelper<typeof features, Row>();
const EMPTY: Row[] = [];

export function DataTable<T>({
  rows,
  columns,
  rowKey,
  isLoading,
  serialNumber = true,
  actions,
  onRowClick,
  searchPlaceholder = "Search",
  emptyText = "No records yet.",
  toolbar,
  emptyState,
  server,
  alwaysPaginate = false,
  exportCsv,
  selection,
}: DataTableProps<T>) {
  const [query, setQuery] = useQueryStates({
    q: parseAsString.withDefault(""),
    sort: parseAsString.withDefault(""),
    page: parseAsInteger.withDefault(1),
    size: parseAsInteger.withDefault(DEFAULT_PAGE_SIZE),
  });
  // an unsupported ?size= falls back to the default
  const pageSize = (PAGE_SIZES as readonly number[]).includes(query.size) ? query.size : DEFAULT_PAGE_SIZE;

  const tableColumns = useMemo(
    () =>
      columns.map((column) =>
        /*
         * "" here, NOT the display placeholder. This accessor feeds sorting and
         * the search box, where a dash would be a value of its own: typing "-"
         * would match every empty cell, and empty rows would sort in among the
         * real ones. The dash belongs to the cell, which is where it is applied.
         */
        helper.accessor((row) => column.value?.(row as T) ?? "", {
          id: column.id,
          header: column.header,
          enableSorting: Boolean(column.sortable && column.value),
          enableGlobalFilter: column.searchable ?? Boolean(column.value),
          sortFn: "alphanumeric",
          sortUndefined: "last",
        })
      ) as ColumnDef<typeof features, Row>[],
    [columns]
  );

  const sorting: SortingState = query.sort
    ? [{ id: query.sort.replace(/\.(asc|desc)$/, ""), desc: query.sort.endsWith(".desc") }]
    : [];
  const pagination: PaginationState = { pageIndex: Math.max(0, query.page - 1), pageSize };

  const apply = <S,>(updater: Updater<S>, current: S) =>
    typeof updater === "function" ? (updater as (old: S) => S)(current) : updater;

  const table = useTable({
    features,
    columns: tableColumns,
    data: (rows as Row[]) ?? EMPTY,
    state: { sorting, pagination, globalFilter: query.q },
    onSortingChange: (updater) => {
      const [next] = apply(updater, sorting);
      void setQuery({ sort: next ? `${next.id}.${next.desc ? "desc" : "asc"}` : null, page: null });
    },
    onPaginationChange: (updater) => {
      const next = apply(updater, pagination);
      void setQuery({
        page: next.pageIndex === 0 ? null : next.pageIndex + 1,
        size: next.pageSize === DEFAULT_PAGE_SIZE ? null : next.pageSize,
      });
    },
    onGlobalFilterChange: (updater) => {
      const next = apply(updater, query.q);
      void setQuery({ q: next || null, page: null });
    },
    globalFilterFn: "includesString",
    autoResetPageIndex: false,
    // in server mode the API has already done each of these
    manualPagination: Boolean(server),
    manualSorting: Boolean(server),
    manualFiltering: Boolean(server),
    rowCount: server?.total,
  });

  /*
   * `getFilteredRowModel` rather than `getRowModel`: the latter is the page
   * being looked at, and an export of ten rows out of four hundred is the
   * kind of file someone forwards without noticing.
   */
  const [exporting, setExporting] = useState(false);
  const runExport = async () => {
    if (!exportCsv) return;
    setExporting(true);
    try {
      const all = exportCsv.fetchAll
        ? await exportCsv.fetchAll()
        : table.getFilteredRowModel().rows.map((row) => row.original as T);
      downloadCsv(tableToCsv(all, columns), exportCsv.filename);
    } catch (error) {
      notify.error(error instanceof Error ? error : new Error("Could not export this table"));
    } finally {
      setExporting(false);
    }
  };
  const { access } = usePermissions();
  const mayExport = !exportCsv?.module || can(access, exportCsv.module, "export");
  const canExport = Boolean(exportCsv && mayExport && (!server || exportCsv.fetchAll));

  const headerGroup = table.getHeaderGroups()[0];
  const pageRows = table.getRowModel().rows;
  const filteredCount = server ? server.total : table.getFilteredRowModel().rows.length;
  const pageCount = Math.max(1, table.getPageCount());
  const firstIndex = pagination.pageIndex * pageSize;
  const columnCount = columns.length + (serialNumber ? 1 : 0) + (actions ? 1 : 0) + (selection ? 1 : 0);

  // the page in view, for the header checkbox
  const pageKeys = pageRows.map((row) => rowKey(row.original as T));
  const picked = new Set(selection?.selected ?? []);
  const pagePicked = pageKeys.filter((key) => picked.has(key)).length;
  const toggleRow = (key: string, on: boolean) =>
    selection?.onChange(on ? [...picked, key] : [...picked].filter((id) => id !== key));
  const togglePage = (on: boolean) =>
    selection?.onChange(on ? [...new Set([...picked, ...pageKeys])] : [...picked].filter((id) => !pageKeys.includes(id)));

  // Filtering can shrink the result set below the URL's page: step back to the last valid page
  const pageOutOfRange = !isLoading && pagination.pageIndex >= pageCount;
  useEffect(() => {
    if (pageOutOfRange) void setQuery({ page: pageCount === 1 ? null : pageCount });
  }, [pageOutOfRange, pageCount, setQuery]);

  /*
   * The search box types into local state. In server mode the URL — and so the
   * request — only follows once typing pauses, instead of firing per keystroke.
   * `draft` resyncs when the URL changes from elsewhere (Clear Filters, Back).
   */
  const [draft, setDraft] = useState(query.q);
  useEffect(() => setDraft(query.q), [query.q]);
  useEffect(() => {
    if (draft === query.q) return;
    const id = window.setTimeout(() => table.setGlobalFilter(draft), server ? 300 : 0);
    return () => window.clearTimeout(id);
    // `table` is stable for the life of the component
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, query.q, server]);

  return (
    <div className="flex flex-col gap-3">
      {/* a filter with its label on top is taller than the search box: line up the controls, not the centres */}
      <div className="flex flex-wrap items-center gap-2 has-[[data-labelled-filter]]:items-end">
        <label className="flex h-10 w-full items-center gap-2 rounded-full bg-surface pl-4 pr-3 ring-1 ring-subtle focus-within:ring-2 focus-within:ring-brand sm:w-72">
          <Search size={15} className="shrink-0 text-muted" />
          <span className="sr-only">Search</span>
          <input
            type="search"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder={searchPlaceholder}
            className="min-w-0 flex-1 border-0 bg-transparent text-[13px] outline-none placeholder:text-subtle"
          />
        </label>
        {toolbar}
        <p className="ml-auto text-xs text-muted">
          {isLoading ? "Loading…" : `${filteredCount} record${filteredCount === 1 ? "" : "s"}`}
        </p>
        {/* last on the row, at the right edge */}
        {canExport && (
          <Button onClick={runExport} loading={exporting} disabled={isLoading}>
            {!exporting && <Download size={15} />}
            {exporting ? "Exporting…" : "Export as CSV"}
          </Button>
        )}
      </div>

      {/* The table scrolls inside this box so the column headers can stay put:
          sticky needs a scroll container, and without a height cap the page
          itself is the one that scrolls and the header leaves with it. Same
          shape as the Status History panel, which already works this way. A
          table shorter than the cap is unaffected. */}
      <div className= "tasks-table-scroll max-h-[70vh] overflow-auto rounded-2xl ring-1 ring-line">
        <table data-wz className="w-full min-w-[40rem] border-separate border-spacing-0 text-left text-[13px]">
          <thead className="sticky top-0 z-20 bg-well text-[13px] text-ink-2 [&_th]:font-semibold">
            <tr>
              {/* Pinned left, the mirror of the Action column below: the row
                  number is how a person keeps their place while the columns
                  scroll, so it is the one thing that must not scroll away. */}
              {selection && (
                <th className="sticky left-0 z-10 w-11 bg-well px-3 py-3">
                  <Checkbox
                    aria-label="Select all rows on this page"
                    checked={pageKeys.length > 0 && pagePicked === pageKeys.length}
                    indeterminate={pagePicked > 0 && pagePicked < pageKeys.length}
                    onChange={(event) => togglePage(event.target.checked)}
                  />
                </th>
              )}
              {/* left-11 = the checkbox column's width (size-5 box + px-3 each side) */}
              {serialNumber && (
                <th className={cn("sticky z-10 w-16 bg-well px-4 py-3 font-medium", selection ? "left-11" : "left-0")}>S.No</th>
              )}
              {headerGroup.headers.map((header, index) => {
                const column = columns[index];
                const sorted = header.column.getIsSorted();
                const SortIcon = sorted === "asc" ? ArrowUp : sorted === "desc" ? ArrowDown : ChevronsUpDown;
                return (
                  <th
                    key={header.id}
                    aria-sort={sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : undefined}
                    className={cn("px-4 py-3 font-medium", column.className)}
                  >
                    {header.column.getCanSort() ? (
                      <button
                        type="button"
                        onClick={header.column.getToggleSortingHandler()}
                        className="inline-flex items-center gap-1 hover:text-ink"
                      >
                        {column.header}
                        <SortIcon size={12} className={sorted ? "text-brand" : ""} />
                      </button>
                    ) : (
                      column.header
                    )}
                  </th>
                );
              })}
              {/* Pinned right, so the row's buttons stay reachable while the
                  columns scroll under them — the shape the task table already
                  uses. z-10 keeps it inside the thead's own z-20 stacking
                  context, so the corner cell pins in both directions at once. */}
              {actions && (
                <th className="sticky right-0 z-10 w-28 bg-well px-4 py-3 text-right font-medium">Action</th>
              )}
            </tr>
          </thead>
          <tbody>
            {isLoading &&
              Array.from({ length: 4 }, (_, index) => (
                <tr key={`skeleton-${index}`}>
                  <td colSpan={columnCount} className="border-t border-line px-4 py-3.5">
                    <span className="block h-3 w-2/3 animate-pulse rounded-full bg-well" />
                  </td>
                </tr>
              ))}

            {!isLoading &&
              pageRows.map((row, index) => {
                const original = row.original as T;
                const key = rowKey(original);
                const isPicked = picked.has(key);
                // a sticky cell paints its own background, so it follows the row's
                const pinnedBg = isPicked ? "bg-brand-50" : "bg-surface group-hover:bg-canvas";
                return (
                  <tr
                    key={key}
                    /*
                     * Focusable and Enter/Space-activated, so the row is not a
                     * mouse-only affordance. The row stays a row for screen
                     * readers (no role="button", which would hide the cells);
                     * the Edit button in it remains the explicit control.
                     */
                    {...(onRowClick && {
                      tabIndex: 0,
                      onClick: (event: MouseEvent<HTMLTableRowElement>) => {
                        if (isInteractive(event.target, event.currentTarget)) return;
                        // a drag that selected text is not a click on the row:
                        // copying an email out of a cell must not navigate away
                        if (window.getSelection()?.toString()) return;
                        onRowClick(original);
                      },
                      onKeyDown: (event: KeyboardEvent<HTMLTableRowElement>) => {
                        if (event.key !== "Enter" && event.key !== " ") return;
                        if (isInteractive(event.target, event.currentTarget)) return;
                        event.preventDefault();
                        onRowClick(original);
                      },
                    })}
                    className={cn(
                      "group",
                      isPicked ? "bg-brand-50" : "hover:bg-canvas",
                      onRowClick && "cursor-pointer focus-visible:-outline-offset-2 focus-visible:outline-2 focus-visible:outline-brand"
                    )}
                  >
                    {selection && (
                      <td className={cn("sticky left-0 z-10 w-11 border-t border-line px-3 py-2", pinnedBg)}>
                        <Checkbox
                          aria-label="Select row"
                          checked={isPicked}
                          onChange={(event) => toggleRow(key, event.target.checked)}
                        />
                      </td>
                    )}
                    {serialNumber && (
                      <td className={cn("sticky z-10 border-t border-line px-4 py-3 text-muted", selection ? "left-11" : "left-0", pinnedBg)}>
                        {firstIndex + index + 1}
                      </td>
                    )}
                    {columns.map((column) => (
                      <td key={column.id} className={cn("border-t border-line px-4 py-3", column.className)}>
                        {column.cell ? column.cell(original) : displayValue(column.value?.(original))}
                      </td>
                    ))}
                    {actions && (
                      /*
                       * `bg-surface` is not decoration: a sticky cell is
                       * transparent by default and the columns sliding past
                       * would show straight through it. It matches the card
                       * the table sits on (Page's own bg-surface), and
                       * group-hover follows the row's hover so the pinned cell
                       * does not stay a different colour from its own row.
                       */
                      <td className={cn("sticky right-0 z-10 border-t border-line px-4 py-2", pinnedBg)}>
                        <div className="flex justify-end gap-1.5">{actions(original)}</div>
                      </td>
                    )}
                  </tr>
                );
              })}

            {!isLoading && pageRows.length === 0 && !pageOutOfRange && (
              <tr>
                <td colSpan={columnCount} className="border-t border-line px-4 py-12 text-center text-muted">
                  {emptyState ?? (query.q ? "No matching records." : emptyText)}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {(filteredCount > DEFAULT_PAGE_SIZE || (alwaysPaginate && filteredCount > 0)) && (
        <nav aria-label="Pagination" className="flex flex-wrap items-center justify-end gap-2 text-xs text-ink-2">
          <PageSizeSelect total={filteredCount} pageSize={pageSize} onChange={(size) => table.setPagination({ pageIndex: 0, pageSize: size })} />
          <span>
            Page {pagination.pageIndex + 1} of {pageCount}
          </span>
          <button
            type="button"
            aria-label="Previous page"
            disabled={!table.getCanPreviousPage()}
            onClick={() => table.previousPage()}
            className="flex size-8 items-center justify-center rounded-full ring-1 ring-line hover:ring-brand disabled:opacity-40"
          >
            <ChevronLeft size={14} />
          </button>
          <button
            type="button"
            aria-label="Next page"
            disabled={!table.getCanNextPage()}
            onClick={() => table.nextPage()}
            className="flex size-8 items-center justify-center rounded-full ring-1 ring-line hover:ring-brand disabled:opacity-40"
          >
            <ChevronRight size={14} />
          </button>
        </nav>
      )}
    </div>
  );
}
