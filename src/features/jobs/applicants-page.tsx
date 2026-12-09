"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { parseAsInteger, parseAsString, useQueryStates } from "nuqs";
import { ArrowLeft, Eye, FilterX } from "lucide-react";

import { DEFAULT_PAGE_SIZE } from "@/components/table/page-sizes";
import { SearchableSelect } from "@/components/filters/searchable-select";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/dates";
import { useResourceDoc, useResourcePage } from "@/features/resources/use-resource";
import { Button } from "@/ui/button";
import { DataTable, type TableColumn } from "@/ui/data-table";
import { Page } from "@/ui/page";
import { ApplicationDialog } from "./application-dialog";
import { jobApplicationStatuses, statusDot, type Job, type JobApplication } from "./lib";

/*
 * Admin: the candidates for ONE job, reached from that job's Application
 * Count. The `job` filter is applied by the API, so this page can never show
 * another posting's applicants, whatever is typed in the search box.
 *
 * Search, status, page and sort live in the URL (nuqs), so a filtered view of
 * a shortlist can be shared and survives a reload.
 */

const LIST = "/api/job-applications";

export function StatusBadge({ value }: { value?: string }) {
  const dot = statusDot(value);
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <span className={cn("size-1.5 rounded-full", dot)} aria-hidden="true" />
      {value ?? "Applied"}
    </span>
  );
}

export function ApplicantsPage({ jobId }: { jobId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState<JobApplication | null>(null);

  const { data: job } = useResourceDoc<Job>("/api/jobs", jobId);
  // this job's own list; the filter, the badges and the dialog all follow it
  const statuses = jobApplicationStatuses(job);
  const statusChoices = statuses.map((value) => ({ value, label: value }));

  const [filters, setFilters] = useQueryStates({
    status: parseAsString.withDefault(""),
    q: parseAsString.withDefault(""),
    sort: parseAsString.withDefault(""),
    page: parseAsInteger.withDefault(1),
    size: parseAsInteger.withDefault(DEFAULT_PAGE_SIZE),
  });

  const endpoint = useMemo(() => {
    const params = new URLSearchParams({ job: jobId, page: String(filters.page), limit: String(filters.size) });
    if (filters.q) params.set("q", filters.q);
    if (filters.status) params.set("status", filters.status);
    if (filters.sort) params.set("sort", filters.sort);
    return `${LIST}?${params}`;
  }, [filters, jobId]);

  const { data: page, isLoading } = useResourcePage<JobApplication>(endpoint);
  const rows = page?.rows ?? [];
  const total = page?.total ?? 0;

  const hasFilters = Boolean(filters.q || filters.status);
  const clearFilters = () => void setFilters({ q: null, status: null, page: null });

  const columns: TableColumn<JobApplication>[] = [
    { id: "fullName", header: "Candidate", value: (row) => row.fullName, sortable: true },
    { id: "phone", header: "Phone", value: (row) => row.phone },
    { id: "createdAt", header: "Applied On", value: (row) => formatDateTime(row.createdAt), sortable: true },
    { id: "status", header: "Status", value: (row) => row.status, cell: (row) => <StatusBadge value={row.status} />, sortable: true },
  ];

  return (
    <Page
      title={job?.role ? `Applicants — ${job.role}` : "Applicants"}
      description="Recruitment"
      actions={
        <Button type="button" variant="outline" onClick={() => router.push("/jobs")}>
          <ArrowLeft size={15} /> Back to Job Postings
        </Button>
      }
    >
      <p className="-mt-2 text-xs text-muted">
        {isLoading ? "Loading…" : `${total} applicant${total === 1 ? "" : "s"}${hasFilters ? " match your filters" : ""}`}
      </p>

      <DataTable
        rows={rows}
        columns={columns}
        rowKey={(row) => row._id}
        isLoading={isLoading}
        server={{ total }}
        searchPlaceholder="Search name, phone, email or skills"
        toolbar={
          <>
            <SearchableSelect
              aria-label="Filter by status"
              placeholder="All statuses"
              options={statusChoices}
              value={filters.status}
              onValueChange={(value) => void setFilters({ status: value || null, page: null })}
            />
            <Button onClick={clearFilters} disabled={!hasFilters}>
              <FilterX size={14} />
              Clear Filters
            </Button>
          </>
        }
        actions={(row) => (
          <Button size="icon-sm" aria-label={`View ${row.fullName ?? "application"}`} title="View application" onClick={() => setOpen(row)}>
            <Eye size={14} />
          </Button>
        )}
      />

      <ApplicationDialog
        // the refreshed row, so a status change shows in the open dialog at once
        application={(open && rows.find((row) => row._id === open._id)) ?? open}
        jobId={jobId}
        statuses={statuses}
        listEndpoint={endpoint}
        open={open !== null}
        onOpenChange={(next) => !next && setOpen(null)}
      />
    </Page>
  );
}
