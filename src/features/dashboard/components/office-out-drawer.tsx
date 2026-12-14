"use client";

import { useEffect, useMemo, useState } from "react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { useForm } from "@tanstack/react-form";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { CalendarClock, Loader2, LogOut, Timer, X } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { tasksKey } from "@/features/tasks/api";
import { ADMIN_STATUSES, EMPLOYEE_STATUSES } from "@/features/tasks/constants";
import type { Task } from "@/features/tasks/types";
import { http } from "@/lib/http";
import { cn } from "@/lib/utils";
import { serverNow } from "@/lib/server-clock";
import { formatDuration, useSessionUser, workedMs, type AttendanceRecord } from "@/queries/dashboard";
import { useCan } from "@/features/rbac/use-permissions";
import { Select, type SelectOption } from "@/ui/form-controls";

const dayStatuses = ["Completed", "Pending", "Continuing Tomorrow"] as const;

const schema = z.object({
  workSummary: z.string().max(500, "Use at most 500 characters"),
  dayStatus: z.enum(dayStatuses, { error: "Choose an overall status" }),
});

type Props = {
  open: boolean;
  onClose: () => void;
  record: AttendanceRecord;
  submitting: boolean;
  /** ends the attendance; task changes were already saved */
  onConfirm: (extra: { workSummary: string; dayStatus: string }) => void;
};

const time = (value: Date | string | null | undefined) => (value ? format(new Date(value), "hh:mm a") : "-");
const personName = (task: Task) => task.candidateName && task.candidateName !== "Nil" ? task.candidateName : task.manualTask || "Untitled task";

/**
 * Office Out drawer: auto-filled times and hours, the user's assigned tasks with
 * status dropdowns (written through the same /api/tasks mock the Tasks page reads),
 * an optional summary and the overall status. Confirm only ends the attendance.
 */
export function OfficeOutDrawer({ open, onClose, record, submitting, onConfirm }: Props) {
  const { user } = useSessionUser();
  // the full status list goes with the all-tasks scope, as on the task form
  const allTasks = useCan("TK-TSK", "view");
  const queryClient = useQueryClient();
  // the Office Out time is taken when the drawer opens
  /*
   * The Office Out instant, on the server clock — the same clock the card and
   * the register measure with, so the hours this drawer previews match the
   * figure the employee was just watching. The server stamps the real punch
   * itself and recomputes the stored total, so this value is for display.
   */
  const [outAt, setOutAt] = useState(() => serverNow());
  useEffect(() => {
    if (open) setOutAt(serverNow());
  }, [open]);

  const tasksUrl = `/api/tasks/${user._id}?page=1&limit=50`;
  const tasks = useQuery({
    queryKey: [...tasksKey, "office-out", user._id],
    queryFn: async () => ((await http.get<Task[]>(tasksUrl)).data ?? []) as Task[],
    enabled: open && Boolean(user._id),
  });

  const statusOptions = useMemo<SelectOption[]>(() => {
    const list = (allTasks ? ADMIN_STATUSES : EMPLOYEE_STATUSES) as readonly string[];
    return list.map((status) => ({ value: status, label: status.trim() }));
  }, [allTasks]);

  // PUT /api/tasks and the status tracker entry, as the Tasks page's edit form does
  const changeStatus = useMutation({
    mutationFn: async ({ task, status }: { task: Task; status: string }) => {
      await http.put("/api/tasks", { _id: task._id, taskStatus: status });
      await http.post("/api/tasks/tracker", {
        task: task._id,
        previousStatus: task.taskStatus,
        currentStatus: status,
        updatedBy: user._id,
        remarks: task.remarks,
      });
    },
    onSuccess: () => {
      toast.success("Task status updated");
      return queryClient.invalidateQueries({ queryKey: tasksKey });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not update the task"),
  });

  const form = useForm({
    defaultValues: { workSummary: "", dayStatus: "Completed" as string },
    validators: { onSubmit: schema },
    onSubmitInvalid: () => {
      toast.error("Please fix the highlighted fields");
    },
    onSubmit: ({ value }) => onConfirm({ workSummary: value.workSummary.trim(), dayStatus: value.dayStatus }),
  });

  const hours = formatDuration(workedMs({ ...record, officeOut: outAt.toISOString() }, outAt));
  const lunchMs =
    record.lunchIn && record.lunchOut ? new Date(record.lunchOut).getTime() - new Date(record.lunchIn).getTime() : 0;
  const rows = (tasks.data ?? []) as Task[];

  return (
    <DialogPrimitive.Root open={open} onOpenChange={(next) => !next && !submitting && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-black/30 duration-150 supports-backdrop-filter:backdrop-blur-xs data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
        <DialogPrimitive.Popup
          aria-describedby={undefined}
          className="fixed inset-y-1 right-1 z-50 flex w-full  max-w-[400px] flex-col rounded-3xl bg-surface text-sm text-ink shadow-2xl ring-1 ring-line outline-none duration-200 data-open:animate-in data-open:slide-in-from-right data-closed:animate-out data-closed:slide-out-to-right"
        >
          <form
            noValidate
            className="flex min-h-0 flex-1 flex-col"
            onSubmit={(event) => {
              event.preventDefault();
              void form.handleSubmit();
            }}
          >
            {/* sticky header */}
            <header className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
              <div className="flex items-center gap-3">
                <span className="flex size-9 items-center justify-center rounded-xl bg-brand-50 text-brand">
                  <LogOut size={16} aria-hidden="true" />
                </span>
                <div>
                  <DialogPrimitive.Title className="text-[15px] font-semibold">Office Out</DialogPrimitive.Title>
                  <p className="text-xs text-muted">{format(outAt, "EEEE, dd MMM yyyy")}</p>
                </div>
              </div>
              <DialogPrimitive.Close
                aria-label="Close"
                disabled={submitting}
                className="flex size-8 items-center justify-center rounded-full text-muted hover:bg-well hover:text-ink"
              >
                <X size={16} aria-hidden="true" />
              </DialogPrimitive.Close>
            </header>

            {/* scrollable body */}
            <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-5 py-4">
              <section aria-label="Attendance summary" className="grid grid-cols-2 gap-2">
                {[
                  { label: "Office In", value: time(record.officeIn), icon: CalendarClock },
                  { label: "Office Out", value: time(outAt), icon: CalendarClock },
                  { label: "Lunch", value: lunchMs ? formatDuration(lunchMs).slice(0, 5) + " h" : "-", icon: Timer },
                  { label: "Working hours", value: hours, icon: Timer, strong: true },
                ].map((item) => (
                  <div
                    key={item.label}
                    className={cn("rounded-xl p-3 ring-1", item.strong ? "bg-brand-50 ring-brand-100 dark:bg-brand/15" : "bg-well ring-line")}
                  >
                    <p className="flex items-center gap-1.5 text-[11px] text-muted">
                      <item.icon size={12} aria-hidden="true" /> {item.label}
                    </p>
                    <p className={cn("mt-1 text-[15px] font-semibold tabular-nums", item.strong && "text-brand")}>{item.value}</p>
                  </div>
                ))}
              </section>

              <section aria-labelledby="drawer-tasks">
                <div className="mb-2 flex items-baseline justify-between">
                  <h3 id="drawer-tasks" className="text-[13px] font-semibold">
                    Assigned tasks
                  </h3>
                  <span className="text-[11px] text-muted">Changes save right away</span>
                </div>
                {tasks.isLoading ? (
                  <p className="flex items-center gap-2 py-4 text-xs text-muted">
                    <Loader2 size={14} className="animate-spin" aria-hidden="true" /> Loading tasks…
                  </p>
                ) : rows.length === 0 ? (
                  <p className="rounded-xl bg-well p-3 text-xs text-muted ring-1 ring-line">No tasks are assigned to you.</p>
                ) : (
                  <ul className="flex flex-col gap-2">
                    {rows.map((task) => {
                      const current = task.taskStatus ?? "";
                      const options = statusOptions.some((option) => option.value === current)
                        ? statusOptions
                        : [{ value: current, label: current.trim() || "pending" }, ...statusOptions];
                      // employees can only change tasks assigned to themselves
                      const mine = task.assignedTo?._id === user._id;
                      return (
                        <li key={task._id} className="rounded-xl p-3 ring-1 ring-line">
                          <p className="truncate text-[13px] font-medium" title={personName(task)}>
                            {personName(task)}
                          </p>
                          <p className="mb-2 truncate text-[11px] text-muted">{task.client?.clientName ?? "No client"}</p>
                          <Select
                            id={`drawer-status-${task._id}`}
                            value={current || "pending"}
                            options={options.some((option) => option.value === (current || "pending")) ? options : [{ value: "pending", label: "pending" }, ...options]}
                            onValueChange={(status) => status && status !== current && changeStatus.mutate({ task, status })}
                            disabled={!mine || changeStatus.isPending}
                          />
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              <form.Field name="workSummary">
                {(field) => {
                  const error = field.state.meta.errors.find(Boolean) as { message?: string } | string | undefined;
                  const message = typeof error === "string" ? error : error?.message;
                  return (
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-baseline justify-between">
                        <Label htmlFor="drawer-summary" className="text-[13px] font-semibold">
                          Work summary <span className="font-normal text-muted">(optional)</span>
                        </Label>
                        <span className="text-[11px] text-muted">{field.state.value.length}/500</span>
                      </div>
                      <Textarea
                        id="drawer-summary"
                        rows={4}
                        maxLength={500}
                        placeholder="What did you work on today?"
                        value={field.state.value}
                        onChange={(event) => field.handleChange(event.target.value)}
                        onBlur={field.handleBlur}
                        aria-invalid={Boolean(message) || undefined}
                      />
                      {message && <p className="text-xs text-brand">{message}</p>}
                    </div>
                  );
                }}
              </form.Field>

              <form.Field name="dayStatus">
                {(field) => (
                  <fieldset className="flex flex-col gap-2">
                    <legend className="mb-1 text-[13px] font-semibold">Overall status</legend>
                    <div role="radiogroup" aria-label="Overall status" className="grid grid-cols-1 gap-2">
                      {dayStatuses.map((status) => {
                        const checked = field.state.value === status;
                        return (
                          <button
                            key={status}
                            type="button"
                            role="radio"
                            aria-checked={checked}
                            onClick={() => field.handleChange(status)}
                            className={cn(
                              "flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] outline-none ring-1 transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                              checked ? "bg-brand-50 font-medium ring-2 ring-brand dark:bg-brand/15" : "bg-well ring-line hover:ring-brand-100"
                            )}
                          >
                            <span className={cn("flex size-4 items-center justify-center rounded-full ring-1", checked ? "ring-brand" : "ring-subtle")}>
                              {checked && <span className="size-2 rounded-full bg-brand" />}
                            </span>
                            {status}
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>
                )}
              </form.Field>
            </div>

            {/* sticky footer */}
            <footer className="flex justify-end gap-2 border-t border-line bg-surface px-5 py-3">
              <Button type="button" variant="ghost" onClick={onClose} disabled={submitting}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting && <Loader2 className="animate-spin" aria-hidden="true" />}
                Confirm
              </Button>
            </footer>
          </form>
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
