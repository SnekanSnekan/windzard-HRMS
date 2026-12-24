"use client";

import type { ReactNode } from "react";

import { ApprovalBulkActions as SharedBulk, ApprovalSelect as SharedSelect, type ApprovalTarget } from "@/features/resources/approval-controls";

/** Leave requests store the decision in `approvalStatus`; deciding is LV-REQ:approve. */
const LEAVE: ApprovalTarget = { endpoint: "/api/leave-requests", module: "LV-REQ", field: "approvalStatus", noun: "leave request" };

/** Approval Status straight from the Leave Requests table (see approval-controls.tsx). */
export function ApprovalSelect({ id, value, fallback }: { id: string; value?: string; fallback: ReactNode }) {
  return <SharedSelect target={LEAVE} id={id} value={value} fallback={fallback} />;
}

/** "Approve Selected" / "Not Approve Selected" for the ticked Leave Requests rows. */
export function ApprovalBulkActions({ ids, clear }: { ids: string[]; clear: () => void }) {
  return <SharedBulk target={LEAVE} ids={ids} clear={clear} />;
}
