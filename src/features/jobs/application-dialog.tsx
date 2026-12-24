"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, ArrowUpDown, FileText, GripVertical, Plus } from "lucide-react";

import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/dates";
import { http } from "@/lib/http";
import { notify } from "@/lib/toast";
import { resourceDocKey, resourceKey } from "@/features/resources/use-resource";
import { useCan } from "@/features/rbac/use-permissions";
import { Button } from "@/ui/button";
import { Dialog } from "@/ui/dialog";
import { isRealFile, useFilePreview } from "@/ui/file-dialog";
import { statusDot, type JobApplication } from "./lib";
import { applicationStatusesSchema, MAX_APPLICATION_STATUSES, type ApplicationStatus } from "./schemas";

/*
 * Admin: one candidate in full, with their resume and the status control.
 *
 * The resume opens in the shared file preview (src/ui/file-dialog) — the same
 * dialog the task and notice attachments use, so View and Download behave the
 * same here as everywhere else, including the fetch-then-save that a
 * cross-origin storage URL needs.
 */

function Detail({ label, children }: { label: string; children: ReactNode }) {
  if (children === null || children === undefined || children === "") return null;
  return (
    <div className="min-w-0">
      <dt className="text-[11px] uppercase tracking-[0.06em] text-muted">{label}</dt>
      <dd className="mt-0.5 whitespace-pre-wrap break-words text-[13px] text-ink">{children}</dd>
    </div>
  );
}

type Props = {
  application: JobApplication | null;
  jobId: string;
  /** the job's own statuses, in order */
  statuses: string[];
  /** the list query to refresh once a status changes */
  listEndpoint: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function ApplicationDialog({ application, jobId, statuses, listEndpoint, open, onOpenChange }: Props) {
  const queryClient = useQueryClient();
  const preview = useFilePreview();
  // moving a candidate is RC-CAN:edit; the job's own status list is RC-JOB:edit
  const canSetStatus = useCan("RC-CAN", "edit");
  const canEditStatuses = useCan("RC-JOB", "edit");

  const setStatus = useMutation({
    mutationFn: (status: ApplicationStatus) => http.put(`/api/job-applications/${application?._id}`, { status }),
    onSuccess: (response: { message?: string }) => {
      notify.success(response.message);
      return queryClient.invalidateQueries({
        queryKey: resourceKey(listEndpoint),
      });
    },
    onError: notify.error,
  });

  /*
   * A new status for this JOB, typed beside the existing ones. It joins the end
   * of the list and every applicant of the job can then be moved to it; this
   * applicant keeps their status until one is clicked.
   */
  const [draft, setDraft] = useState("");
  const [draftError, setDraftError] = useState<string>();
  // the job's statuses in the order being arranged; null while not reordering
  const [order, setOrder] = useState<string[] | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const saveStatuses = useMutation({
    mutationFn: (next: string[]) => http.put(`/api/jobs/${jobId}/statuses`, { statuses: next }),
    onSuccess: async (response: { message?: string }) => {
      notify.success(response.message);
      setDraft("");
      setOrder(null);
      await queryClient.invalidateQueries({
        queryKey: resourceDocKey("/api/jobs", jobId),
      });
    },
    onError: notify.error,
  });
  const addStatus = saveStatuses;
  const move = (from: number, to: number) =>
    setOrder((list) => {
      if (!list || to < 0 || to >= list.length || from === to) return list;
      const next = [...list];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
  const submitDraft = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = applicationStatusesSchema.safeParse({
      statuses: [...statuses, draft],
    });
    if (!parsed.success) return setDraftError(parsed.error.issues[0]?.message);
    addStatus.mutate(parsed.data.statuses);
  };

  if (!application) return null;

  const current: ApplicationStatus = application.status ?? "Applied";
  // a status removed from the job stays visible on the applicants who still hold it
  const allChoices = statuses.includes(current) ? statuses : [...statuses, current];
  // read-only: only the status the candidate holds
  const choices = canSetStatus ? allChoices : [current];
  const resume = application.resume;

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={application.fullName ?? "Application"} description={application.phone} size="lg">
      <div className="flex flex-col gap-5">
        <div>
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] uppercase tracking-[0.06em] text-muted">Status</p>
            {!order && canEditStatuses && statuses.length > 1 && (
              <Button size="sm" variant="ghost" onClick={() => setOrder([...statuses])}>
                <ArrowUpDown size={13} />
                Reorder
              </Button>
            )}
          </div>
          {order ? (
            <div className="mt-2">
              <p className="text-xs text-muted">Drag a status, or use the arrows, to set the order for this job.</p>
              <ol className="mt-2 flex flex-col gap-1.5">
                {order.map((status, index) => (
                  <li
                    key={status}
                    draggable
                    onDragStart={(event) => {
                      setDragIndex(index);
                      event.dataTransfer.effectAllowed = "move";
                    }}
                    onDragOver={(event) => {
                      event.preventDefault();
                      if (dragIndex === null || dragIndex === index) return;
                      move(dragIndex, index);
                      setDragIndex(index);
                    }}
                    onDragEnd={() => setDragIndex(null)}
                    className={cn(
                      "flex cursor-grab items-center gap-2 rounded-xl bg-surface py-1 pl-2 pr-1 text-[13px] text-ink ring-1 ring-line active:cursor-grabbing",
                      dragIndex === index && "opacity-50 ring-brand",
                    )}
                  >
                    <GripVertical size={14} className="shrink-0 text-subtle" aria-hidden="true" />
                    <span className="w-5 shrink-0 text-xs tabular-nums text-muted">{index + 1}.</span>
                    <span className={cn("size-1.5 shrink-0 rounded-full", statusDot(status))} aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate">{status}</span>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label={`Move ${status} up`}
                      disabled={index === 0}
                      onClick={() => move(index, index - 1)}
                    >
                      <ArrowUp size={14} />
                    </Button>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label={`Move ${status} down`}
                      disabled={index === order.length - 1}
                      onClick={() => move(index, index + 1)}
                    >
                      <ArrowDown size={14} />
                    </Button>
                  </li>
                ))}
              </ol>
              <div className="mt-3 flex justify-end gap-2">
                <Button size="sm" variant="outline" disabled={saveStatuses.isPending} onClick={() => setOrder(null)}>
                  Cancel
                </Button>
                <Button
                  size="sm"
                  variant="primary"
                  loading={saveStatuses.isPending}
                  disabled={order.every((status, index) => status === statuses[index])}
                  onClick={() => saveStatuses.mutate(order)}
                >
                  Save order
                </Button>
              </div>
            </div>
          ) : (
            <div className="mt-2 flex flex-wrap gap-2">
              {choices.map((status) => (
                <Button
                  key={status}
                  size="sm"
                  variant={status === current ? "primary" : "outline"}
                  loading={setStatus.isPending && setStatus.variables === status}
                  disabled={setStatus.isPending || !canSetStatus}
                  aria-pressed={status === current}
                  onClick={() => status !== current && setStatus.mutate(status)}
                >
                  <span className={cn("size-1.5 rounded-full", status === current ? "bg-white" : statusDot(status))} aria-hidden="true" />
                  {status}
                </Button>
              ))}
              {canEditStatuses && statuses.length < MAX_APPLICATION_STATUSES && (
                <form onSubmit={submitDraft} className="flex items-center gap-1">
                  <input
                    value={draft}
                    onChange={(event) => {
                      setDraft(event.target.value);
                      setDraftError(undefined);
                    }}
                    maxLength={40}
                    placeholder="Add a status"
                    aria-label="New status for this job"
                    aria-invalid={Boolean(draftError) || undefined}
                    aria-describedby={draftError ? "new-status-error" : undefined}
                    disabled={addStatus.isPending}
                    className="h-8 w-40 rounded-full bg-surface px-3 text-xs outline-none ring-1 ring-line placeholder:text-subtle focus:ring-2 focus:ring-brand-100 aria-invalid:ring-brand"
                  />
                  <Button
                    type="submit"
                    size="icon-sm"
                    variant="primary"
                    aria-label="Add status"
                    title="Add status"
                    loading={addStatus.isPending}
                  >
                    {!addStatus.isPending && <Plus size={14} />}
                  </Button>
                </form>
              )}
            </div>
          )}
          {!order && draftError && (
            <p id="new-status-error" className="mt-1.5 text-xs text-brand">
              {draftError}
            </p>
          )}
        </div>

        <div>
          <p className="text-[11px] uppercase tracking-[0.06em] text-muted">Resume</p>
          {isRealFile(resume) ? (
            <Button className="mt-2" variant="outline" onClick={() => preview.open(resume as string)}>
              <FileText size={15} />
              View / Download resume
            </Button>
          ) : (
            <p className="mt-1 text-[13px] text-muted">No resume was attached.</p>
          )}
        </div>

        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Detail label="Full Name">{application.fullName}</Detail>
          <Detail label="Phone">{application.phone}</Detail>
          <Detail label="Email">{application.email}</Detail>
          <Detail label="Qualification">{application.qualification}</Detail>
          <Detail label="Experience">{application.experience}</Detail>
          <Detail label="Location">{application.location}</Detail>
          <Detail label="Applied On">{formatDateTime(application.createdAt)}</Detail>
        </dl>

        <dl className="grid grid-cols-1 gap-4">
          <Detail label="Skills">{application.skills}</Detail>
          <Detail label="Additional Details">{application.additionalDetails}</Detail>
        </dl>
      </div>

      {preview.dialog}
    </Dialog>
  );
}
