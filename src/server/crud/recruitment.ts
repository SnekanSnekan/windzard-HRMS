import Department from "@/models/Department";
import Job from "@/models/Job";
import JobApplication from "@/models/JobApplication";
import { EMPLOYMENT_TYPES, JOB_STATUSES, jobSchema } from "@/features/jobs/schemas";
import type { ResourceRouteConfig } from "./resource-route";

/*
 * Job postings and candidate applications on the shared CRUD route
 * (resource-route.ts), the same way the HR records are wired in hr-records.ts.
 *
 * Applications have no schema here: they are never created or updated through
 * the generic POST/PUT. A candidate creates one from the public route, which
 * validates and scopes the write itself, and an admin only ever changes the
 * status. The config is still shared so the list, the by-id read and the
 * delete all behave like every other resource.
 */

// registers the schema `populate("department")` resolves by name
void Department;

export const jobsResource: ResourceRouteConfig = {
  model: Job,
  label: "jobs",
  rbac: { module: "RC-JOB" },
  schema: jobSchema,
  populate: [["department", "name"]],
  searchFields: ["role", "location", "experience"],
  sortFields: { role: "role", status: "status", createdAt: "createdAt", deadline: "deadline" },
  defaultSort: { createdAt: -1 },
  /* the Job Postings filters: status, department and type; an unknown value is ignored */
  filters: (searchParams) => {
    const status = searchParams.get("status");
    const department = searchParams.get("department");
    const type = searchParams.get("type");
    return {
      ...(status && (JOB_STATUSES as readonly string[]).includes(status) ? { status } : {}),
      ...(department && /^[0-9a-fA-F]{24}$/.test(department) ? { department } : {}),
      ...(type && (EMPLOYMENT_TYPES as readonly string[]).includes(type) ? { employmentType: type } : {}),
    };
  },
  messages: {
    list: "Jobs fetched successfully",
    create: "Job created successfully",
    update: "Job updated successfully",
    delete: "Job deleted successfully",
  },
};

export const jobApplicationsResource: ResourceRouteConfig = {
  model: JobApplication,
  label: "job-applications",
  rbac: { module: "RC-CAN" },
  // the generic POST/PUT are not exported for this resource (see the note above)
  schema: jobSchema,
  populate: [["job", "role status publicId"]],
  searchFields: ["fullName", "phone", "email", "skills", "location"],
  sortFields: { fullName: "fullName", status: "status", createdAt: "createdAt" },
  defaultSort: { createdAt: -1 },
  filters: (searchParams) => {
    const job = searchParams.get("job");
    const status = searchParams.get("status");
    return {
      ...(job && /^[0-9a-fA-F]{24}$/.test(job) ? { job } : {}),
      ...(status ? { status } : {}),
    };
  },
  messages: {
    list: "Applications fetched successfully",
    create: "Application submitted successfully",
    update: "Application updated successfully",
    delete: "Application deleted successfully",
  },
};
