"use client";

import { useMemo, useState } from "react";
import { ExternalLink } from "lucide-react";

import { formatMonth } from "@/lib/dates";
import { cn } from "@/lib/cn";
import { withoutPlaceholder } from "@/lib/display";
import { ResourcePage } from "@/features/resources/resource-page";
import { useCan } from "@/features/rbac/use-permissions";
import { canDeleteRequest } from "@/features/resources/request-status";
import { ApprovalBulkActions, ApprovalSelect, type ApprovalTarget } from "@/features/resources/approval-controls";
import { str, type ResourceConfig, type Session } from "@/features/resources/types";
import { Button } from "@/ui/button";
import { compact, formatDayMonthYear, refId, toMonthInput } from "./format";
import { DEFAULT_STATUS, STATUS_CHOICES, nextApprover, nextStatus, statusHidden } from "./request-status";
import { PayslipViewDialog } from "./payslip-view-dialog";
import type { Doc } from "@/features/resources/use-resource";
import type { Payslip, PayslipRequest } from "./types";

const ENDPOINT = "/api/payslip-requests";

/** Deciding from the table, as on Leave Requests: the decision is `status`, gated by PY-REQ:approve. */
const APPROVAL: ApprovalTarget = { endpoint: ENDPOINT, module: "PY-REQ", field: "status", noun: "payslip request" };

/** " Status" badge (legacy antd Badge): yes → Approved, no → Not Approved, else In Processing */
function StatusBadge({ status }: { status?: string }) {
  const [text, dot] =
    status === "yes" ? ["Approved", "bg-[#52c41a]"] : status === "no" ? ["Not Approved", "bg-[#ff4d4f]"] : ["In Processing", "bg-[#1677ff]"];
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <span aria-hidden="true" className={cn("size-1.5 rounded-full", dot)} />
      {text || "Nil"}
    </span>
  );
}

/** View: enabled for approved requests, disabled for "no", absent otherwise (legacy). */
function ViewPayslipButton({ row }: { row: PayslipRequest }) {
  const [open, setOpen] = useState(false);
  if (row.status !== "yes" && row.status !== "no") return null;
  return (
    <>
      <Button size="icon-sm" aria-label="View" title="View" disabled={row.status === "no"} onClick={() => setOpen(true)}>
        <ExternalLink size={14} />
      </Button>
      {row.status === "yes" && (
        <PayslipViewDialog open={open} onOpenChange={setOpen} employee={row.requestedBy} payslip={row.payslip} />
      )}
    </>
  );
}

const userEmail = (doc: Doc) => (typeof doc.email === "string" ? doc.email : "");

/**
 * /payslip-requests ("Requests" with PY-REQ:view, "Payslip Request" for the
 * self-service SS-PSL scope). Deciding a request — picking the approver, the
 * payslip, remarks and the status — is PY-REQ:approve; everyone else sets only
 * the month. Strings verbatim from
 * payslip-requests/page.js and PayslipRequestForm.js (ICPR).
 */
export function payslipRequestsConfig(allRows: boolean): ResourceConfig<PayslipRequest> {
  const deciderOnly = (_values: unknown, session: Session) => !session.can("PY-REQ", "approve");
  return {
    endpoint: ENDPOINT,
    module: "PY-REQ",
    title: allRows ? "Requests" : "Payslip Request",
    description: "Payslips",
    addLabel: "Add Request",
    modalTitle: { create: "Create Request", update: "Update Request" },
    modalSize: "lg",
    /*
     * The collection GET now scopes an employee to their own rows server-side,
     * so both roles read the same endpoint; the per-user path stays for callers
     * that still use it.
     */
    server: true,
    /*
     * An employee may now withdraw their own request, so the button is no
     * longer admin-only — but per-row, because they may do it only while the
     * request is still In Processing. The server enforces the identical rule
     * (src/server/crud/resource-route.ts), so this only hides a button that
     * would be refused anyway.
     */
    can: (session) => ({
      create: session.canAny(["PY-REQ:create", "SS-PSL:create"]),
      update: session.canAny(["PY-REQ:edit", "PY-REQ:approve", "SS-PSL:edit"]),
      delete: session.canAny(["PY-REQ:delete", "SS-PSL:delete"]),
    }),
    canDeleteRow: (row, session) =>
      canDeleteRequest({ ownerId: row.requestedBy, status: row.status }, { userId: session.user._id, isAdmin: session.can("PY-REQ", "delete") }),
    columns: [
      { id: "requestedBy", header: "Requested User", value: (row) => row.requestedBy?.email, sortable: true },
      { id: "payslipPeriod", header: "Period", value: (row) => formatDayMonthYear(row.payslipPeriod) },
      { id: "remarks", header: "Remarks", value: (row) => withoutPlaceholder(row.remarks) },
      { id: "approvedBy", header: " Approved By", value: (row) => row.approvedBy?.firstName },
      {
        id: "status",
        header: " Status",
        value: (row) => (row.status === "yes" ? "Approved" : row.status === "no" ? "Not Approved" : "In Processing"),
        // the approver changes it right here (Requests screen); others see the badge
        cell: (row) =>
          allRows ? (
            <ApprovalSelect target={APPROVAL} id={row._id} value={row.status} fallback={<StatusBadge status={row.status} />} />
          ) : (
            <StatusBadge status={row.status} />
          ),
      },
    ],
    rowActions: (row) => <ViewPayslipButton row={row} />,
    // tick rows and decide them together (Requests screen, approvers only)
    canSelect: (session) => allRows && session.can("PY-REQ", "approve"),
    bulkActions: (selected, _session, clear) => (
      <ApprovalBulkActions target={APPROVAL} ids={selected.map((row) => row._id)} clear={clear} />
    ),
    fields: [
      { name: "payslipPeriod", label: "Payslip Month", kind: "month" },
      {
        name: "approvedBy",
        label: "Approved By",
        kind: "select",
        placeholder: "Select a User",
        span: 6,
        hidden: deciderOnly,
        hint: "Left empty, it is you when you approve or reject",
        options: { endpoint: "/api/users/allusers", value: (doc) => doc._id, label: userEmail, fields: ["_id", "email", "firstName", "lastName"] },
      },
      {
        name: "payslip",
        label: "Payslips",
        kind: "select",
        placeholder: "Select a Playslip",
        span: 6,
        hidden: deciderOnly,
        options: {
          endpoint: "/api/payslips",
          value: (doc) => doc._id,
          label: (doc) => {
            const payslip = doc as Payslip;
            return ` ${payslip.user?.email}-${formatMonth(payslip.payslipDateAndTime)}`;
          },
        },
      },
      /* Status: deciders only (PY-REQ:approve), edit-only, and the rule for it is in ./request-status */
      {
        name: "status",
        label: "Status",
        kind: "select",
        span: 6,
        placeholder: "Select a Status",
        choices: STATUS_CHOICES,
        hidden: (values, session) => statusHidden(values.status, session.can("PY-REQ", "approve")),
      },
      {
        name: "remarks",
        label: "Remarks",
        kind: "notes",
        multiline: true,
        rows: 3,
        placeholder: "Input your Description Here",
        hidden: deciderOnly,
      },
    ],
    toFormValues: (record) => ({
      payslipPeriod: toMonthInput(record.payslipPeriod),
      approvedBy: refId(record.approvedBy),
      payslip: refId(record.payslip),
      // the model's own default, so a legacy row with no status still shows one
      status: record.status || DEFAULT_STATUS,
      remarks: withoutPlaceholder(record.remarks) ?? "",
    }),
    /*
     * PayslipRequestForm.js:89-152. Create: requestedBy = current user. Update:
     * approvedBy is sent only when an approver is picked, and picking one sets
     * status "yes". Employees never send approver, payslip or remarks; on update
     * the request keeps its payslip.
     */
    toPayload: (values, record, session) => {
      const picked = str(values.approvedBy);
      const approverChanged = Boolean(picked) && picked !== refId(record?.approvedBy);

      const common = {
        payslipPeriod: str(values.payslipPeriod) || undefined,
        payslip: session.can("PY-REQ", "approve") ? str(values.payslip) || undefined : refId(record?.payslip) || undefined,
        // untouched on create → the schema default "nil"
        remarks: session.can("PY-REQ", "approve") ? (record ? str(values.remarks) : str(values.remarks) || undefined) : undefined,
      };
      if (!record) {
        return compact({ ...common, requestedBy: session.user?._id, approvedBy: picked || undefined });
      }
      const status = nextStatus(str(values.status), record?.status, approverChanged);
      return compact({
        ...common,
        approvedBy: nextApprover({
          picked,
          stored: refId(record?.approvedBy),
          status,
          isDecider: session.can("PY-REQ", "approve"),
          me: session.user?._id,
        }),
        status,
      });
    },
  };
}

export function PayslipRequestsScreen() {
  const allRows = useCan("PY-REQ", "view");
  const config = useMemo(() => payslipRequestsConfig(allRows), [allRows]);
  return <ResourcePage config={config} />;
}

