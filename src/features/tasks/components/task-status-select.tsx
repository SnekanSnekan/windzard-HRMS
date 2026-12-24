"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";

import { useResourceList } from "@/features/resources/use-resource";
import { useSession } from "@/features/resources/use-session";
import { http } from "@/lib/http";
import { notify } from "@/lib/toast";
import { Select } from "@/ui/form-controls";
import { useTaskMutation } from "../api";
import { ADMIN_STATUSES, EMPLOYEE_STATUSES, statusShows } from "../constants";
import type { Task } from "../types";

/** A status whose edit form asks for more (follow-up dates, interview date, age, CTC, company…). */
const needsDetails = (status: string) => Object.values(statusShows).some((shows) => shows(status));

/**
 * Status straight from the Tasks table, like Approval Status on Leave
 * Requests. It saves exactly what the edit form saves for a status change: the
 * task's `taskStatus` (PUT /api/tasks), then a status-history entry
 * (POST /api/tasks/tracker), so the history panel stays complete.
 *
 * A status that comes with its own fields opens the edit form instead, so a
 * follow-up never lands without its date.
 */
export function TaskStatusSelect({ task, allTasks }: { task: Task; allTasks: boolean }) {
  const router = useRouter();
  const session = useSession();
  // same list as the edit form: the fixed statuses, then /api/status
  const { data: apiStatuses = [] } = useResourceList("/api/status");
  const current = task.taskStatus?.trim() ? task.taskStatus : "";

  const options = useMemo(() => {
    const names = [...(allTasks ? ADMIN_STATUSES : EMPLOYEE_STATUSES), ...apiStatuses.map((doc) => String(doc.name ?? ""))];
    if (current) names.unshift(current);
    const seen = new Set<string>();
    return names
      .filter((name) => name.trim() && !seen.has(name) && seen.add(name))
      .map((name) => ({ value: name, label: name.trim() }));
  }, [allTasks, apiStatuses, current]);

  const save = useTaskMutation(async (next: string) => {
    const response = await http.put<unknown>("/api/tasks", { _id: task._id, taskStatus: next });
    await http.post("/api/tasks/tracker", {
      task: task._id,
      previousStatus: task.taskStatus,
      currentStatus: next,
      updatedBy: session.user._id,
      remarks: task.remarks,
    });
    return response as { message?: string };
  });

  return (
    <Select
      id={`task-status-${task._id}`}
      value={current}
      options={options}
      placeholder="Select a status"
      disabled={save.isPending}
      className="min-h-8 w-52 text-xs"
      onValueChange={(next) => {
        if (!next || next === current) return;
        if (needsDetails(next)) {
          notify.info(`"${next.trim()}" needs more details — pick it in the edit form`);
          sessionStorage.setItem(`windzard-task-edit-${task._id}`, JSON.stringify(task));
          router.push(`/tasks/${encodeURIComponent(task._id)}/edit`);
          return;
        }
        save.mutate(next);
      }}
    />
  );
}
