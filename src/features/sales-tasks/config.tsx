"use client";

/**
 * Sales tasks (blueprint §9.3, module 9). Strings in quotes are carried
 * byte-for-byte from sales-tasks/page.js, SalesTaskAddForm.js and
 * SalesTaskEditForm.js (ICPR).
 */
import { formatDateTime, toDateInput } from "@/lib/dates";
import { displayValue } from "@/lib/display";
import { defaultFormValues } from "@/features/resources/resource-page";
import type { FieldConfig, FormValues, ResourceConfig } from "@/features/resources/types";
import { useResourceList, type Doc } from "@/features/resources/use-resource";
import { FileLinks } from "@/ui/form-controls";
import { SalesStatusSelect } from "./status-select";

const statusEndpoint = "/api/sales-tasks/status";

type Person = { _id?: string; firstName?: string; email?: string } | string | null | undefined;
type ClientRef = { _id?: string; clientName?: string; email?: string; mobile?: string } | string | null | undefined;
type StatusRef = { _id?: string; name?: string } | string | null | undefined;

export type SalesTask = Doc & {
  date?: string;
  remarks?: string;
  files?: string[];
  client?: ClientRef;
  assignedTo?: Person;
  assignedBy?: Person;
  salesStatus?: StatusRef;
};

const field = <K extends string>(value: unknown, key: K) =>
  value && typeof value === "object" ? ((value as Record<K, unknown>)[key] as string | undefined) : undefined;

/**
 * The per-user GET (`/api/sales-tasks/:userId`, employees) does not populate
 * `salesStatus` (ledger #7), so an unpopulated id is looked up in the status
 * list the form already loads.
 */
function StatusName({ value }: { value: StatusRef }) {
  const { data = [] } = useResourceList(statusEndpoint, typeof value === "string");
  if (typeof value === "string") return <>{displayValue(data.find((doc) => doc._id === value)?.name)}</>;
  return <>{displayValue(value?.name)}</>;
}

const fields: FieldConfig[] = [
  // legacy Dragger had no label; the dragger text is verbatim
  { name: "files", label: "", kind: "files", prompt: "Click To Upload or Drag Your Files Here", module: "sales-tasks" },
  {
    name: "client",
    label: "Clients",
    kind: "select",
    placeholder: "Select Clients",
    span: 6,
    required: true,
    requiredMessage: "Client is required",
    quickAdd: "clients",
    options: { endpoint: "/api/clients", value: (doc) => doc._id, label: (doc) => String(doc.clientName ?? "") },
  },
  {
    name: "salesStatus",
    label: "Status",
    kind: "select",
    quickAdd: "salesStatus",
    placeholder: "Select a Status",
    span: 6,
    options: { endpoint: statusEndpoint, value: (doc) => doc._id, label: (doc) => String(doc.name ?? "") },
  },
  {
    name: "assignedTo",
    label: "Assigned To",
    kind: "select",
    placeholder: "Select a Assign To",
    required: true,
    requiredMessage: "Please select an task assigned to member!",
    options: { endpoint: "/api/users/allusers", value: (doc) => doc._id, label: (doc) => String(doc.email ?? ""), fields: ["_id", "email", "firstName", "lastName"] },
  },
  // the legacy native date input had no label; "Date" is the list's column title
  { name: "date", label: "Date", kind: "date", span: 6 },
  { name: "remarks", label: "Remarks", kind: "notes", multiline: true, rows: 8, span: 6 },
];

/** Reference and date fields are left out when empty, as the legacy state values (undefined) were. */
const optional = ["client", "salesStatus", "assignedTo", "date"];

function toBody(values: FormValues) {
  return Object.fromEntries(Object.entries(values).filter(([key, value]) => !(optional.includes(key) && value === "")));
}

export const salesTasksConfig: ResourceConfig<SalesTask> = {
  endpoint: "/api/sales-tasks",
  title: "Sales Tasks",
  description: "Sale Tasks",
  addLabel: "Add Task",
  modalTitle: { create: "Add Task", update: "Update Task" },
  modalSize: "lg",
  /*
   * SL-TSK:view reads every task; SS-SLS:view only the ones assigned to the
   * caller (the collection GET scopes it). Assigning and deleting are SL-TSK;
   * editing is SL-TSK:edit, or SS-SLS:edit on one's own task.
   */
  server: true,
  module: "SL-TSK",
  can: (session) => ({
    create: session.can("SL-TSK", "create"),
    update: session.canAny(["SL-TSK:edit", "SS-SLS:edit"]),
    delete: session.can("SL-TSK", "delete"),
  }),
  columns: [
    { id: "files", header: "File", cell: (row) => <FileLinks files={row.files} />, searchable: false },
    {
      id: "date",
      header: "Date",
      value: (row) => row.date ?? "",
      cell: (row) => formatDateTime(row.date),
      sortable: true,
      searchable: false,
    },
    { id: "clientName", header: "Client Name", value: (row) => field(row.client, "clientName"), sortable: true },
    { id: "email", header: "Client Email", value: (row) => field(row.client, "email") },
    { id: "mobile", header: "Client Mobile", value: (row) => field(row.client, "mobile") },
    { id: "assignedTo", header: "Assigned To", value: (row) => field(row.assignedTo, "firstName"), sortable: true },
    { id: "assignedBy", header: "Assigned By", value: (row) => field(row.assignedBy, "firstName"), sortable: true },
    {
      id: "status",
      header: "Status",
      value: (row) => field(row.salesStatus, "name"),
      // changed right here by whoever may edit the task; others see the name
      cell: (row) => (
        <SalesStatusSelect id={row._id} status={row.salesStatus} assignedTo={row.assignedTo} fallback={<StatusName value={row.salesStatus} />} />
      ),
      sortable: true,
    },
    {
      id: "remarks",
      header: "Remarks",
      value: (row) => row.remarks,
      cell: (row) => <div className="max-w-[16rem] truncate" title={row.remarks}>{displayValue(row.remarks)}</div>,
    },
  ],
  fields,
  toFormValues: (record) => ({ ...defaultFormValues({ fields }, record), date: toDateInput(record.date) }),
  // same body as the legacy forms; edit sends `_id` (added by ResourcePage), not `id` (ledger #35)
  toPayload: (values, _record, { user }) => ({ ...toBody(values), assignedBy: user?._id }),
};
