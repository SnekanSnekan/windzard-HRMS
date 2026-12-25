/**
 * Leave requests (blueprint §9.3, module 7). Strings in quotes are carried
 * byte-for-byte from leave-requests/page.js and LeaveRequestForm.js (ICPR),
 * including "EndD ate" and the leading/trailing spaces in column titles.
 */
import { format, isValid, parseISO } from "date-fns";

import { cn } from "@/lib/cn";
import { withoutPlaceholder } from "@/lib/display";
import { canDeleteRequest } from "@/features/resources/request-status";
import { ApprovalBulkActions, ApprovalSelect } from "./approval-select";
import { HOW_MANY_DAYS, MANY_DAYS, ONE_DAY, howManyDaysOf, legacyEntries } from "./days";
import { str, type FormValues, type ResourceConfig } from "@/features/resources/types";
import type { Doc } from "@/features/resources/use-resource";

type Person = { _id: string; firstName?: string; lastName?: string; email?: string };

export type LeaveRequest = Doc & {
  requestedBy?: Person | null;
  approvedBy?: Person | null;
  startDate?: string | null;
  endDate?: string | null;
  reason?: string;
  approvalStatus?: string;
  approvalRemarks?: string;
};

const toDate = (value: unknown) => {
  if (typeof value !== "string" || !value) return null;
  const date = parseISO(value);
  return isValid(date) ? date : null;
};

/** helpers getDateMonthYearFormat: moment "DD - MMMM - YYYY"; a missing date shows "-" (ledger #44) */
const formatDayMonthYear = (value: unknown) => {
  const date = toDate(value);
  return date ? format(date, "dd - MMMM - yyyy") : "-";
};

/**
 * Value for the datetime-local inputs, in local time. (The legacy form sliced
 * the UTC ISO string, so every save shifted the dates by the UTC offset.)
 */
const toDateTimeInput = (value: unknown) => {
  const date = toDate(value);
  return date ? format(date, "yyyy-MM-dd'T'HH:mm") : "";
};

/** Badge: 'yes' → Approved, 'no' → Not Approved, anything else → In Processing */
function ApprovalBadge({ value }: { value?: string }) {
  const [label, dot] =
    value === "yes"
      ? ["Approved", "bg-emerald-500"]
      : value === "no"
        ? ["Not Approved", "bg-brand"]
        : ["In Processing", "animate-pulse bg-sky-500"];
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <span className={cn("size-1.5 rounded-full", dot)} aria-hidden="true" />
      {label}
    </span>
  );
}

const approvalLabel = (value?: string) => (value === "yes" ? "Approved" : value === "no" ? "Not Approved" : "In Processing");

/** Leaves out empty values, as the legacy form did for fields nobody touched */
const filled = (entries: [string, string][]) => Object.fromEntries(entries.filter(([, value]) => value !== ""));


/**
 * One config for both scopes. `allRows` = the caller holds LV-REQ:view (every
 * request, the "Leave Requests" screen); without it they see their own through
 * SS-LV ("Leave Request"). The title and the approver column follow the scope;
 * every button follows its own permission.
 */
export function leaveRequestsConfig(allRows: boolean): ResourceConfig<LeaveRequest> {
  return {
    endpoint: "/api/leave-requests",
    // Employees read their own requests: GET /api/leave-requests/{userId}
    /*
     * The collection GET now scopes an employee to their own rows server-side,
     * so both roles read the same endpoint; the per-user path stays for callers
     * that still use it.
     */
    server: true,
    /*
     * Approval Status is the one column the search box cannot reach: the
     * screen reads "Approved" while the record stores "yes", so the three
     * states are offered as a filter instead. The values are the stored ones,
     * because the route already reads `?status=` for the sidebar badge count;
     * this screen just gives a person the same handle.
     */
    selectFilters: [
      {
        /* the route already reads `?status=` here, via statusFilter("approvalStatus") */
        key: "status",
        label: "Approval Status",
        placeholder: "All",
        choices: [
          { value: "yes", label: "Approved" },
          { value: "no", label: "Not Approved" },
          { value: "inprocessing", label: "In Processing" },
        ],
      },
    ],
    title: allRows ? "Leave Requests" : "Leave Request",
    addLabel: "Add Leave Request",
    modalTitle: { create: "Create Leave Request", update: "Update Leave Request" },
    modalSize: "xl",
    columns: [
      { id: "requestedBy", header: "Requested User", value: (row) => row.requestedBy?.email },
      { id: "startDate", header: "Start Date ", value: (row) => formatDayMonthYear(row.startDate), className: "whitespace-nowrap" },
      { id: "endDate", header: "EndD ate", value: (row) => formatDayMonthYear(row.endDate), className: "whitespace-nowrap" },
      { id: "reason", header: "Reason", value: (row) => withoutPlaceholder(row.reason) },
      // nothing on file (or the model's stored "nil" default) shows the table's "-"
      // the all-requests screen shows the approver's email, the own-requests screen the first name
      {
        id: "approvedBy",
        header: " Approved By",
        value: (row) => (allRows ? row.approvedBy?.email : row.approvedBy?.firstName),
      },
      { id: "approvalRemarks", header: " Approval Remarks", value: (row) => withoutPlaceholder(row.approvalRemarks) },
      {
        id: "approvalStatus",
        header: "Approval Status",
        value: (row) => approvalLabel(row.approvalStatus),
        // the approver changes it right here; others see the badge
        cell: (row) =>
          allRows ? (
            <ApprovalSelect id={row._id} value={row.approvalStatus} fallback={<ApprovalBadge value={row.approvalStatus} />} />
          ) : (
            <ApprovalBadge value={row.approvalStatus} />
          ),
      },
    ],
    fields: [
      /*
       * How many days — a FORM-ONLY control.
       *
       * It is deliberately not on the model and not in `leaveRequestSchema`:
       * the stored document keeps exactly the shape the legacy app writes
       * (requestedBy, startDate, endDate, reason, approvalStatus,
       * approvalRemarks, approvedBy), so the same record still reads correctly
       * in the old app and against the old database. What this does is decide
       * whether End Date is asked for; `toPayload` then fills `endDate` from
       * `startDate` for a single day, because the server requires it
       * (`endDate: requiredDate(...)`) and the old app expects it present.
       *
       * Its value is derived back out of the record in `toFormValues`, so
       * nothing has to be stored to remember the choice.
       */
      {
        name: HOW_MANY_DAYS,
        label: "How Many Days",
        kind: "select",
        span: 6,
        required: true,
        placeholder: "Select One",
        choices: [
          { value: ONE_DAY, label: "1 Day" },
          { value: MANY_DAYS, label: "More Than 1 Day" },
        ],
        hint: "A single day uses the start date as the end date too.",
      },
      { name: "startDate", label: "Start Date", kind: "datetime", span: 6, required: true, dateRule: { notPast: true } },
      {
        name: "endDate",
        label: "End Date",
        kind: "datetime",
        span: 6,
        required: true,
        dateRule: { notPast: true, after: "startDate", afterLabel: "the start date" },
        // hidden fields are neither validated nor submitted (resource-form.tsx),
        // so the "after the start date" rule correctly does not apply here
        hidden: (values) => str(values[HOW_MANY_DAYS]) === ONE_DAY,
      },
      { name: "reason", label: "Reason", kind: "text", span: 6, required: true },
      {
        name: "approvalStatus",
        label: "Approval Status ",
        kind: "select",
        span: 6,
        placeholder: "Select a Approval Status",
        choices: [
          { value: "", label: "Select One" },
          { value: "yes", label: "Yes" },
          { value: "no", label: "No" },
        ],
        hidden: (_values, session) => !session.can("LV-REQ", "approve"),
      },
      {
        name: "approvalRemarks",
        label: "Approval Remarks",
        kind: "notes",
        multiline: true,
        rows: 3,
        placeholder: "Input your Description Here",
        hidden: (_values, session) => !session.can("LV-REQ", "approve"),
      },
    ],
    toFormValues: (record) => {
      const startDate = toDateTimeInput(record.startDate);
      const endDate = toDateTimeInput(record.endDate);
      return {
        [HOW_MANY_DAYS]: howManyDaysOf(startDate, endDate),
        startDate,
        endDate,
        reason: record.reason ?? "",
        approvalStatus: record.approvalStatus ?? "",
        approvalRemarks: withoutPlaceholder(record.approvalRemarks) ?? "",
      };
    },
    toPayload: (values: FormValues, record, session) => {
      /*
       * The request body is the legacy shape, and only the legacy shape.
       *
       * `howManyDays` is dropped rather than relied on being stripped server
       * side: `leaveRequestSchema` would discard it and the model is strict,
       * but sending a key the old app never sends is the kind of difference
       * that turns up later in a diff of two databases.
       *
       * For a single day End Date was hidden, so it is absent from `values`
       * (resource-form only submits visible fields) and is filled from the
       * start date here.
       */
      const stringified = Object.fromEntries(Object.entries(values).map(([key, value]) => [key, str(value)]));
      const entries = legacyEntries(stringified);

      if (!record) {
        // Create: the requester is the signed-in user; no approver yet
        return { ...filled(entries), requestedBy: session.user._id };
      }
      // Update: an approver's save stamps them as the approver (as today). Anyone
      // else editing a request keeps the original approver (ledger #46).
      return {
        ...Object.fromEntries(entries),
        ...(session.can("LV-REQ", "approve") ? { approvedBy: session.user._id } : {}),
      };
    },
    /*
     * An employee may now withdraw their own request, so the button is no
     * longer admin-only — but it is per-row, because they may do it only while
     * the request is still In Processing. canDeleteRow applies that; the server
     * enforces the identical rule in resourceItemRoute's DELETE, so hiding the
     * button is a convenience and not the control.
     */
    module: "LV-REQ",
    can: (session) => ({
      create: session.canAny(["LV-REQ:create", "SS-LV:create"]),
      // approving: the Approval Status dropdown in the table, or the edit form
      update: session.canAny(["LV-REQ:edit", "LV-REQ:approve", "SS-LV:edit"]),
      delete: session.canAny(["LV-REQ:delete", "SS-LV:delete"]),
    }),
    // tick rows and approve them together (Leave Requests screen, approvers only)
    canSelect: (session) => allRows && session.can("LV-REQ", "approve"),
    bulkActions: (selected, _session, clear) => <ApprovalBulkActions ids={selected.map((row) => row._id)} clear={clear} />,
    canDeleteRow: (row, session) =>
      canDeleteRequest(
        { ownerId: row.requestedBy, status: row.approvalStatus },
        // LV-REQ:delete removes any request in any state; SS-LV only one's own while pending
        { userId: session.user._id, isAdmin: session.can("LV-REQ", "delete") }
      ),
  };
}
