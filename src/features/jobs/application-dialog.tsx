"use client";

import type { ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { FileText } from "lucide-react";

import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/dates";
import { http } from "@/lib/http";
import { notify } from "@/lib/toast";
import { resourceKey } from "@/features/resources/use-resource";
import { Button } from "@/ui/button";
import { Dialog } from "@/ui/dialog";
import { isRealFile, useFilePreview } from "@/ui/file-dialog";
import { APPLICATION_DOT, type JobApplication } from "./lib";
import { APPLICATION_STATUSES, type ApplicationStatus } from "./schemas";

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
  /** the list query to refresh once a status changes */
  listEndpoint: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function ApplicationDialog({ application, listEndpoint, open, onOpenChange }: Props) {
  const queryClient = useQueryClient();
  const preview = useFilePreview();

  const setStatus = useMutation({
    mutationFn: (status: ApplicationStatus) => http.put(`/api/job-applications/${application?._id}`, { status }),
    onSuccess: (response: { message?: string }) => {
      notify.success(response.message);
      return queryClient.invalidateQueries({ queryKey: resourceKey(listEndpoint) });
    },
    onError: notify.error,
  });

  if (!application) return null;

  const current = (application.status ?? "Applied") as ApplicationStatus;
  const resume = application.resume;

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={application.fullName ?? "Application"} description={application.phone} size="lg">
      <div className="flex flex-col gap-5">
        <div>
          <p className="text-[11px] uppercase tracking-[0.06em] text-muted">Status</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {APPLICATION_STATUSES.map((status) => (
              <Button
                key={status}
                size="sm"
                variant={status === current ? "primary" : "outline"}
                loading={setStatus.isPending && setStatus.variables === status}
                disabled={setStatus.isPending}
                aria-pressed={status === current}
                onClick={() => status !== current && setStatus.mutate(status)}
              >
                <span className={cn("size-1.5 rounded-full", status === current ? "bg-white" : APPLICATION_DOT[status])} aria-hidden="true" />
                {status}
              </Button>
            ))}
          </div>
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
