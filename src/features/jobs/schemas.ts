import { z } from "zod";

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
export const APPLICATION_STATUSES = ["Applied", "Shortlisted", "Rejected", "Hired"] as const;

export type JobStatus = (typeof JOB_STATUSES)[number];
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

/* ---------------- job (admin) ---------------- */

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

const resumeUrl = z
  .string({ error: "Resume is required" })
  .trim()
  .min(1, "Resume is required")
  .max(2048)
  .refine((value) => /^(https?:|blob:|data:)/i.test(value), "Resume upload did not complete")
  .refine(
    (value) => value.startsWith("blob:") || value.startsWith("data:") || (RESUME_EXTENSIONS as readonly string[]).includes(resumeExtension(value)),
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

/** Admin: the only thing an admin changes on an application. */
export const applicationStatusSchema = z.object({
  status: z.enum(APPLICATION_STATUSES),
});

export type JobInput = z.infer<typeof jobSchema>;
export type JobApplicationInput = z.infer<typeof jobApplicationSchema>;

/** First message from a failed parse, for the one-line form errors. */
export const firstJobIssue = (error: z.ZodError) => error.issues[0]?.message ?? "Please check the form";
