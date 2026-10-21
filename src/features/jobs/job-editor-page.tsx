"use client";

import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";

import { toDateInput } from "@/lib/dates";
import { resourceKey, useResourceDoc, useResourceMutations } from "@/features/resources/use-resource";
import { ResourceForm } from "@/features/resources/resource-form";
import type { FormValues } from "@/features/resources/types";
import { Button } from "@/ui/button";
import { Page } from "@/ui/page";
import { jobFields } from "./fields";
import { refId, refName, type Job } from "./lib";

const ENDPOINT = "/api/jobs";

/**
 * Add / Edit Job as a full page, the shape the Add User and Add Internship
 * screens set: a title row with a Back button, then the shared ResourceForm
 * built from `jobFields`.
 *
 * One record is fetched by id rather than the whole list.
 */
export function JobEditorPage({ id }: { id?: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: record, isLoading, isError } = useResourceDoc<Job>(ENDPOINT, id);
  const { create, update } = useResourceMutations(ENDPOINT);

  const back = () => router.push("/jobs");

  const initialValues: FormValues = {
    role: record?.role ?? "",
    // a populated ref comes back as an object; the select holds its id
    department: refId(record?.department),
    employmentType: record?.employmentType ?? "Full Time",
    experience: record?.experience ?? "",
    location: record?.location ?? "",
    deadline: toDateInput(record?.deadline ?? null),
    status: record?.status ?? "open",
    description: record?.description ?? "",
    requirements: record?.requirements ?? "",
  };

  const submit = async (values: FormValues) => {
    const body = { ...values };
    if (id) await update.mutateAsync({ ...body, _id: id });
    else await create.mutateAsync(body);
    await queryClient.invalidateQueries({ queryKey: resourceKey(ENDPOINT) });
    back();
  };

  return (
    <Page
      title={id ? "Update Job" : "Add Job"}
      description={id && record ? refName(record.department) || undefined : undefined}
      actions={
        <Button type="button" variant="outline" onClick={back}>
          <ArrowLeft size={15} /> Back to Job Postings
        </Button>
      }
      className="min-w-0"
    >
      {id && isLoading ? (
        <p className="text-sm text-muted">Loading job…</p>
      ) : id && (isError || !record) ? (
        <p role="alert" className="text-sm text-muted">
          Job not found or unable to load it.
        </p>
      ) : (
        <ResourceForm
          key={id ?? "new"}
          fields={jobFields}
          initialValues={initialValues}
          submitting={create.isPending || update.isPending}
          onSubmit={submit}
          onCancel={back}
          submitLabel={id ? "Update Job" : "Create Job"}
        />
      )}
    </Page>
  );
}
