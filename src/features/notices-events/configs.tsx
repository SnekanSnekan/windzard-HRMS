/**
 * Notices and events (blueprint §9.3, module 10). Strings in quotes are carried
 * byte-for-byte from notices/page.js, NoticeForm.js, events/page.js and
 * EventForm.js (ICPR).
 *
 * Edit keeps the stored attachments and audiences (ledger #34): the form starts
 * from the record's files, departments and clients, and new uploads are added
 * to the existing list.
 */
import { format, isValid, parseISO } from "date-fns";

import { formatDateTime } from "@/lib/dates";
import { defaultFormValues } from "@/features/resources/resource-page";
import type { FieldConfig, ResourceConfig } from "@/features/resources/types";
import type { Doc } from "@/features/resources/use-resource";
import { FileLinks } from "@/ui/form-controls";

type Ref = { _id?: string; name?: string; clientName?: string } | string;

export type Notice = Doc & {
  name?: string;
  description?: string;
  reason?: string;
  files?: string[];
  departments?: Ref[];
  clients?: Ref[];
};

export type HrmsEvent = Notice & { eventDate?: string; dateAndTime?: string };

/** departments?.map(department => department.name).join(', ') */
const names = (list: Ref[] | undefined, key: "name" | "clientName") =>
  (list ?? []).map((item) => (typeof item === "object" && item ? (item[key] ?? "") : "")).join(", ");

/** Value for a native datetime-local input, in local time (EventForm.js formatDate) */
const toDateTimeInput = (value: string | undefined) => {
  if (!value) return "";
  const date = parseISO(value);
  return isValid(date) ? format(date, "yyyy-MM-dd'T'HH:mm") : "";
};

const departmentOptions = { endpoint: "/api/departments", value: (doc: Doc) => doc._id, label: (doc: Doc) => String(doc.name ?? "") };
const clientOptions = { endpoint: "/api/clients", value: (doc: Doc) => doc._id, label: (doc: Doc) => String(doc.clientName ?? "") };
// the legacy dragger text, variable name included
// the legacy dragger text, variable name included. Notices and events store into
// their own prefixes, so the field is built per module rather than shared.
const filesField = (module: "notices" | "events"): FieldConfig => ({
  name: "files",
  label: "",
  kind: "files",
  prompt: "Click To Upload or Drag Your selectedFiles Here",
  module,
});

const commonColumns = {
  files: { id: "files", header: "Files", cell: (row: Notice) => <FileLinks files={row.files} />, searchable: false },
  name: { id: "name", header: "Name", value: (row: Notice) => row.name, sortable: true },
  description: { id: "description", header: "Description", value: (row: Notice) => row.description },
  departments: { id: "departments", header: "Departments", value: (row: Notice) => names(row.departments, "name") },
  clients: { id: "clients", header: "Company", value: (row: Notice) => names(row.clients, "clientName") },
};

/* filter by audience, as the Users page filters by department (the API reads ?department= / ?client=) */
const audienceFilters: NonNullable<ResourceConfig<Notice>["selectFilters"]> = [
  { key: "department", label: "Department", placeholder: "All departments", options: departmentOptions },
  { key: "client", label: "Company", placeholder: "All companies", options: clientOptions },
];

/* ---------- /notices ---------- */
const noticeFields: FieldConfig[] = [
  filesField("notices"),
  { name: "name", label: "notice Name", kind: "text", span: 6, required: true },
  { name: "description", label: "Description", kind: "text", span: 6 },
  { name: "reason", label: "Notice Details", kind: "notes", multiline: true, rows: 8 },
  { name: "departments", label: "Departments", kind: "multiselect", placeholder: "Select a Department", options: departmentOptions },
  { name: "clients", label: "Clients", kind: "multiselect", placeholder: "Select Clients", options: clientOptions },
];

export const noticesConfig: ResourceConfig<Notice> = {
  endpoint: "/api/notices",
  module: "CM-NTC",
  server: true,
  title: "All Notices",
  selectFilters: audienceFilters,
  description: "Notices",
  addLabel: "Add Notice",
  modalTitle: { create: "Create notice", update: "Update  notice" },
  modalSize: "lg",
  columns: [commonColumns.files, commonColumns.name, commonColumns.description, commonColumns.departments, commonColumns.clients],
  fields: noticeFields,
  // body: { name, description, reason, clients, departments, files } (+ _id on update)
};

/* ---------- /events ---------- */
const eventFields: FieldConfig[] = [
  filesField("events"),
  { name: "name", label: "EventName", kind: "text", span: 6, required: true },
  { name: "description", label: "Description", kind: "text", span: 6 },
  // the legacy datetime-local input had no label; "Event Date" is the list's column title
  { name: "eventDate", label: "Event Date", kind: "datetime", span: 6, dateRule: { notPast: true } },
  { name: "reason", label: "Event Details", kind: "notes", multiline: true, rows: 8, span: 6 },
  { name: "clients", label: "Clients", kind: "multiselect", placeholder: "Select Clients", span: 6, options: clientOptions },
  { name: "departments", label: "Departments", kind: "multiselect", placeholder: "Select Departments", span: 6, options: departmentOptions },
];

export const eventsConfig: ResourceConfig<HrmsEvent> = {
  endpoint: "/api/events",
  module: "CM-NTC",
  server: true,
  title: "All Events",
  selectFilters: audienceFilters,
  description: "Notices",
  addLabel: "Add event",
  modalTitle: { create: "Create event", update: "Update  event" },
  modalSize: "lg",
  columns: [
    commonColumns.files,
    commonColumns.name,
    commonColumns.description,
    { id: "reason", header: "Details", value: (row) => row.reason },
    {
      id: "eventDate",
      header: "Event Date",
      // legacy read a non-existent `dateAndTime` key; the stored field is `eventDate`
      value: (row) => row.eventDate ?? row.dateAndTime ?? "",
      cell: (row) => formatDateTime(row.eventDate ?? row.dateAndTime),
      sortable: true,
      searchable: false,
    },
    commonColumns.departments,
    commonColumns.clients,
  ],
  fields: eventFields,
  toFormValues: (record) => ({ ...defaultFormValues({ fields: eventFields }, record), eventDate: toDateTimeInput(record.eventDate) }),
  // an untouched empty date is left out, as the legacy undefined state was
  toPayload: (values) => {
    const { eventDate, ...rest } = values;
    return eventDate === "" ? rest : { ...rest, eventDate };
  },
};
