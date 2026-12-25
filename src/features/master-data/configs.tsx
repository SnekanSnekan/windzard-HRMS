/**
 * Master-data screens (blueprint §9.3, module 4). Strings in quotes are carried
 * byte-for-byte from the legacy pages (ICPR), including typos and double spaces.
 */
import { formatDateTime } from "@/lib/dates";
import { holidayDays } from "./holiday-days";
import { displayValue } from "@/lib/display";
import { str, type ResourceConfig } from "@/features/resources/types";
import type { Doc } from "@/features/resources/use-resource";

type Named = Doc & { name?: string };
const nameOf = (value: unknown) => (value as Named | null)?.name ?? "";

const nameColumn = (header: string) => ({
  id: "name",
  header,
  value: (row: Named) => row.name,
  sortable: true,
});

const descriptionColumn = {
  id: "description",
  header: "Description",
  value: (row: Doc) => row.description as string | undefined,
};

/* ---------- /states ---------- */
export const statesConfig: ResourceConfig<Named> = {
  endpoint: "/api/states",
  module: "HR-ORG",
  server: true,
  title: "States",
  description: "Locations",
  addLabel: "Add State",
  modalTitle: { create: "Create State", update: "Update  State" },
  columns: [nameColumn("State Name")],
  fields: [{ name: "name", label: "Name", kind: "name", required: true }],
};

/* ---------- /cities ---------- */
export const citiesConfig: ResourceConfig<Named> = {
  endpoint: "/api/cities",
  module: "HR-ORG",
  server: true,
  title: "Cities",
  description: "Locations",
  addLabel: "Add City",
  modalTitle: { create: "Create City", update: "Update  City" },
  columns: [
    { id: "state", header: "State Name", value: (row) => nameOf(row.state), sortable: true },
    nameColumn("City Name"),
  ],
  fields: [
    { name: "name", label: "City Name", kind: "name", required: true },
    {
      name: "state",
      label: "Select State ",
      kind: "select",
      placeholder: "Select a State name",
      quickAdd: "states",
      options: { endpoint: "/api/states", value: (doc) => doc._id, label: (doc) => nameOf(doc) },
    },
  ],
};

/* ---------- /departments ---------- */
export const departmentsConfig: ResourceConfig = {
  endpoint: "/api/departments",
  module: "HR-ORG",
  server: true,
  title: "Departments",
  addLabel: "Add Department",
  modalTitle: { create: "Create Department", update: "Update  Department" },
  columns: [
    { id: "deptCode", header: "Dept Code", value: (row) => row.deptCode as string, sortable: true },
    { id: "name", header: "Dept Name", value: (row) => row.name as string, sortable: true },
    descriptionColumn,
  ],
  // field order as in DepartmentForm; name and code were natively required
  fields: [
    { name: "name", label: "Dept Name", kind: "name", required: true },
    { name: "description", label: "Description", kind: "text" },
    { name: "deptCode", label: "Dept Code", kind: "code", required: true },
  ],
};

/* ---------- /designations ---------- */
export const designationsConfig: ResourceConfig = {
  endpoint: "/api/designations",
  module: "HR-ORG",
  server: true,
  title: "Designations",
  addLabel: "Add Designation",
  modalTitle: { create: "Create Designation", update: "Update  Designation" },
  columns: [
    { id: "name", header: "Name", value: (row) => row.name as string, sortable: true },
    { id: "slug", header: "Slug", value: (row) => row.slug as string },
    descriptionColumn,
  ],
  fields: [
    { name: "name", label: "Name", kind: "name", required: true },
    { name: "description", label: "Description", kind: "text" },
  ],
  // slug computed client-side exactly as DesignationForm did
  toPayload: (values) => ({ ...values, slug: str(values.name).replace(/\s+/g, "-").toLowerCase().trim() }),
};

/* ---------- /experiences ---------- */
export const experiencesConfig: ResourceConfig = {
  endpoint: "/api/experiences",
  module: "TK-MST",
  server: true,
  title: "Experiences",
  description: "Tasks",
  addLabel: "Add Experience",
  modalTitle: { create: "Create Experience", update: "Update  Experience" },
  columns: [
    { id: "name", header: "Experience Name", value: (row) => row.name as string, sortable: true },
    descriptionColumn,
  ],
  fields: [
    { name: "name", label: "Name", kind: "name", required: true },
    { name: "description", label: "Description", kind: "text" },
  ],
};

/* ---------- /status (task statuses) ---------- */
export const statusConfig: ResourceConfig = {
  endpoint: "/api/status",
  module: "TK-MST",
  server: true,
  title: "Status",
  description: "Task statuses",
  addLabel: "Add status",
  modalTitle: { create: "Create Status", update: "Update  Status" },
  modalSize: "lg",
  columns: [
    { id: "name", header: "Status Name", value: (row) => row.name as string, sortable: true },
    { id: "slug", header: "Slug", value: (row) => row.slug as string },
    // `department` holds the department *name* (no reference)
    { id: "department", header: "Departments", value: (row) => row.department as string, sortable: true },
    descriptionColumn,
  ],
  fields: [
    { name: "name", label: "Status", kind: "name", required: true },
    { name: "description", label: "Description", kind: "text" },
    {
      name: "departments",
      label: "Departments",
      kind: "select",
      placeholder: "Select a Department",
      quickAdd: "departments",
      options: { endpoint: "/api/departments", value: (doc) => nameOf(doc), label: (doc) => nameOf(doc) },
    },
  ],
  // edit pre-fills the department (legacy left the select empty)
  toFormValues: (record) => ({
    name: (record.name as string) ?? "",
    description: (record.description as string) ?? "",
    departments: (record.department as string) ?? "",
  }),
  // same body as StatusForm; the server lowercases and re-slugs
  toPayload: (values) => ({
    ...values,
    slug: str(values.name).replace(/\s+/g, ""),
    department: values.departments,
  }),
};

/* ---------- /sales-tasks/status ---------- */
export const salesStatusConfig: ResourceConfig = {
  endpoint: "/api/sales-tasks/status",
  module: "SL-MST",
  server: true,
  title: "Sales Status",
  description: "Sale Tasks",
  addLabel: "Add status",
  modalTitle: { create: "Create Status", update: "Update  Status" },
  modalSize: "lg",
  columns: [
    {
      id: "name",
      header: "Status Name",
      value: (row) => row.name as string,
      cell: (row) => displayValue((row.name as string | undefined)?.toUpperCase()),
      sortable: true,
    },
    { id: "slug", header: "Slug", value: (row) => row.slug as string },
    descriptionColumn,
  ],
  fields: [
    { name: "name", label: "Status", kind: "name", required: true },
    { name: "description", label: "Description", kind: "text" },
  ],
  toPayload: (values) => ({ ...values, slug: str(values.name).replace(/\s+/g, "").trim() }),
};

/* ---------- /clients ---------- */
export const clientsConfig: ResourceConfig = {
  endpoint: "/api/clients",
  module: "SL-MST",
  server: true,
  title: "Clients",
  addLabel: "Add Client",
  modalTitle: { create: "Create Client", update: "Update  Client" },
  modalSize: "xl",
  searchPlaceholder: "Ente your text here",
  columns: [
    { id: "clientName", header: "Company Name", value: (row) => row.clientName as string, sortable: true },
    { id: "clientIndustry", header: "Industry", value: (row) => row.clientIndustry as string, sortable: true },
    { id: "email", header: "Email", value: (row) => row.email as string, sortable: true },
    { id: "mobile", header: "Mobile", value: (row) => row.mobile as string },
    { id: "address1", header: "Address", value: (row) => row.address1 as string },
    { id: "city", header: "Location", value: (row) => nameOf(row.city), sortable: true },
  ],
  fields: [
    { name: "clientName", label: "Company Name", kind: "name", required: true, span: 6 },
    { name: "clientIndustry", label: "Industry", kind: "text", span: 6 },
    { name: "email", label: "Email", kind: "email", span: 6 },
    { name: "mobile", label: "Mobile", kind: "phone", span: 6 },
    { name: "address1", label: "Address 1", kind: "text", span: 4 },
    { name: "address2", label: "Address 2", kind: "text", span: 4 },
    { name: "pincode", label: "Pincode", kind: "pincode", span: 4 },
    {
      name: "state",
      label: "Select State",
      kind: "select",
      placeholder: "Select a State",
      span: 6,
      quickAdd: "states",
      options: { endpoint: "/api/states", value: (doc) => doc._id, label: (doc) => nameOf(doc) },
    },
    {
      name: "city",
      label: "Select City ",
      kind: "select",
      placeholder: "Select a City",
      span: 6,
      quickAdd: "cities",
      options: { endpoint: "/api/cities", value: (doc) => doc._id, label: (doc) => nameOf(doc) },
    },
  ],
};

/* ---------- /holidays ---------- */
export const holidaysConfig: ResourceConfig = {
  endpoint: "/api/holidays",
  module: "LV-POL",
  server: true,
  title: "Holidays",
  addLabel: "Add Holiday",
  modalTitle: { create: "Create Holiday", update: "Update  Holiday" },
  modalSize: "xl",
  columns: [
    // legacy header text "Relieved Date" (sic), formatted "DD - MMMM - YYYY, h:mm A"
    {
      id: "date",
      header: "Relieved Date",
      value: (row) => row.date as string,
      cell: (row) => formatDateTime(row.date as string),
      sortable: true,
    },
    { id: "reason", header: "Reason", value: (row) => row.reason as string },
    { id: "user", header: " Created By", value: (row) => (row.user as { email?: string } | null)?.email },
  ],
  fields: [
    { name: "date", label: "Date", kind: "datetime", span: 4, required: true, dateRule: { notPast: true } },
    // a holiday is one date: a range is saved as one holiday per day (createMany below)
    {
      name: "toDate",
      label: "To date (more days)",
      kind: "date",
      span: 4,
      createOnly: true,
      placeholder: "Only one day",
      hint: "Leave empty for a one-day holiday",
      dateRule: { after: "date", afterLabel: "Date" },
    },
    {
      name: "user",
      label: "Created By",
      kind: "select",
      placeholder: "Created By",
      required: true,
      span: 4,
      options: { endpoint: "/api/users/allusers", value: (doc) => doc._id, label: (doc) => (doc.email as string) ?? "", fields: ["_id", "email", "firstName", "lastName"] },
    },
    { name: "reason", label: "Reason", kind: "text", span: 4 },
  ],
  toPayload: ({ toDate: _toDate, ...values }) => values,
  createMany: ({ toDate, ...values }) => holidayDays(values, String(toDate ?? "")),
};

