"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FilterX, Link2, Lock, LockOpen, Pencil, Plus, Trash2 } from "lucide-react";
import { parseAsString, useQueryStates } from "nuqs";
import { SearchableSelect } from "@/components/filters/searchable-select";

import { cn } from "@/lib/cn";
import { formatDateTime, toDateInput } from "@/lib/dates";
import { notify } from "@/lib/toast";
import { ResourceForm } from "@/features/resources/resource-form";
import { legacyDeleteConfirm, type FormValues } from "@/features/resources/types";
import { useResourceList, useResourceMutations, useServerList } from "@/features/resources/use-resource";
import { Button } from "@/ui/button";
import { Confirm } from "@/ui/confirm";
import { useCan } from "@/features/rbac/use-permissions";
import { DataTable, type TableColumn } from "@/ui/data-table";
import { Dialog } from "@/ui/dialog";
import { Select } from "@/ui/form-controls";
import { Page } from "@/ui/page";
import { jobFields } from "./fields";
import { EMPLOYMENT_TYPES } from "./schemas";
import { applyUrl, refId, refName, type Job } from "./lib";

/*
 * Admin: every job posting.
 *
 * Add and Update Job open in a dialog on this screen, as every other CRUD
 * screen in the app does (src/features/resources/resource-page.tsx). The form
 * itself is the shared ResourceForm built from `jobFields`, so the rules and
 * the controls are the same ones everywhere else.
 *
 * The row carries the whole job document — GET /api/jobs applies no projection
 * — so Edit fills the form from the row it was opened on and needs no second
 * request. (That also means no field can arrive empty and be saved back blank.)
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

/** Job → form values. A populated department ref reads as its id. */
function formValues(record: Job | null): FormValues {
  return {
    role: record?.role ?? "",
    department: refId(record?.department),
    employmentType: record?.employmentType ?? "Full Time",
    experience: record?.experience ?? "",
    location: record?.location ?? "",
    deadline: toDateInput(record?.deadline ?? null),
    status: record?.status ?? "open",
    description: record?.description ?? "",
    requirements: record?.requirements ?? "",
    image: record?.image ? [record.image] : [],
  };
}

export function JobsPage() {
  const router = useRouter();
  const canCreate = useCan("RC-JOB", "create");
  const canEdit = useCan("RC-JOB", "edit");
  const canDelete = useCan("RC-JOB", "delete");
  const canSeeApplicants = useCan("RC-CAN", "view");
  /* Status / Department / Type filters, inline on the search row; in the URL like the table's own */
  const [filters, setFilters] = useQueryStates({
    status: parseAsString.withDefault(""),
    department: parseAsString.withDefault(""),
    type: parseAsString.withDefault(""),
    page: parseAsString,
    q: parseAsString,
  });
  const { data: departments = [] } = useResourceList("/api/departments");
  const departmentOptions = departments.map((doc) => ({ value: String(doc._id), label: String(doc.name ?? doc._id) }));
  const setFilter = (key: "status" | "department" | "type") => (value: string) => void setFilters({ [key]: value || null, page: null });
  const hasFilters = Boolean(filters.status || filters.department || filters.type || filters.q);
  const clearFilters = () => void setFilters({ status: null, department: null, type: null, q: null, page: null });
  const { rows, total, isLoading } = useServerList<Job>(ENDPOINT, true, {
    status: filters.status,
    department: filters.department,
    type: filters.type,
  });
  const { create, update, remove } = useResourceMutations(ENDPOINT);
  // reset on every Add, so Add after Edit always creates (ledger #37)
  const [modal, setModal] = useState<{ open: boolean; record: Job | null }>({ open: false, record: null });

  const close = () => setModal((state) => ({ ...state, open: false }));

  const submit = async (formValues: FormValues) => {
    // the upload field holds a list; a job keeps one image, and "" removes it
    const image = Array.isArray(formValues.image) ? (formValues.image[0] ?? "") : (formValues.image ?? "");
    const values = { ...formValues, image };
    const record = modal.record;
    if (record) await update.mutateAsync({ ...values, _id: record._id });
    else await create.mutateAsync(values);
    close();
  };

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
    {
      id: "status",
      header: "Status",
      value: (row) => row.status,
      /*
       * Changed right here by an RC-JOB:edit holder: the same save as the
       * Close / Reopen button (role travels with it, as the route requires).
       * Closed stops the application link; applicants already in are kept.
       */
      cell: (row) =>
        canEdit ? (
          <Select
            id={`job-status-${row._id}`}
            value={row.status === "closed" ? "closed" : "open"}
            options={[
              { value: "open", label: "Open" },
              { value: "closed", label: "Closed" },
            ]}
            disabled={update.isPending}
            className="min-h-8 w-32 text-xs"
            onValueChange={(next) => {
              if (!next || next === (row.status === "closed" ? "closed" : "open")) return;
              update.mutate({ _id: row._id, role: row.role, status: next });
            }}
          />
        ) : (
          <StatusBadge value={row.status} />
        ),
      sortable: true,
    },
    {
      id: "applicationCount",
      header: "Applications",
      value: (row) => row.applicationCount ?? 0,
      cell: (row) =>
        !canSeeApplicants ? (
          row.applicationCount ?? 0
        ) : (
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
        canCreate && (
          <Button variant="primary" onClick={() => setModal({ open: true, record: null })}>
            <Plus size={15} />
            Add Job
          </Button>
        )
      }
    >
      <DataTable
        rows={rows}
        columns={columns}
        rowKey={(row) => row._id}
        isLoading={isLoading}
        server={{ total }}
        toolbar={
          <>
            <SearchableSelect
              id="jobs-filter-status"
              aria-label="Filter by status"
              className="sm:w-36"
              options={[
                { value: "open", label: "Open" },
                { value: "closed", label: "Closed" },
              ]}
              value={filters.status}
              onValueChange={setFilter("status")}
              allLabel="All statuses"
              placeholder="All statuses"
              searchPlaceholder="Search status"
            />
            <SearchableSelect
              id="jobs-filter-department"
              aria-label="Filter by department"
              className="sm:w-48"
              options={departmentOptions}
              value={filters.department}
              onValueChange={setFilter("department")}
              allLabel="All departments"
              placeholder="All departments"
              searchPlaceholder="Search departments"
              emptyText="No departments found"
            />
            <SearchableSelect
              id="jobs-filter-type"
              aria-label="Filter by type"
              className="sm:w-40"
              options={EMPLOYMENT_TYPES.map((value) => ({ value, label: value }))}
              value={filters.type}
              onValueChange={setFilter("type")}
              allLabel="All types"
              placeholder="All types"
              searchPlaceholder="Search type"
            />
            <Button onClick={clearFilters} disabled={!hasFilters}>
              <FilterX size={14} />
              Clear Filters
            </Button>
          </>
        }
        actions={(row) => (
          <>
            {canEdit && (
              <Button size="icon-sm" aria-label="Edit" title="Edit" onClick={() => setModal({ open: true, record: row })}>
                <Pencil size={14} />
              </Button>
            )}
            <Button
              size="icon-sm"
              aria-label="Copy application link"
              title="Copy application link"
              disabled={row.status === "closed"}
              onClick={() => void copyLink(row)}
            >
              <Link2 size={14} />
            </Button>
            {canEdit && (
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
            )}
            {canDelete && (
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
            )}
          </>
        )}
      />

      <Dialog
        open={modal.open}
        onOpenChange={(open) => (open ? null : close())}
        title={modal.record ? "Update Job" : "Add Job"}
        size="xl"
      >
        {modal.open && (
          <ResourceForm
            // remount per record so the form never keeps the previous values
            key={modal.record?._id ?? "new"}
            fields={jobFields}
            initialValues={formValues(modal.record)}
            submitting={create.isPending || update.isPending}
            onSubmit={submit}
            onCancel={close}
            submitLabel={modal.record ? "Update Job" : "Create Job"}
          />
        )}
      </Dialog>
    </Page>
  );
}
