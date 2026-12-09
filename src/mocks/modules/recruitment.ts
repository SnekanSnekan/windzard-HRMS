/**
 * Demo data for /jobs, /jobs/:id/applicants and the public /apply/:publicId
 * (the recruitment module). Messages copied from src/server/crud/recruitment.ts
 * and src/app/api/job-applications/route.ts.
 *
 * Both collections are persisted (src/mocks/server.ts), for two reasons the
 * other modules do not have: the admin copies a posting's application link and
 * opens it in another tab, where an in-memory store would hold nothing but the
 * seeds; and a candidate applies in that other tab, while the admin reads the
 * application back in the first one.
 *
 * Nothing here is a hardcoded listing: the table, the counts, the public page
 * and the applicant screens all read these collections, so a job the admin
 * adds, edits or closes behaves exactly like a seeded one.
 */
import { DEFAULT_PAGE_SIZE } from "@/components/table/page-sizes";
import { parseSort } from "@/features/resources/list-query";
import { jobApplicationStatuses, type Job } from "@/features/jobs/lib";
import {
  applicationStatusSchema,
  applicationStatusesSchema,
  firstJobIssue,
  jobApplicationSchema,
  jobSchema,
} from "@/features/jobs/schemas";
import {
  MockError,
  defineMockCollection,
  defineMockRoute,
  mockDocs,
  newMockId,
  saveMockCollection,
  type MockDoc,
} from "../server";

const JOBS = "/api/jobs";
const APPLICATIONS = "/api/job-applications";

const text = (doc: MockDoc, field: string) => String(doc[field] ?? "").toLowerCase();
const day = 86_400_000;
const inDays = (count: number) => new Date(Date.now() + count * day).toISOString();

/** populate("department", "name"): seeds hold the department by list position. */
const departmentRef = (value: unknown) => {
  const departments = mockDocs("/api/departments");
  const doc = typeof value === "number" ? departments[value] : departments.find((item) => item._id === value);
  if (doc) return { _id: doc._id, name: doc.name };
  return typeof value === "string" && value ? { _id: value, name: "" } : null;
};

/** populate("job", "role status publicId") */
const jobRef = (value: unknown) => {
  const doc = mockDocs(JOBS).find((item) => item._id === value);
  return doc ? { _id: doc._id, role: doc.role, status: doc.status, publicId: doc.publicId } : null;
};

/* ---------- /api/jobs ---------- */

defineMockCollection(JOBS, {
  persist: true,
  seed: [
    {
      role: "Senior Recruiter",
      department: 1,
      location: "Chennai, Tamil Nadu",
      employmentType: "Full Time",
      experience: "3-5 years",
      description:
        "Own client mandates end to end: understand the role, source and screen candidates, and run the interview process through to joining.",
      requirements:
        "3+ years in recruitment, ideally insurance or BFSI.\nComfortable on the phone and with a tracker.\nGraduate in any discipline.",
      deadline: inDays(30),
      status: "open",
      publicId: "demosenior1recruit",
    },
    {
      role: "HR Executive",
      department: 0,
      location: "Chennai, Tamil Nadu",
      employmentType: "Full Time",
      experience: "1-3 years",
      description: "Attendance, leave, payroll inputs and employee records for a growing team.",
      requirements: "1+ year in an HR generalist role.\nExcel and a careful eye for detail.",
      deadline: null,
      status: "open",
      publicId: "demohrexecutive01",
    },
    {
      role: "Field Sales Executive",
      department: 2,
      location: "Coimbatore, Tamil Nadu",
      employmentType: "Part Time",
      experience: "Fresher",
      description: "Meet prospective clients, present our services and bring back qualified leads.",
      requirements: "Two-wheeler and a valid licence.\nSpoken Tamil and English.",
      deadline: null,
      status: "closed",
      publicId: "demofieldsales001",
    },
  ],
  messages: {
    list: "Jobs fetched successfully",
    create: "Job created successfully",
    update: "Job updated successfully",
    delete: "Job deleted successfully",
  },
  populate: (doc) => ({ ...doc, department: departmentRef(doc.department) }),
});

/**
 * The real GET searches, filters, sorts and pages in MongoDB and then adds
 * `applicationCount` from one grouped aggregate. Mirrored here so the demo
 * table — and the count that links into the applicants — behaves like the
 * live one, counts included.
 */
defineMockRoute("GET", JOBS, ({ query }) => {
  const q = (query.get("q") ?? "").toLowerCase();
  const status = query.get("status") ?? "";
  const paged = query.has("page") || query.has("limit");

  let rows = mockDocs(JOBS).filter((doc) => {
    if (q && !["role", "location", "experience"].some((field) => text(doc, field).includes(q))) return false;
    if (status && doc.status !== status) return false;
    return true;
  });

  const sort = parseSort(query.get("sort") ?? "", {
    role: "role",
    status: "status",
    createdAt: "createdAt",
    deadline: "deadline",
  });
  rows = [...rows].sort((a, b) =>
    sort
      ? sort.direction * text(a, sort.field).localeCompare(text(b, sort.field))
      : String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? ""))
  );

  const total = rows.length;
  if (paged) {
    const limit = Number(query.get("limit")) || DEFAULT_PAGE_SIZE;
    const page = Number(query.get("page")) || 1;
    rows = rows.slice((page - 1) * limit, page * limit);
  }

  const applications = mockDocs(APPLICATIONS);
  const data = rows.map((doc) => ({
    ...doc,
    department: departmentRef(doc.department),
    applicationCount: applications.filter((item) => item.job === doc._id).length,
  }));

  return paged
    ? { message: "Jobs fetched successfully", data, total }
    : { message: "Jobs fetched successfully", data };
});

/**
 * Create. The model generates `publicId` and defaults `status`; in demo the
 * mock has to, or the posting would have no application link.
 */
defineMockRoute("POST", JOBS, ({ body }) => {
  const parsed = jobSchema.safeParse(body);
  if (!parsed.success) throw new MockError(firstJobIssue(parsed.error), 400);

  const now = new Date().toISOString();
  const doc: MockDoc = {
    ...parsed.data,
    status: parsed.data.status ?? "open",
    employmentType: parsed.data.employmentType ?? "Full Time",
    publicId: newMockId().slice(-16),
    _id: newMockId(),
    createdAt: now,
    updatedAt: now,
  };
  mockDocs(JOBS).unshift(doc);
  saveMockCollection(JOBS);
  return { message: "Job created successfully", data: { ...doc, department: departmentRef(doc.department) } };
});

/** The one route a candidate reaches with no session: an OPEN posting only. */
defineMockRoute("GET", "/api/public/jobs/:publicId", ({ params }) => {
  const job = mockDocs(JOBS).find((doc) => doc.publicId === params.publicId && doc.status === "open");
  // a closed posting answers exactly like an unknown one, as the real route does
  if (!job) throw new MockError("This job posting is no longer available", 404);

  // the real route selects the posting fields explicitly; so does this
  const fields = "role description requirements experience location employmentType deadline status publicId createdAt".split(" ");
  const data = Object.fromEntries([
    ["_id", job._id],
    ...fields.map((field) => [field, job[field]]),
    ["department", departmentRef(job.department)],
    // demo uploads are data: URLs, already viewable
    ["imageUrl", job.image ?? null],
  ]);
  return { message: "Job fetched successfully", data };
});

/* ---------- /api/job-applications ---------- */

defineMockCollection(APPLICATIONS, {
  persist: true,
  seed: [
    {
      job: null,
      fullName: "Meera Krishnan",
      phone: "9840123456",
      email: "meera.krishnan@example.com",
      qualification: "MBA, HR",
      experience: "4 years",
      skills: "Sourcing, screening, Naukri, LinkedIn Recruiter",
      location: "Chennai",
      additionalDetails: "Available to join in 30 days.",
      resume: "",
      status: "Shortlisted",
    },
    {
      job: null,
      fullName: "Arjun Ramesh",
      phone: "9840987654",
      email: "arjun.ramesh@example.com",
      qualification: "B.Com",
      experience: "2 years",
      skills: "Client coordination, MS Excel",
      location: "Chennai",
      additionalDetails: "",
      resume: "",
      status: "Applied",
    },
  ],
  messages: {
    list: "Applications fetched successfully",
    create: "Application submitted successfully",
    update: "Application updated successfully",
    delete: "Application deleted successfully",
  },
  populate: (doc) => ({ ...doc, job: jobRef(doc.job) }),
});

/*
 * The seeds above cannot name their job: the jobs collection generates ids, and
 * a persisted store may already hold its own. They are attached to the first
 * open posting the first time the applications are read, and only while they
 * are still unattached, so a demo starts with a job that has applicants.
 */
function attachSeeds() {
  const job = mockDocs(JOBS).find((doc) => doc.status === "open");
  if (!job) return;
  let changed = false;
  for (const doc of mockDocs(APPLICATIONS)) {
    if (!doc.job) {
      doc.job = job._id;
      changed = true;
    }
  }
  if (changed) saveMockCollection(APPLICATIONS);
}

// both collections exist by now, so the seeds can be attached straight away:
// the job list's Application Count is read before any applicant screen is
attachSeeds();

/** Admin list: `?job=`, `?status=`, search, sort and paging, like the real GET. */
defineMockRoute("GET", APPLICATIONS, ({ query }) => {
  const q = (query.get("q") ?? "").toLowerCase();
  const job = query.get("job") ?? "";
  const status = query.get("status") ?? "";
  const paged = query.has("page") || query.has("limit");

  let rows = mockDocs(APPLICATIONS).filter((doc) => {
    if (job && doc.job !== job) return false;
    if (status && doc.status !== status) return false;
    if (q && !["fullName", "phone", "email", "skills", "location"].some((field) => text(doc, field).includes(q))) return false;
    return true;
  });

  const sort = parseSort(query.get("sort") ?? "", { fullName: "fullName", status: "status", createdAt: "createdAt" });
  rows = [...rows].sort((a, b) =>
    sort
      ? sort.direction * text(a, sort.field).localeCompare(text(b, sort.field))
      : String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? ""))
  );

  const total = rows.length;
  if (paged) {
    const limit = Number(query.get("limit")) || DEFAULT_PAGE_SIZE;
    const page = Number(query.get("page")) || 1;
    rows = rows.slice((page - 1) * limit, page * limit);
  }

  const data = rows.map((doc) => ({ ...doc, job: jobRef(doc.job) }));
  return paged
    ? { message: "Applications fetched successfully", data, total }
    : { message: "Applications fetched successfully", data };
});

/**
 * The public submission — the only write an anonymous caller makes. Every
 * check the real route performs is repeated here, against the same schema:
 * the posting must be open, its deadline must not have passed, the same phone
 * cannot apply twice (the real (job, phone) unique index), and `status` is
 * never taken from the body.
 */
defineMockRoute("POST", APPLICATIONS, ({ body }) => {
  const parsed = jobApplicationSchema.safeParse(body);
  if (!parsed.success) throw new MockError(firstJobIssue(parsed.error), 400);

  const job = mockDocs(JOBS).find((doc) => doc._id === parsed.data.job && doc.status === "open");
  if (!job) throw new MockError("This job is no longer accepting applications", 404);
  if (job.deadline && new Date(String(job.deadline)).getTime() < Date.now()) {
    throw new MockError("The deadline for this job has passed", 409);
  }

  const docs = mockDocs(APPLICATIONS);
  if (docs.some((doc) => doc.job === parsed.data.job && doc.phone === parsed.data.phone)) {
    throw new MockError("You have already applied for this job", 409);
  }

  const now = new Date().toISOString();
  const doc: MockDoc = {
    ...parsed.data,
    status: jobApplicationStatuses(job as Job)[0],
    _id: newMockId(),
    createdAt: now,
    updatedAt: now,
  };
  docs.unshift(doc);
  saveMockCollection(APPLICATIONS);

  // the candidate is told nothing about the record beyond "it arrived"
  return { message: "Application submitted successfully", data: { _id: doc._id } };
});

/** Admin: one application in full (the detail dialog reads it by id). */
defineMockRoute("GET", `${APPLICATIONS}/:id`, ({ params }) => {
  const doc = mockDocs(APPLICATIONS).find((item) => item._id === params.id);
  if (!doc) throw new MockError("No data found", 404);
  return { message: "Application fetched successfully", data: { ...doc, job: jobRef(doc.job) } };
});

/** Moves the application to another of its job's statuses. Nothing else is editable. */
defineMockRoute("PUT", `${APPLICATIONS}/:id`, ({ params, body }) => {
  const parsed = applicationStatusSchema.safeParse(body);
  if (!parsed.success) throw new MockError(parsed.error.issues[0]?.message ?? "Invalid request", 400);

  const doc = mockDocs(APPLICATIONS).find((item) => item._id === params.id);
  if (!doc) throw new MockError("No data found", 404);
  const job = mockDocs(JOBS).find((item) => item._id === doc.job);
  if (!jobApplicationStatuses(job as Job | undefined).includes(parsed.data.status)) {
    throw new MockError(`"${parsed.data.status}" is not a status of this job`, 400);
  }

  Object.assign(doc, { status: parsed.data.status, updatedAt: new Date().toISOString() });
  saveMockCollection(APPLICATIONS);
  return { message: "Application updated successfully", data: { ...doc, job: jobRef(doc.job) } };
});

/** A job's applicant statuses; one still held by applicants cannot be removed. */
defineMockRoute("PUT", `${JOBS}/:id/statuses`, ({ params, body }) => {
  const parsed = applicationStatusesSchema.safeParse(body);
  if (!parsed.success) throw new MockError(parsed.error.issues[0]?.message ?? "Invalid request", 400);

  const job = mockDocs(JOBS).find((item) => item._id === params.id);
  if (!job) throw new MockError("No data found", 404);

  const statuses = parsed.data.statuses;
  const removed = jobApplicationStatuses(job as Job).filter((name) => !statuses.includes(name));
  const holders = mockDocs(APPLICATIONS).filter((item) => item.job === job._id && removed.includes(String(item.status)));
  if (holders.length > 0) {
    const name = String(holders[0].status);
    const count = holders.filter((item) => item.status === name).length;
    throw new MockError(
      `${count} applicant${count === 1 ? " is" : "s are"} still marked "${name}". Move them to another status before removing it.`,
      409
    );
  }

  Object.assign(job, { applicationStatuses: statuses, updatedAt: new Date().toISOString() });
  saveMockCollection(JOBS);
  return { message: "Applicant statuses updated successfully", data: { ...job, department: departmentRef(job.department) } };
});
