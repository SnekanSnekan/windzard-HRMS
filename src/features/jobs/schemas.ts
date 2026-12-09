import { z } from "zod";

import { classifyFileRef } from "@/lib/file-ref";
import { objectId } from "@/features/master-data/schemas";
import { legacyNumber } from "@/lib/zod-legacy";

/*
 * Job posting and candidate application validation.
 *
 * One file, used on both sides: the public form parses with it before it
 * uploads anything, and the API parses the request body with the same schema
 * (§7 — the browser is never the only check).
 */

/** Mongo keeps "" for a cleared reference; an absent key stays absent. */
const ref = z
  .union([objectId, z.literal(""), z.null()])
  .optional()
  .transform((value) => (value === undefined ? undefined : value || null));

/* §7.2: a number on a String path is cast with String(n), as Mongoose did */
const text = (max: number) => legacyNumber(z.string().trim().max(max).optional());

export const JOB_STATUSES = ["open", "closed"] as const;
export const EMPLOYMENT_TYPES = ["Full Time", "Part Time", "Internship", "Contract", "Temporary"] as const;
/**
 * The statuses a new job starts with. Each job keeps its own list
 * (`applicationStatuses`), which the admin edits from the applicants page;
 * a job saved before that list existed uses these.
 */
export const DEFAULT_APPLICATION_STATUSES = ["Applied", "Shortlisted", "Rejected", "Hired"] as const;
/** @deprecated a job's statuses are its own now; see jobApplicationStatuses() in lib.ts */
export const APPLICATION_STATUSES = DEFAULT_APPLICATION_STATUSES;
export const MAX_APPLICATION_STATUSES = 20;

export type JobStatus = (typeof JOB_STATUSES)[number];
/** Any name the admin gave a status on that job, not a fixed set. */
export type ApplicationStatus = string;

/* ---------------- job (admin) ---------------- */

/**
 * The job's picture: a key in the job-posts module, a legacy URL, or a demo
 * preview. "" or null removes it.
 */
const jobImage = z
  .union([
    z.literal(""),
    z.null(),
    z
      .string()
      .trim()
      // a demo upload is the image itself as a data: URL (5 MB encodes to about 7 million characters)
      .max(7_500_000, "Image must be 5 MB or smaller")
      .refine((value) => {
        const kind = classifyFileRef(value);
        if (kind === "ephemeral") return true;
        if (value.length > 2048) return false;
        return kind === "legacy" || (kind === "supabase" && value.startsWith("job-posts/"));
      }, "Image upload did not complete"),
  ])
  .optional()
  .transform((value) => (value === undefined ? undefined : value || null));

export const jobSchema = z.object({
  role: z.string({ error: "Job role is required" }).trim().min(1, "Job role is required").max(160),
  department: ref,
  description: text(5000),
  requirements: text(5000),
  experience: text(120),
  location: text(160),
  employmentType: z.enum(EMPLOYMENT_TYPES).optional(),
  // kept as sent, like every other date in this codebase; "" clears it
  deadline: z.union([z.string().trim().max(64), z.null()]).optional(),
  status: z.enum(JOB_STATUSES).optional(),
  image: jobImage,
});

/* ---------------- application (public) ---------------- */

/**
 * Resume rules, shared by the file input and the API.
 *
 * The API cannot inspect the bytes — the browser uploads to storage first and
 * posts the URL — so it checks the extension on the URL it is given. The
 * browser checks type AND size before the upload happens, which is what keeps
 * a 40 MB file from ever reaching storage.
 */
export const RESUME_EXTENSIONS = ["pdf", "doc", "docx"] as const;
export const RESUME_MAX_BYTES = 5 * 1024 * 1024;
export const RESUME_ACCEPT = ".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/** The extension of an uploaded file URL, ignoring any query string. */
export const resumeExtension = (value: string) => {
  const path = value.split(/[?#]/)[0];
  const name = decodeURIComponent(path).split("/").pop() ?? "";
  return (name.includes(".") ? name.split(".").pop() : "")?.toLowerCase() ?? "";
};

/**
 * A résumé reference the application may carry.
 *
 * Four shapes are legitimate, and `classifyFileRef` is the single place that
 * knows them (src/lib/file-ref.ts):
 *
 *   supabase    a storage key written by /api/files/application-sign-upload — what
 *               every NEW upload produces;
 *   legacy      an http(s) Firebase download URL, from before the migration;
 *   ephemeral   blob: / data:, the demo build's local preview;
 *   none        anything else — not a file.
 *
 * The old test was `/^(https?:|blob:|data:)/`, which predates storage keys and
 * therefore rejected every new upload: the file reached Supabase, the form held
 * its key, and both the client AND this schema on the server then answered
 * "Resume upload did not complete". `isRealFile` in file-ref.ts had already been
 * corrected for exactly this; this validator had not.
 *
 * A storage key is additionally pinned to the `job-applications` module. The key
 * arrives from the browser, and while a candidate cannot create one anywhere
 * else (the upload route derives it from the job), nothing should let the résumé
 * field point at another module's object.
 */
const RESUME_MODULE_PREFIX = "job-applications/";

const resumeUrl = z
  .string({ error: "Resume is required" })
  .trim()
  .min(1, "Resume is required")
  .max(2048)
  .refine((value) => {
    const kind = classifyFileRef(value);
    if (kind === "none") return false;
    // a key must be one of ours, from the résumé module
    return kind !== "supabase" || value.startsWith(RESUME_MODULE_PREFIX);
  }, "Resume upload did not complete")
  .refine(
    // blob: and data: carry no filename; a key or a URL must name an allowed type
    (value) =>
      classifyFileRef(value) === "ephemeral" ||
      (RESUME_EXTENSIONS as readonly string[]).includes(resumeExtension(value)),
    "Resume must be a PDF, DOC or DOCX file"
  );

/** What the candidate submits. Only name, phone and resume are required. */
export const jobApplicationSchema = z.object({
  job: objectId,
  // the `error` argument also covers a key that is missing entirely, which would
  // otherwise report Zod's "expected string, received undefined" to the candidate
  fullName: z.string({ error: "Full name is required" }).trim().min(1, "Full name is required").max(160),
  phone: z
    .string({ error: "Phone number is required" })
    .trim()
    .min(1, "Phone number is required")
    .max(20)
    .refine((value) => /^[0-9+\-\s()]{6,20}$/.test(value), "Enter a valid phone number"),
  resume: resumeUrl,
  email: z.union([z.literal(""), z.string().trim().email("Enter a valid email").max(160)]).optional(),
  qualification: text(240),
  experience: text(120),
  skills: text(1000),
  location: text(160),
  additionalDetails: text(2000),
});

/** One status name: trimmed, inner spaces collapsed, 1 to 40 characters. */
const statusName = z
  .string({ error: "Status name is required" })
  .transform((value) => value.trim().replace(/\s+/g, " "))
  .pipe(z.string().min(1, "Status name is required").max(40, "A status name can be at most 40 characters"));

/**
 * Admin: the only thing an admin changes on an application. Whether the name
 * is one of that job's statuses is checked by the route, which has the job.
 */
export const applicationStatusSchema = z.object({
  status: statusName,
});

/**
 * Admin: a job's whole status list, in order. The first one is what a new
 * application starts as. Names are unique regardless of case, so "Hired" and
 * "hired" cannot both exist and split one stage into two.
 */
export const applicationStatusesSchema = z.object({
  statuses: z
    .array(statusName)
    .min(1, "Keep at least one status")
    .max(MAX_APPLICATION_STATUSES, `A job can have at most ${MAX_APPLICATION_STATUSES} statuses`)
    .refine(
      (names) => new Set(names.map((name) => name.toLowerCase())).size === names.length,
      "Each status name can be used only once"
    ),
});

export type JobInput = z.infer<typeof jobSchema>;
export type JobApplicationInput = z.infer<typeof jobApplicationSchema>;

/** First message from a failed parse, for the one-line form errors. */
export const firstJobIssue = (error: z.ZodError) => error.issues[0]?.message ?? "Please check the form";
