"use client";

import { useState } from "react";
import type { RowSelectionState } from "@tanstack/react-table";
import { Download, Pencil, Plus, Trash2, Users } from "lucide-react";

import { http } from "@/lib/http";
import { useSession } from "@/features/resources/use-session";
import { legacyDeleteConfirm } from "@/features/resources/types";
import { Button } from "@/ui/button";
import { Confirm } from "@/ui/confirm";
import { Dialog } from "@/ui/dialog";
import { Page } from "@/ui/page";
import { taskListUrl, useTaskMutation, useTaskPage } from "./api";
import { AddTaskForm, BulkAssignForm } from "./components/assign-forms";
import { TaskFilters } from "./components/task-filters";
import { TaskForm } from "./components/task-form";
import { TasksTable } from "./components/tasks-table";
import type { Task } from "./types";
import { useDebounced, useTaskQuery } from "./use-task-query";
import { useRouter } from "next/navigation";
const NO_TASKS: Task[] = [];

type View = { kind: "edit"; task: Task } | { kind: "create" } | { kind: "add" } | { kind: "bulk" };

/**
 * Ledger #48: "Export as CSV" exported the page's `tasks` state, which was
 * never filled, so the file has the header row only. Kept as is.
 */
function exportCsv() {
  const csvData: string[][] = [];
  const header = ["Name", "Email"];
  const csvContent = [header, ...csvData].map((row) => row.join(",")).join("\n");
  const url = URL.createObjectURL(new Blob([csvContent], { type: "text/csv;charset=utf-8;" }));
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", "exported-data.csv");
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * /tasks, the recruitment pipeline (legacy src/app/tasks/page.js). Admins see
 * every task; employees see the tasks assigned to them. Filters, page and sort
 * are in the URL; the old /tasks/Search route is this page's filter panel.
 */
export function TasksPage() {
  const session = useSession();
  const { isAdmin } = session;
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
      title={isAdmin ? "All Tasks" : "Tasks"}
      actions={
        <>
          {isAdmin ? (
            <Button variant="primary" onClick={() => open({ kind: "add" })}>
              <Plus size={15} />
              Add Task
            </Button>
          ) : (
            // Add always opens an empty form, even after an edit (ledger #37)
            <Button
  variant="primary"
  onClick={() => router.push("/tasks/new")}
>
  <Plus size={15} />
  Add Task emp
</Button>
          )}
          {isAdmin && (
            <Button onClick={exportCsv}>
              <Download size={15} />
              Export as CSV
            </Button>
          )}
          {isAdmin && selectedIds.length > 0 && (
            <>
              <Button variant="dark" onClick={() => open({ kind: "bulk" })}>
                <Users size={15} />
                Edit Selected
              </Button>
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
            </>
          )}
        </>
      }
    >
      <TaskFilters session={session} query={query} setFilter={setFilter} reset={reset} rows={rows} />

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
        actions={(task) => (
          <>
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
            {isAdmin && (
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
