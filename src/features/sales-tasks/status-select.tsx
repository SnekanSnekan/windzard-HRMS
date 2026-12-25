"use client";

import type { ReactNode } from "react";

import { useResourceList, useResourceMutations } from "@/features/resources/use-resource";
import { useSession } from "@/features/resources/use-session";
import { QuickAddSelect } from "@/features/master-data/quick-add";

const refId = (value: unknown) =>
  value && typeof value === "object" && "_id" in value ? String((value as { _id: unknown })._id ?? "") : typeof value === "string" ? value : "";

/**
 * Status straight from the Sales Tasks table, like Approval Status on Leave
 * Requests and Status on Tasks. The save is a partial PUT of `salesStatus`
 * only — the same field the edit form's Status box writes.
 *
 * Who gets the dropdown follows who may edit the task: SL-TSK:edit on any
 * task, SS-SLS:edit on a task assigned to them. Everyone else sees `fallback`.
 * The server applies the same rule (owner.field "assignedTo"), so this only
 * decides what is shown.
 */
export function SalesStatusSelect({
  id,
  status,
  assignedTo,
  fallback,
}: {
  id: string;
  status: unknown;
  assignedTo: unknown;
  fallback: ReactNode;
}) {
  const session = useSession();
  const mayEdit = session.can("SL-TSK", "edit") || (session.can("SS-SLS", "edit") && refId(assignedTo) === session.user?._id);
  const { data: statuses = [] } = useResourceList("/api/sales-tasks/status", mayEdit);
  const { update } = useResourceMutations("/api/sales-tasks");
  if (!mayEdit) return <>{fallback}</>;

  const current = refId(status);
  const options = statuses.map((doc) => ({ value: String(doc._id), label: String(doc.name ?? "") }));
  return (
    // "Add status" creates it in the Sales Status list and sets it on this task
    <QuickAddSelect
      kind="salesStatus"
      id={`sales-status-${id}`}
      value={current}
      options={options}
      placeholder="Select a Status"
      disabled={update.isPending}
      className="min-h-8 w-44 text-xs"
      onValueChange={(next) => {
        if (!next || next === current) return;
        update.mutate({ _id: id, salesStatus: next });
      }}
    />
  );
}
