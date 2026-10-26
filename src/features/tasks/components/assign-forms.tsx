"use client";

import { useState, type FormEvent } from "react";

import { toast } from "sonner";

import { http } from "@/lib/http";
import { useResourceList } from "@/features/resources/use-resource";
import { useSession } from "@/features/resources/use-session";
import { Button } from "@/ui/button";
import { FieldShell, FileField, Select, TextArea } from "@/ui/form-controls";
import { useTaskMutation } from "../api";
import { ResumeReview, type CandidateDraft } from "./resume-review";

/** POST /api/tasks/resume-extract, one entry per résumé. */
type ApiDraft = {
  key: string;
  filename: string;
  extracted: boolean;
  fields?: Record<string, string>;
  skills?: string[];
  filled?: string[];
  error?: string;
};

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

/** Résumé formats the extractor can read; anything else is uploaded without a draft. */
const RESUME_EXTENSIONS = ["pdf", "doc", "docx"];

const isResume = (key: string) => RESUME_EXTENSIONS.includes((key.split("?")[0].split(".").pop() ?? "").toLowerCase());

/**
 * Admin "Add Task".
 *
 * Résumés are uploaded to Supabase first (FileField returns storage keys), then
 * read by POST /api/tasks/resume-extract, which answers with the candidate
 * details found in each one. Those appear in an editable review step; what the
 * admin leaves in the fields is what POST /api/tasks saves, one task per
 * résumé. Nothing is saved until Submit.
 *
 * The storage keys are carried through untouched, so each task keeps pointing at
 * its own uploaded file.
 *
 * A résumé the parser could not read still gets a row, so the admin can type the
 * details rather than losing the upload — and a non-résumé attachment (an image,
 * say) is saved the legacy way, as a task with just the file.
 */
export function AddTaskForm({ onClose }: { onClose: () => void }) {
  const { user } = useSession();
  const [files, setFiles] = useState<string[]>([]);
  const [manualTask, setManualTask] = useState("");
  const [assignedTo, setAssignedTo] = useState("");
  const [error, setError] = useState<string>();
  const [drafts, setDrafts] = useState<CandidateDraft[]>([]);
  const [reading, setReading] = useState(false);
  const create = useTaskMutation((body: Record<string, unknown>) => http.post("/api/tasks", body));

  /*
   * Reads any newly added résumé and keeps the drafts in step with the file
   * list. Drafts already on screen are preserved by key, so re-reading never
   * discards a correction the admin has already typed, and removing a file
   * removes its card.
   */
  const syncDrafts = async (keys: string[]) => {
    const resumes = keys.filter(isResume);
    const known = new Map(drafts.map((draft) => [draft.files, draft]));
    const missing = resumes.filter((key) => !known.has(key));

    // drop cards whose file was removed, keeping the admin's edits on the rest
    const kept = resumes.filter((key) => known.has(key)).map((key) => known.get(key) as CandidateDraft);
    if (missing.length === 0) {
      setDrafts(kept);
      return;
    }

    setReading(true);
    try {
      const response = await http.post<{ drafts?: ApiDraft[] }>("/api/tasks/resume-extract", { keys: missing });
      const fresh = (response.data?.drafts ?? []).map((draft) => ({
        files: draft.key,
        filename: draft.filename,
        extracted: draft.extracted,
        error: draft.error,
        filled: draft.filled ?? [],
        fields: draft.fields ?? {},
      }));
      // original upload order
      const byKey = new Map([...kept, ...fresh].map((draft) => [draft.files, draft]));
      setDrafts(resumes.map((key) => byKey.get(key)).filter((draft): draft is CandidateDraft => Boolean(draft)));
    } catch {
      /*
       * Extraction is an assist, not a gate. If the endpoint fails the admin
       * still gets a card per résumé with empty fields and can type them, so
       * the upload is never wasted.
       */
      const blank = missing.map((key) => ({
        files: key,
        filename: key.split("/").pop()?.slice(37) ?? "",
        extracted: false,
        error: "Could not read this résumé automatically. Please enter the details.",
        filled: [],
        fields: {},
      }));
      setDrafts([...kept, ...blank]);
    } finally {
      setReading(false);
    }
  };

  const onFilesChange = (next: string[]) => {
    setFiles(next);
    void syncDrafts(next);
  };

  const editDraft = (index: number, key: string, value: string) =>
    setDrafts((current) =>
      current.map((draft, position) => (position === index ? { ...draft, fields: { ...draft.fields, [key]: value } } : draft))
    );

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!assignedTo) {
      toast.error("Please select an assignee!");
      return setError("Please select an assignee!");
    }
    try {
      /*
       * Reviewed résumés are sent as `candidates` so their details are saved on
       * the task. Anything else (a non-résumé attachment) keeps the legacy
       * `files` shape — one task per file — so no upload is dropped.
       */
      const reviewed = drafts.map((draft) => ({
        files: draft.files,
        ...Object.fromEntries(Object.entries(draft.fields).filter(([, value]) => value.trim() !== "")),
      }));
      const others = files.filter((key) => !drafts.some((draft) => draft.files === key));

      await create.mutateAsync({
        assignedTo,
        manualTask: manualTask || undefined,
        ...(reviewed.length > 0 ? { candidates: reviewed } : {}),
        ...(others.length > 0 ? { files: others } : {}),
      });
      onClose();
    } catch {
      // server message already shown (ledger #45)
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <FileField id="task-admin-files" value={files} onValueChange={onFilesChange} prompt="Click To Upload or Your Files Here" module="tasks" />

      <ResumeReview drafts={drafts} onChange={editDraft} loading={reading} />

      <FieldShell id="task-manual" label="Manual Task Addition">
        <TextArea id="task-manual" value={manualTask} onValueChange={setManualTask} rows={drafts.length > 0 ? 5 : 15} placeholder="Enter a description" />
      </FieldShell>
      <AssigneeSelect
        value={assignedTo}
        onChange={(value) => {
          setAssignedTo(value);
          setError(undefined);
        }}
        error={error}
      />
      <Actions submitting={create.isPending || reading} onCancel={onClose} />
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
