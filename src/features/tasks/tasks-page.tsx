"use client";

import { useState } from "react";
import type { RowSelectionState } from "@tanstack/react-table";
import { Download, Pencil, Plus, Search, Trash2, Users } from "lucide-react";

import { downloadCsv } from "@/lib/csv";
import { http } from "@/lib/http";
import { notify } from "@/lib/toast";
import { useSession } from "@/features/resources/use-session";
import { legacyDeleteConfirm } from "@/features/resources/types";
import { Button } from "@/ui/button";
import { Confirm } from "@/ui/confirm";
import { Dialog } from "@/ui/dialog";
import { Page } from "@/ui/page";
import { fetchAllTasks, taskListUrl, useTaskMutation, useTaskPage } from "./api";
import { tasksToCsv } from "./csv";
import { AddTaskForm, BulkAssignForm } from "./components/assign-forms";
import { TaskFilters } from "./components/task-filters";
import { TaskForm } from "./components/task-form";
import { TaskStatusSelect } from "./components/task-status-select";
import { TasksTable } from "./components/tasks-table";
import type { Task } from "./types";
import { useDebounced, useTaskQuery } from "./use-task-query";
import { useRouter } from "next/navigation";
const NO_TASKS: Task[] = [];

type View = { kind: "edit"; task: Task } | { kind: "create" } | { kind: "add" } | { kind: "bulk" };

/**
 * /tasks, the recruitment pipeline (legacy src/app/tasks/page.js). TK-TSK:view
 * sees every task; otherwise SS-TSK shows the tasks assigned to the caller. Filters, page and sort
 * are in the URL; the old /tasks/Search route is this page's filter panel.
 */
export function TasksPage() {
  const session = useSession();
  const allTasks = session.can("TK-TSK", "view");
  const canAssign = session.can("TK-TSK", "create");
  const canCreateOwn = session.can("SS-TSK", "create");
  const canExport = session.can("TK-TSK", "export");
  const canBulkEdit = session.can("TK-TSK", "edit");
  const canDelete = session.can("TK-TSK", "delete");
  const canEditRow = session.canAny(["TK-TSK:edit", "SS-TSK:edit"]);
  const { query, setQuery, setFilter, reset } = useTaskQuery();
  const url = useDebounced(taskListUrl(session, query));
  const { data, isLoading, isFetching } = useTaskPage(url);
  const rows = data?.data ?? NO_TASKS;
  const router = useRouter();
  // selection belongs to the page of results it was made on (antd dropped it on page change)
  const [selection, setSelection] = useState<{ url: string; ids: RowSelectionState }>({ url, ids: {} });
  const selected = selection.url === url ? selection.ids : {};
  const selectedIds = Object.keys(selected);
  const clearSelection = () => setSelection({ url, ids: {} });

  // the view stays while the dialog animates closed
  const [modal, setModal] = useState<{ open: boolean; view: View }>({ open: false, view: { kind: "add" } });
  const open = (view: View) => setModal({ open: true, view });
  const close = () => setModal((current) => ({ ...current, open: false }));
  const view = modal.view;

  /*
   * Ledger #48: this button used to write out a `csvData` array that was
   * never filled, so the file was the header row and nothing else. It now
   * exports every task the filters on screen match — not only the page being
   * looked at, which is the point of exporting.
   */
  const [exporting, setExporting] = useState(false);
  const exportCsv = async () => {
    setExporting(true);
    try {
      downloadCsv(tasksToCsv(await fetchAllTasks(url)), "exported-data.csv");
    } catch (error) {
      notify.error(error instanceof Error ? error : new Error("Could not export the tasks"));
    } finally {
      setExporting(false);
    }
  };

  const remove = useTaskMutation((id: string) => http.delete(`/api/tasks/${id}`));
  const removeMany = useTaskMutation((taskIds: string[]) => http.delete("/api/tasks", { taskIds }));

  const titles: Record<View["kind"], string> = {
    edit: "Update Task",
    create: "Add Task Emp",
    add: "Add Task",
    bulk: "Bulk Assign Tasks To",
  };

  return (
    <Page
      title={allTasks ? "All Tasks" : "Tasks"}
      actions={
        <>
          {canAssign ? (
            <Button variant="primary" onClick={() => open({ kind: "add" })}>
              <Plus size={15} />
              Add Task
            </Button>
          ) : canCreateOwn && (
            // Add always opens an empty form, even after an edit (ledger #37)
            <Button
  variant="primary"
  onClick={() => router.push("/tasks/new")}
>
  <Plus size={15} />
  Add Task emp
</Button>
          )}
          {canExport && (
            <Button onClick={exportCsv} loading={exporting}>
              {!exporting && <Download size={15} />}
              {exporting ? "Exporting…" : "Export as CSV"}
            </Button>
          )}
          {(canBulkEdit || canDelete) && selectedIds.length > 0 && (
            <>
              {canBulkEdit && (
              <Button variant="dark" onClick={() => open({ kind: "bulk" })}>
                <Users size={15} />
                Edit Selected
              </Button>
              )}
              {canDelete && (
              <Confirm
                title="Delete Selected Data Are You Sure?"
                okText="OK"
                cancelText="Cancel"
                onConfirm={async () => {
                  // Confirm reports the failure and keeps itself open; the
                  // selection survives so the delete can be retried
                  await removeMany.mutateAsync(selectedIds);
                  clearSelection();
                }}
              >
                <Button variant="danger">
                  <Trash2 size={15} />
                  Delete Selected
                </Button>
              </Confirm>
              )}
            </>
          )}
        </>
      }
    >
      {/* one box over every column; the request waits until typing pauses (useDebounced) */}
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex h-10 w-full items-center gap-2 rounded-full bg-surface pl-4 pr-3 ring-1 ring-line focus-within:ring-2 focus-within:ring-brand-100 sm:w-72">
          <Search size={15} className="shrink-0 text-muted" />
          <span className="sr-only">Search tasks</span>
          <input
            type="search"
            value={query.q}
            onChange={(event) => void setQuery({ q: event.target.value || null, page: null })}
            placeholder="Search"
            className="min-w-0 flex-1 border-0 bg-transparent text-[13px] outline-none placeholder:text-subtle"
          />
        </label>
        {/* right of the search box; the drawer it opens is portalled */}
        <TaskFilters session={session} query={query} setFilter={setFilter} reset={reset} rows={rows} />
        <p className="ml-auto text-xs text-muted">
          {isLoading ? "Loading…" : `${data?.total ?? 0} record${data?.total === 1 ? "" : "s"}`}
        </p>
      </div>

      <TasksTable
        rows={data?.data ?? undefined}
        isLoading={isLoading}
        isFetching={isFetching}
        page={query.page}
        pageSize={query.limit}
        total={data?.total ?? 0}
        onPageChange={(page, limit) => void setQuery({ page: page === 1 ? null : page, limit: limit === 10 ? null : limit })}
        sort={query.sort}
        onSortChange={(sort) => void setQuery({ sort: sort || null })}
        selection={selected}
        onSelectionChange={(ids) => setSelection({ url, ids })}
        // the status changes right in the table, for anyone who may edit the row
        statusCell={canEditRow ? (task) => <TaskStatusSelect task={task} allTasks={allTasks} /> : undefined}
        actions={(task) => (
          <>
            {canEditRow && (
            <Button
  size="icon-sm"
  aria-label="Edit"
  title="Edit"
  onClick={() => {
  console.log("EDIT CLICKED:", task);
  console.log("TASK ID:", task._id);

  sessionStorage.setItem(
    `windzard-task-edit-${task._id}`,
    JSON.stringify(task)
  );

  console.log(
    "SAVED DATA:",
    sessionStorage.getItem(`windzard-task-edit-${task._id}`)
  );

  router.push(`/tasks/${encodeURIComponent(task._id)}/edit`);
}}
>
  <Pencil size={14} />
</Button>
            )}
            {canDelete && (
              <Confirm
                title={legacyDeleteConfirm.title}
                okText={legacyDeleteConfirm.okText}
                cancelText={legacyDeleteConfirm.cancelText}
                onConfirm={() => remove.mutateAsync(task._id)}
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
        onOpenChange={(next) => (next ? null : close())}
        title={titles[view.kind]}
        size={view.kind === "bulk" ? "md" : "xl"}
      >
       
        {modal.open && view.kind === "create" && <TaskForm key="new" mode="create" task={null} onClose={close} />}
        {modal.open && view.kind === "add" && <AddTaskForm onClose={close} />}
        {modal.open && view.kind === "bulk" && <BulkAssignForm taskIds={selectedIds} onDone={clearSelection} onClose={close} />}
      </Dialog>
    </Page>
  );
}
