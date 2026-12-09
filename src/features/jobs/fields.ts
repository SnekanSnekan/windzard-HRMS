import type { FieldConfig } from "@/features/resources/types";
import type { Doc } from "@/features/resources/use-resource";
import { EMPLOYMENT_TYPES, JOB_STATUSES } from "./schemas";

/*
 * The Add / Edit Job form, as field configs for the shared ResourceForm — the
 * same renderer, controls and validation every other CRUD screen uses.
 *
 * Only the role is required. A posting is often opened before the detail is
 * settled, and the public page simply leaves out whatever is blank.
 */

const departmentOptions = {
  endpoint: "/api/departments",
  value: (doc: Doc) => doc._id,
  label: (doc: Doc) => String(doc.name ?? ""),
  fields: ["name"],
};

export const jobFields: FieldConfig[] = [
  { name: "role", label: "Job Role", kind: "text", span: 6, required: true, requiredMessage: "Job role is required", placeholder: "Software Engineer" },
  { name: "department", label: "Department", kind: "select", span: 6, placeholder: "Select a Department", options: departmentOptions },
  {
    name: "employmentType",
    label: "Employment Type",
    kind: "select",
    span: 4,
    placeholder: "Select Employment Type",
    choices: EMPLOYMENT_TYPES.map((value) => ({ value, label: value })),
  },
  { name: "experience", label: "Experience", kind: "text", span: 4, placeholder: "2-4 years" },
  { name: "location", label: "Location", kind: "text", span: 4, placeholder: "Chennai" },
  {
    name: "deadline",
    label: "Application Deadline",
    kind: "date",
    span: 4,
    dateRule: { notPast: true },
    hint: "Leave blank for no deadline",
  },
  {
    name: "status",
    label: "Status",
    kind: "select",
    span: 4,
    choices: JOB_STATUSES.map((value) => ({ value, label: value === "open" ? "Open" : "Closed" })),
    hint: "A closed job stops accepting applications and its link stops working",
  },
  {
    name: "image",
    label: "Job Image",
    kind: "files",
    single: true,
    module: "job-posts",
    span: 12,
    prompt: "Click to upload or drag an image here (JPG, PNG, WEBP, up to 5 MB)",
    hint: "Shown on the application page, below the heading",
  },
  { name: "description", label: "Job Description", kind: "notes", multiline: true, rows: 6, span: 12, placeholder: "What the role involves" },
  { name: "requirements", label: "Requirements", kind: "notes", multiline: true, rows: 6, span: 12, placeholder: "Skills and qualifications you expect" },
];
