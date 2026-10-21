"use client";

import { useRouter } from "next/navigation";
import { Link2, Lock, LockOpen, Pencil, Plus, Trash2 } from "lucide-react";

import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/dates";
import { notify } from "@/lib/toast";
import { legacyDeleteConfirm } from "@/features/resources/types";
import { useResourceMutations, useServerList } from "@/features/resources/use-resource";
import { Button } from "@/ui/button";
import { Confirm } from "@/ui/confirm";
import { DataTable, type TableColumn } from "@/ui/data-table";
import { Page } from "@/ui/page";
import { applyUrl, refName, type Job } from "./lib";

/*
 * Admin: every job posting.
 *
 * The Application Count is a link into that job's applicants, and it comes
 * from the list response itself (GET /api/jobs counts them), so the same
 * query invalidation that refreshes the table refreshes the count — it is
 * right again as soon as an application lands and the list is refetched.
 */

const ENDPOINT = "/api/jobs";

function StatusBadge({ value }: { value?: string }) {
  const closed = value === "closed";
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <span className={cn("size-1.5 rounded-full", closed ? "bg-subtle" : "bg-emerald-500")} aria-hidden="true" />
      {closed ? "Closed" : "Open"}
    </span>
  );
}

export function JobsPage() {
  const router = useRouter();
  const { rows, total, isLoading } = useServerList<Job>(ENDPOINT);
  const { update, remove } = useResourceMutations(ENDPOINT);

  const copyLink = async (job: Job) => {
    if (!job.publicId) return;
    const url = applyUrl(job.publicId);
    try {
      await navigator.clipboard.writeText(url);
      notify.success("Application link copied");
    } catch {
      // clipboard needs a secure context; showing the URL still lets it be copied
      notify.info(url);
    }
  };

  const columns: TableColumn<Job>[] = [
    { id: "role", header: "Job Role", value: (row) => row.role, sortable: true },
    { id: "department", header: "Department", value: (row) => refName(row.department) },
    { id: "location", header: "Location", value: (row) => row.location },
    { id: "employmentType", header: "Type", value: (row) => row.employmentType },
    { id: "status", header: "Status", value: (row) => row.status, cell: (row) => <StatusBadge value={row.status} />, sortable: true },
    {
      id: "applicationCount",
      header: "Applications",
      value: (row) => row.applicationCount ?? 0,
      cell: (row) => (
        <Button
          size="sm"
          variant="ghost"
          aria-label={`View ${row.applicationCount ?? 0} applicants for ${row.role ?? "this job"}`}
          onClick={() => router.push(`/jobs/${row._id}/applicants`)}
          className="px-2 font-semibold text-brand hover:bg-brand-50"
        >
          {row.applicationCount ?? 0}
        </Button>
      ),
    },
    { id: "deadline", header: "Deadline", value: (row) => (row.deadline ? formatDateTime(row.deadline) : "-") },
  ];

  return (
    <Page
      title="Job Postings"
      description="Recruitment"
      actions={
        <Button variant="primary" onClick={() => router.push("/jobs/new")}>
          <Plus size={15} />
          Add Job
        </Button>
      }
    >
      <DataTable
        rows={rows}
        columns={columns}
        rowKey={(row) => row._id}
        isLoading={isLoading}
        server={{ total }}
        actions={(row) => (
          <>
            <Button size="icon-sm" aria-label="Edit" title="Edit" onClick={() => router.push(`/jobs/${row._id}/edit`)}>
              <Pencil size={14} />
            </Button>
            <Button
              size="icon-sm"
              aria-label="Copy application link"
              title="Copy application link"
              disabled={row.status === "closed"}
              onClick={() => void copyLink(row)}
            >
              <Link2 size={14} />
            </Button>
            <Confirm
              title={row.status === "closed" ? "Reopen this job?" : "Close this job?"}
              description={
                row.status === "closed"
                  ? "The application link will start working again."
                  : "The application link stops working and no new applications are accepted. Applicants already received are kept."
              }
              okText={row.status === "closed" ? "Reopen" : "Close"}
              cancelText="Cancel"
              onConfirm={() => update.mutateAsync({ _id: row._id, role: row.role, status: row.status === "closed" ? "open" : "closed" })}
            >
              <Button
                size="icon-sm"
                aria-label={row.status === "closed" ? "Reopen job" : "Close job"}
                title={row.status === "closed" ? "Reopen job" : "Close job"}
              >
                {row.status === "closed" ? <LockOpen size={14} /> : <Lock size={14} />}
              </Button>
            </Confirm>
            <Confirm
              title={legacyDeleteConfirm.title}
              okText={legacyDeleteConfirm.okText}
              cancelText={legacyDeleteConfirm.cancelText}
              onConfirm={() => remove.mutateAsync(row._id)}
            >
              <Button size="icon-sm" variant="danger" aria-label="Delete" title="Delete">
                <Trash2 size={14} />
              </Button>
            </Confirm>
          </>
        )}
      />
    </Page>
  );
}
