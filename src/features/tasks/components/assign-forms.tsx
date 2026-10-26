"use client";

import { useState, type FormEvent } from "react";

import { toast } from "sonner";

import { http } from "@/lib/http";
import { useResourceList } from "@/features/resources/use-resource";
import { useSession } from "@/features/resources/use-session";
import { Button } from "@/ui/button";
import { FieldShell, FileField, Select, TextArea } from "@/ui/form-controls";
import { useTaskMutation } from "../api";

/* The two small admin forms: "Add Task" (TaskFormAdmin.js) and "Bulk Assign Tasks To" (TaskBulkAssigForm.js). */

function AssigneeSelect({ value, onChange, error }: { value: string; onChange: (value: string) => void; error?: string }) {
  const { data: users = [] } = useResourceList("/api/users/allusers");
  return (
    <FieldShell id="task-assign-to" label="Assign To" error={error} className="sm:max-w-sm">
      <Select
        id="task-assign-to"
        value={value}
        onValueChange={onChange}
        options={users.map((user) => ({ value: user._id, label: String(user.email ?? "") }))}
        placeholder="Select a Assign To"
        invalid={Boolean(error)}
      />
    </FieldShell>
  );
}

function Actions({ submitting, onCancel }: { submitting: boolean; onCancel: () => void }) {
  return (
    <div className="flex justify-end gap-2">
      {/* Cancel closes instead of reloading the page (ledger #40) */}
      <Button variant="ghost" onClick={onCancel}>
        Cancel
      </Button>
      <Button type="submit" variant="primary" loading={submitting}>
        Submit
      </Button>
    </div>
  );
}

/**
 * Admin "Add Task".
 *
 * Files are uploaded first (FileField returns a storage key per file, Supabase
 * or legacy Firebase), then POST /api/tasks saves one task per file. Candidate
 * details are entered afterwards, by editing the task.
 *
 * The storage keys are carried through untouched, so each task keeps pointing
 * at its own uploaded file. Nothing is saved until Submit.
 */
export function AddTaskForm({ onClose }: { onClose: () => void }) {
  const { user } = useSession();
  const [files, setFiles] = useState<string[]>([]);
  const [manualTask, setManualTask] = useState("");
  const [assignedTo, setAssignedTo] = useState("");
  const [error, setError] = useState<string>();
  const create = useTaskMutation((body: Record<string, unknown>) => http.post("/api/tasks", body));

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!assignedTo) {
      toast.error("Please select an assignee!");
      return setError("Please select an assignee!");
    }
    try {
      // one task per uploaded file; details are filled in by editing the task
      await create.mutateAsync({
        assignedTo,
        manualTask: manualTask || undefined,
        ...(files.length > 0 ? { files } : {}),
      });
      onClose();
    } catch {
      // server message already shown (ledger #45)
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <FileField id="task-admin-files" value={files} onValueChange={setFiles} prompt="Click To Upload or Your Files Here" module="tasks" />

      <FieldShell id="task-manual" label="Manual Task Addition">
        <TextArea id="task-manual" value={manualTask} onValueChange={setManualTask} rows={15} placeholder="Enter a description" />
      </FieldShell>
      <AssigneeSelect
        value={assignedTo}
        onChange={(value) => {
          setAssignedTo(value);
          setError(undefined);
        }}
        error={error}
      />
      <Actions submitting={create.isPending} onCancel={onClose} />
    </form>
  );
}

/** "Edit Selected": reassign every selected task and reset its status to "pending" (PUT /api/tasks with taskIds). */
export function BulkAssignForm({ taskIds, onDone, onClose }: { taskIds: string[]; onDone: () => void; onClose: () => void }) {
  const [assignedTo, setAssignedTo] = useState("");
  const [error, setError] = useState<string>();
  // the legacy form showed its own text, not the server's
  const assign = useTaskMutation((body: Record<string, unknown>) => http.put("/api/tasks", body), "User Reassigned Successfully");

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!assignedTo) {
      toast.error("Please select an assignee!");
      return setError("Please select an assignee!");
    }
    try {
      await assign.mutateAsync({ taskIds, assignedTo, taskStatus: "pending" });
      onDone();
      onClose();
    } catch {
      // server message already shown (ledger #45)
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <AssigneeSelect
        value={assignedTo}
        onChange={(value) => {
          setAssignedTo(value);
          setError(undefined);
        }}
        error={error}
      />
      <Actions submitting={assign.isPending} onCancel={onClose} />
    </form>
  );
}
