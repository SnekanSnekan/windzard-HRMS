"use client";

import { useMemo, type ReactNode } from "react";
import Image from "next/image";
import {
  createColumnHelper,
  createSortedRowModel,
  rowSelectionFeature,
  rowSortingFeature,
  sortFn_basic,
  sortFn_text,
  tableFeatures,
  useTable,
  type ColumnDef,
  type RowSelectionState,
  type SortingState,
  type Updater,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsUpDown } from "lucide-react";
import { fileLabel } from "@/lib/uploads";
import { Checkbox } from "@/ui/checkbox";
import { isRealFile, useFilePreview } from "@/ui/file-dialog";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/dates";
import { displayValue, EMPTY_DISPLAY } from "@/lib/display";
import { formatDayMonthYear } from "../api";
import type { Task } from "../types";
import { PageSizeSelect } from "@/components/table/page-size-select";
/*
 * The Tasks table (blueprint §9.3): server-paginated, with row selection for
 * bulk reassign and delete. The house DataTable pages on the client, so this is
 * a TanStack Table v9 table with the same look. Sorting, as in the antd table,
 * only reorders the rows of the current page.
 */

const features = tableFeatures({
  rowSortingFeature,
  rowSelectionFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { basic: sortFn_basic, text: sortFn_text },
});

const helper = createColumnHelper<typeof features, Task>();
const EMPTY: Task[] = [];

/*
 * "Nil" is a placeholder, not a value.
 *
 * models/Task.ts defaults around twenty-five string fields to the literal
 * "Nil", so every field a create never set is stored as that word and used to
 * be printed verbatim — a row of "Nil" across the table. The stored data is
 * deliberately left alone (legacy rows depend on those defaults), so the
 * substitution happens here, at the display boundary, which also cleans up
 * every historical row rather than only new ones.
 *
 * Matched case-insensitively and trimmed: the column has collected "Nil",
 * "nil" and " Nil " over the years, and `files` is written as lower-case "nil"
 * by the employee create route.
 */
const PLACEHOLDERS = new Set(["nil", "n/a", "na", "none", "null", "undefined"]);

const isPlaceholder = (value: string) => PLACEHOLDERS.has(value.trim().toLowerCase());

/*
 * The recruitment list's own rule, on top of the shared one.
 *
 * Legacy rows carry literal "nil" / "n/a" / "none" text where the field was
 * never filled in, so those count as empty here even though they are real
 * strings. Everything else defers to `displayValue`, which is what gives a
 * numeric field — `currentCtc` is typed as text but legacy records sometimes
 * hold a number — a chance to render instead of collapsing to a dash.
 */
const show = (value: unknown) =>
  typeof value === "string" && isPlaceholder(value) ? EMPTY_DISPLAY : displayValue(value);

/**
 * Does this task actually carry a manual-task description?
 *
 * `manualTask` is a String on the model, but the admin create route used to
 * store `Boolean(...)` into it, which Mongoose cast to "true"/"false". Those
 * strings are non-empty and therefore truthy, so every such row drew the
 * manual-task icon whether or not anything had been typed. The route now stores
 * the text, and this check ignores the historical flag values so legacy rows
 * show the icon that matches their file instead.
 *
 * "true"/"false" are only treated as junk HERE: for a candidate column they
 * could be a real value, so `show` does not filter them.
 */
const hasManualTask = (value: unknown) =>
  typeof value === "string" && value.trim() !== "" && !isPlaceholder(value) && !["true", "false"].includes(value.trim().toLowerCase());
const time = (value: string | null | undefined) => {
  const parsed = value ? Date.parse(value) : NaN;
  return Number.isNaN(parsed) ? undefined : parsed;
};

/**
 * tasks/page.js "File" column: one icon by file type, a manual-task icon, or a
 * folder.
 *
 * The manual-task icon now requires an actual description (see hasManualTask).
 * It previously keyed off plain truthiness, so the many rows storing the
 * *string* "false" drew the manual icon instead of the one matching their file.
 *
 * The icon now opens the file in a preview dialog (with Download) instead of
 * sending the tab to the storage URL. Whether it is clickable depends only on
 * there being a file: 24 of the seeded 25 tasks store the placeholder "Nil"
 * where a URL belongs, and those used to render `<a href="Nil" download>`,
 * which navigated to a 404.
 */
function FileIcon({ task }: { task: Task }) {
  const preview = useFilePreview();
  const files = task.files ?? "";
  const extension = files.split("?")[0].split(".").pop() ?? "";
  const src = hasManualTask(task.manualTask)
    ? "/uploads/manual.png"
    : extension === "pdf"
      ? "/uploads/pdf.png"
      : extension === "doc" || extension === "docx"
        ? "/uploads/default.png"
        : ["jpg", "jpeg", "png", "gif", "webp", "avif"].includes(extension)
          ? "/uploads/images.png"
          : "/uploads/folder.png";
  const icon = <Image src={src} alt="Folder Logo" width={32} height={32} />;

  if (!isRealFile(files)) {
    return <span className="inline-flex opacity-60">{icon}</span>;
  }
  return (
    <>
      <button
        type="button"
        title={fileLabel(files, 0)}
        aria-label={`Open ${fileLabel(files, 0)}`}
        onClick={(event) => {
          event.stopPropagation();
          preview.open(files);
        }}
        className="inline-flex rounded-lg hover:ring-2 hover:ring-brand-100"
      >
        {icon}
      </button>
      {preview.dialog}
    </>
  );
}

type Column = { id: string; header: string; cell: (task: Task) => ReactNode; sortValue?: (task: Task) => string | number | undefined; sortFn?: "text" | "basic"; className?: string };

const COLUMNS: Column[] = [
  { id: "files", header: "File", cell: (task) => <FileIcon task={task} />, className: "w-14" },
  { id: "candidateName", header: "Name", cell: (task) => show(task.candidateName), sortValue: (task) => task.candidateName, sortFn: "text" },
  { id: "candidateEmail", header: "Email", cell: (task) => show(task.candidateEmail), sortValue: (task) => task.candidateEmail, sortFn: "text" },
  // legacy sorter compared the phone's length
  { id: "candidatePhone", header: "Phone", cell: (task) => show(task.candidatePhone), sortValue: (task) => task.candidatePhone?.length, sortFn: "basic" },
  {
    id: "statusInterviewDate",
    header: "Interview Date",
    cell: (task) => formatDayMonthYear(task.statusInterviewDate),
    sortValue: (task) => time(task.statusInterviewDate),
    sortFn: "basic",
  },
  { id: "clientName", header: "Clients", cell: (task) => show(task.client?.clientName) },
  { id: "candidateLocation", header: "Location", cell: (task) => show(task.candidateLocation) },
  { id: "currentCtc", header: "Current Ctc", cell: (task) => show(task.currentCtc) },
  {
    id: "experienceIn",
    header: "Experienced In",
    cell: (task) => show(typeof task.experienceIn === "object" ? task.experienceIn?.name : undefined),
  },
  { id: "CurrentOrganisation", header: "Current Organisation", cell: (task) => show(task.CurrentOrganisation) },
  { id: "sourcedFrom", header: "Sourced From", cell: (task) => show(task.sourcedFrom) },
  {
    id: "taskStatus",
    header: "Status",
    cell: (task) =>
      task.taskStatus?.trim() ? (
        <span className="block max-w-40 truncate" title={task.taskStatus}>
          {task.taskStatus}
        </span>
      ) : (
        EMPTY_DISPLAY
      ),
  },
  { id: "assignedByEmail", header: "Assigned By", cell: (task) => show(task.assignedBy?.email) },
  { id: "assignedToEmail", header: "Assigned To", cell: (task) => show(task.assignedTo?.email) },
  { id: "createdAt", header: "Created At", cell: (task) => formatDateTime(task.createdAt) },
  { id: "updatedAt", header: "Updated At", cell: (task) => formatDateTime(task.updatedAt), sortValue: (task) => time(task.updatedAt), sortFn: "basic" },
];

type TasksTableProps = {
  rows: Task[] | undefined;
  isLoading: boolean;
  isFetching: boolean;
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number, pageSize: number) => void;
  sort: string;
  onSortChange: (sort: string) => void;
  selection: RowSelectionState;
  onSelectionChange: (selection: RowSelectionState) => void;
  actions: (task: Task) => ReactNode;
  /** Replaces the Status cell (the inline status dropdown); without it the status is plain text */
  statusCell?: (task: Task) => ReactNode;
};

export function TasksTable({
  rows,
  isLoading,
  isFetching,
  page,
  pageSize,
  total,
  onPageChange,
  sort,
  onSortChange,
  selection,
  onSelectionChange,
  actions,
  statusCell,
}: TasksTableProps) {
  const columns = useMemo(
    () =>
      COLUMNS.map((column) =>
        helper.accessor((task) => column.sortValue?.(task), {
          id: column.id,
          header: column.header,
          enableSorting: Boolean(column.sortValue),
          sortFn: column.sortFn ?? "text",
          sortUndefined: "last",
        })
      ) as ColumnDef<typeof features, Task>[],
    []
  );

  const sorting: SortingState = sort ? [{ id: sort.replace(/\.(asc|desc)$/, ""), desc: sort.endsWith(".desc") }] : [];
  const apply = <S,>(updater: Updater<S>, current: S) =>
    typeof updater === "function" ? (updater as (old: S) => S)(current) : updater;

  const table = useTable({
    features,
    columns,
    data: rows ?? EMPTY,
    getRowId: (task) => task._id,
    state: { sorting, rowSelection: selection },
    onSortingChange: (updater) => {
      const [next] = apply(updater, sorting);
      onSortChange(next ? `${next.id}.${next.desc ? "desc" : "asc"}` : "");
    },
    onRowSelectionChange: (updater) => onSelectionChange(apply(updater, selection)),
  });

  const pageRows = table.getRowModel().rows;
  const headers = table.getHeaderGroups()[0].headers;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const allSelected = pageRows.length > 0 && table.getIsAllPageRowsSelected();
  const someSelected = table.getIsSomePageRowsSelected();
  const columnCount = COLUMNS.length + 3;

  return (
    <div className="flex flex-col gap-3">
      {/* Capped and internally scrolled, so the column headers below can stick
          (see the same note in src/ui/data-table.tsx). */}
      <div className="tasks-table-scroll max-h-[70vh] overflow-auto rounded-2xl ring-1 ring-line">
        <table data-wz className={cn("w-full min-w-max border-separate border-spacing-0 text-left text-[13px]", isFetching && !isLoading && "opacity-70")}>
          {/* z-20 on the group, so the checkbox column's own sticky-left cell
              (z-10 below) stays inside this header's stacking context and the
              corner cell pins in both directions. */}
          <thead className="sticky top-0 z-20 bg-well text-[13px] text-ink-2 [&_th]:font-semibold">
            <tr>
              <th className="sticky left-0 z-10 w-11 bg-well px-3 py-3">
                <Checkbox
  aria-label="Select all rows on this page"
  checked={allSelected}
  indeterminate={someSelected && !allSelected}
  onChange={(event) =>
    table.toggleAllPageRowsSelected(event.target.checked)
  }
/>
              </th>
              {/*
                 Pinned just past the checkbox column above, so the row number
                 stays beside it instead of scrolling away.

                 left-11 is that column's real width, not a guess: the Checkbox
                 is size-5 (20px) and the cell adds px-3 either side (24px), so
                 the column is 44px = 2.75rem. `table-layout: auto` treats a
                 declared width as a MINIMUM, so the w-10 it used to carry was
                 widened to 44px anyway and an offset of left-10 would have sat
                 4px short — the No column would have painted over the edge of
                 the checkbox. Both cells now declare w-11, so the stated width
                 and the real one agree. Change the padding or the checkbox
                 size and this offset must change with them.
              */}
              <th className="sticky left-11 z-10 bg-well px-3 py-3 font-medium">No</th>
              {headers.map((header, index) => {
                const column = COLUMNS[index];
                const sorted = header.column.getIsSorted();
                const SortIcon = sorted === "asc" ? ArrowUp : sorted === "desc" ? ArrowDown : ChevronsUpDown;
                return (
                  <th
                    key={header.id}
                    aria-sort={sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : undefined}
                    className={cn("whitespace-nowrap px-3 py-3 font-medium", column.className)}
                  >
                    {header.column.getCanSort() ? (
                      <button type="button" onClick={header.column.getToggleSortingHandler()} className="inline-flex items-center gap-1 hover:text-ink">
                        {column.header}
                        <SortIcon size={12} className={sorted ? "text-brand" : ""} />
                      </button>
                    ) : (
                      column.header
                    )}
                  </th>
                );
              })}
              <th className="sticky right-0 z-10 bg-well px-3 py-3 text-right font-medium">Action</th>
            </tr>
          </thead>
          <tbody>
            {isLoading &&
              Array.from({ length: 5 }, (_, index) => (
                <tr key={`skeleton-${index}`}>
                  <td colSpan={columnCount} className="border-t border-line px-4 py-3.5">
                    <span className="block h-3 w-2/3 animate-pulse rounded-full bg-well" />
                  </td>
                </tr>
              ))}

            {!isLoading &&
              pageRows.map((row, index) => {
                const task = row.original;
                const selected = row.getIsSelected();
                return (
                  <tr key={row.id} className={cn("group", selected ? "bg-brand-50" : "hover:bg-canvas")}>
                    <td className={cn("sticky left-0 z-10 w-11 border-t border-line px-3 py-2", selected ? "bg-brand-50" : "bg-surface group-hover:bg-canvas")}>
                      <Checkbox
  aria-label={`Select ${task.candidateName ?? "task"}`}
  checked={selected}
  onChange={row.getToggleSelectedHandler()}
/>
                    </td>
                    <td
                      className={cn(
                        "sticky left-11 z-10 border-t border-line px-3 py-2 text-muted",
                        selected ? "bg-brand-50" : "bg-surface group-hover:bg-canvas"
                      )}
                    >
                      {(page - 1) * pageSize + index + 1}
                    </td>
                    {COLUMNS.map((column) => (
                      <td key={column.id} className={cn("whitespace-nowrap border-t border-line px-3 py-2", column.className)}>
                        {column.id === "taskStatus" && statusCell ? statusCell(task) : column.cell(task)}
                      </td>
                    ))}
                    <td className={cn("sticky right-0 z-10 border-t border-line px-3 py-2", selected ? "bg-brand-50" : "bg-surface group-hover:bg-canvas")}>
                      <div className="flex justify-end gap-1.5">{actions(task)}</div>
                    </td>
                  </tr>
                );
              })}

            {!isLoading && pageRows.length === 0 && (
              <tr>
                <td colSpan={columnCount} className="border-t border-line px-4 py-12 text-center text-muted">
                  No records yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <nav aria-label="Pagination" className="flex flex-wrap items-center justify-end gap-2 text-xs text-ink-2">
        <span className="mr-auto text-muted">{isLoading ? "Loading…" : `${total} record${total === 1 ? "" : "s"}`}</span>
        <PageSizeSelect total={total} pageSize={pageSize} onChange={(size) => onPageChange(1, size)} />
        <span>
          Page {Math.min(page, pageCount)} of {pageCount}
        </span>
        <button
          type="button"
          aria-label="Previous page"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1, pageSize)}
          className="flex size-8 items-center justify-center rounded-full ring-1 ring-line hover:ring-brand disabled:opacity-40"
        >
          <ChevronLeft size={14} />
        </button>
        <button
          type="button"
          aria-label="Next page"
          disabled={page >= pageCount}
          onClick={() => onPageChange(page + 1, pageSize)}
          className="flex size-8 items-center justify-center rounded-full ring-1 ring-line hover:ring-brand disabled:opacity-40"
        >
          <ChevronRight size={14} />
        </button>
      </nav>
    </div>
  );
}
