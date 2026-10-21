"use client";

import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";

import { resourceKey, useResourceDoc, useResourceMutations } from "@/features/resources/use-resource";
import { Button } from "@/ui/button";
import { Page } from "@/ui/page";
import { EmployeeLetterForm } from "./employee-letter-form";
import type { EmployeeLetter } from "./lib";

const ENDPOINT = "/api/employee-letters";

/**
 * Add / Edit Employee Letter as a full page, the same shape as Add Internship
 * and Add User (title row with a Back button, then the stepper form). It used to
 * be a modal.
 *
 * The form, its steps, fields and validation are untouched; only where it is
 * mounted changed. One record is fetched by id rather than the whole list.
 */
export function EmployeeLetterEditorPage({ id }: { id?: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: record, isLoading, isError } = useResourceDoc<EmployeeLetter>(ENDPOINT, id);
  const { create, update } = useResourceMutations(ENDPOINT);

  const back = () => router.push("/employee-letters");

  const submit = async (body: Record<string, unknown>) => {
    if (id) await update.mutateAsync({ ...body, _id: id });
    else await create.mutateAsync(body);
    await queryClient.invalidateQueries({ queryKey: resourceKey(ENDPOINT) });
    back();
  };

  return (
    <Page
      title={id ? "Update Employee Letter" : "Create Employee Letter"}
      actions={
        <Button type="button" variant="outline" onClick={back}>
          <ArrowLeft size={15} /> Back to Employee Letters
        </Button>
      }
      className="min-w-0"
    >
      {id && isLoading ? (
        <p className="text-sm text-muted">Loading employee letter…</p>
      ) : id && (isError || !record) ? (
        <p role="alert" className="text-sm text-muted">
          Employee letter not found or unable to load it.
        </p>
      ) : (
        <EmployeeLetterForm
          key={id ?? "new"}
          record={record ?? null}
          submitting={create.isPending || update.isPending}
          onSubmit={submit}
          onCancel={back}
        />
      )}
    </Page>
  );
}
