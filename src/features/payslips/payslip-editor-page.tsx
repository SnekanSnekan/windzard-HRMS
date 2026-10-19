
"use client";

import { useParams, useRouter } from "next/navigation";
import {
  useResourceDoc,
  useResourceMutations,
} from "@/features/resources/use-resource";
import { Button } from "@/ui/button";
import { Page } from "@/ui/page";
import { PayslipForm } from "./payslip-form";
import type { Payslip } from "./types";

const ENDPOINT = "/api/payslips";

export function PayslipEditorPage({
  mode,
}: {
  mode: "create" | "edit";
}) {
  const router = useRouter();
  const params = useParams();

  const id = typeof params.id === "string" ? params.id : "";

  // one request for the payslip being edited, instead of the whole list
  const { data: loaded, isLoading } = useResourceDoc<Payslip>(ENDPOINT, mode === "edit" ? id : undefined);

  const { create, update } =
    useResourceMutations(ENDPOINT);

  const record = mode === "edit" ? (loaded ?? null) : null;

  const submit = async (body: Record<string, unknown>) => {
    if (mode === "edit") {
      if (!record) return;

      await update.mutateAsync({
        ...body,
        _id: record._id,
      });
    } else {
      await create.mutateAsync(body);
    }

    router.push("/payslips");
  };

  return (
    <Page
      title={mode === "edit" ? "Update Payslip" : "Create Payslip"}
      description="Payslips"
      actions={
        <Button
          variant="outline"
          onClick={() => router.push("/payslips")}
        >
          Back to Payslips
        </Button>
      }
    >
      {mode === "edit" && isLoading ? (
        <p className="text-sm text-muted">Loading payslip…</p>
      ) : mode === "edit" && !record ? (
        <p role="alert" className="text-sm text-muted">
          Payslip not found.
        </p>
      ) : (
        <PayslipForm
          key={record?._id ?? "new"}
          record={record}
          submitting={create.isPending || update.isPending}
          onSubmit={submit}
          onCancel={() => router.push("/payslips")}
        />
      )}
      <div className="mb-5"></div>
    </Page>
  );
}
