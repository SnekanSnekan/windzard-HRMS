"use client";

import type { ReactNode } from "react";
import { Check, X } from "lucide-react";

import type { ModuleKey } from "@/lib/rbac/catalogue";
import { useResourceMutations } from "@/features/resources/use-resource";
import { useSession } from "@/features/resources/use-session";
import { Button } from "@/ui/button";
import { Confirm } from "@/ui/confirm";
import { Select } from "@/ui/form-controls";

/**
 * Deciding a request straight from its table: a status dropdown per row and
 * "Approve / Not Approve Selected" for ticked rows. Shared by Leave Requests
 * and Payslip Requests, which store the decision the same way ("yes" / "no",
 * anything else is In Processing) under different field names.
 *
 * Only a `<module>:approve` holder gets the controls. The save is a partial
 * PUT of the status and the approver only, which the shared route lets an
 * approver send (`owner.approvalFields`), and the decider is stamped as
 * Approved By exactly as the edit forms do.
 */
export type ApprovalTarget = {
  /** API collection, e.g. "/api/leave-requests" */
  endpoint: string;
  /** RBAC module whose `approve` permission decides, e.g. "LV-REQ" */
  module: ModuleKey;
  /** the stored status field, e.g. "approvalStatus" or "status" */
  field: string;
  /** singular noun for messages, e.g. "leave request" */
  noun: string;
};

const OPTIONS = [
  { value: "inprocessing", label: "In Processing" },
  { value: "yes", label: "Approved" },
  { value: "no", label: "Not Approved" },
];

/** Stored "yes" / "no"; anything else (empty, "inprocessing", "nil") reads as In Processing. */
const shown = (value?: string) => (value === "yes" || value === "no" ? value : "inprocessing");

export function ApprovalSelect({
  target,
  id,
  value,
  fallback,
}: {
  target: ApprovalTarget;
  id: string;
  value?: string;
  fallback: ReactNode;
}) {
  const session = useSession();
  const { update } = useResourceMutations(target.endpoint);
  if (!session.can(target.module, "approve")) return <>{fallback}</>;

  const current = shown(value);
  return (
    <Select
      id={`approval-${id}`}
      value={current}
      options={OPTIONS}
      disabled={update.isPending}
      className="min-h-8 w-40 text-xs"
      onValueChange={(next) => {
        if (!next || next === current) return;
        update.mutate({ _id: id, [target.field]: next, approvedBy: session.user._id });
      }}
    />
  );
}

export function ApprovalBulkActions({ target, ids, clear }: { target: ApprovalTarget; ids: string[]; clear: () => void }) {
  const session = useSession();
  const { updateMany } = useResourceMutations(target.endpoint);
  const nouns = `${target.noun}${ids.length === 1 ? "" : "s"}`;
  const decide = async (status: "yes" | "no") => {
    const label = status === "yes" ? "approved" : "marked Not Approved";
    await updateMany.mutateAsync({
      bodies: ids.map((_id) => ({ _id, [target.field]: status, approvedBy: session.user._id })),
      message: `${ids.length} ${nouns} ${label}`,
    });
    clear();
  };
  const count = ` (${ids.length})`;
  return (
    <>
      <Confirm title={`Approve ${ids.length} selected ${nouns}?`} okText="OK" cancelText="Cancel" onConfirm={() => decide("yes")}>
        <Button variant="dark" disabled={updateMany.isPending}>
          <Check size={15} />
          Approve Selected{count}
        </Button>
      </Confirm>
      <Confirm
        title={`Mark ${ids.length} selected ${nouns} Not Approved?`}
        okText="OK"
        cancelText="Cancel"
        onConfirm={() => decide("no")}
      >
        <Button variant="danger" disabled={updateMany.isPending}>
          <X size={15} />
          Not Approve Selected{count}
        </Button>
      </Confirm>
    </>
  );
}
