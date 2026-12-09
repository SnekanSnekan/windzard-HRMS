import type { Doc } from "@/features/resources/use-resource";
import { DEFAULT_APPLICATION_STATUSES, type ApplicationStatus, type JobStatus } from "./schemas";

/* Shared shapes and the few helpers both the admin screens and the public page use. */

export type DepartmentRef = { _id?: string; name?: string } | string | null;

export type Job = Doc & {
  role?: string;
  department?: DepartmentRef;
  description?: string;
  requirements?: string;
  experience?: string;
  location?: string;
  employmentType?: string;
  deadline?: string | null;
  status?: JobStatus;
  publicId?: string;
  /** storage key of the job's picture */
  image?: string | null;
  /** public route only: a short-lived link to that picture */
  imageUrl?: string | null;
  /** this job's applicant statuses, in order; the first is where a new application starts */
  applicationStatuses?: string[];
  /** added by GET /api/jobs, counted from the applications collection */
  applicationCount?: number;
};

export type JobApplication = Doc & {
  job?: { _id?: string; role?: string; status?: string; publicId?: string } | string;
  fullName?: string;
  phone?: string;
  resume?: string;
  email?: string;
  qualification?: string;
  experience?: string;
  skills?: string;
  location?: string;
  additionalDetails?: string;
  status?: ApplicationStatus;
};

/** A populated ref reads as its name; an unpopulated one has nothing to show. */
export const refName = (value: DepartmentRef | undefined) =>
  value && typeof value === "object" ? (value.name ?? "") : "";

/** The id behind a ref, whether it arrived populated or as a bare id. */
export const refId = (value: DepartmentRef | undefined) => {
  if (!value) return "";
  return typeof value === "object" ? (value._id ?? "") : value;
};

/** The job id, whether the row arrived populated or not. */
export const jobIdOf = (value: JobApplication["job"]) =>
  value && typeof value === "object" ? (value._id ?? "") : (value ?? "");

/**
 * The shareable link for a posting. Built in the browser so it carries
 * whatever host the admin is actually on — localhost while testing, the real
 * domain in production — rather than a value that has to be configured.
 */
export const applyPath = (publicId: string) => `/apply/${publicId}`;
export const applyUrl = (publicId: string) =>
  typeof window === "undefined" ? applyPath(publicId) : `${window.location.origin}${applyPath(publicId)}`;

/**
 * A job's applicant statuses, in order. A job saved before the list existed,
 * or one whose list was somehow emptied, uses the defaults.
 */
export const jobApplicationStatuses = (job: Pick<Job, "applicationStatuses"> | null | undefined): string[] =>
  job?.applicationStatuses?.length ? job.applicationStatuses : [...DEFAULT_APPLICATION_STATUSES];

/** Dot colour per application status, matching the leave-request badges. */
export const APPLICATION_DOT: Record<string, string> = {
  Applied: "animate-pulse bg-sky-500",
  Shortlisted: "bg-amber-500",
  Rejected: "bg-brand",
  Hired: "bg-emerald-500",
};

/* full class names, so Tailwind keeps them */
const CUSTOM_DOTS = ["bg-violet-500", "bg-cyan-500", "bg-pink-500", "bg-lime-500", "bg-orange-500", "bg-indigo-500", "bg-teal-500", "bg-fuchsia-500"];

/**
 * The dot for any status. The four original names keep their colours; a
 * custom one gets a colour from its name, so it is the same on every screen
 * and does not change when other statuses are added or reordered.
 */
export function statusDot(status: ApplicationStatus | undefined): string {
  const name = status || "Applied";
  if (APPLICATION_DOT[name]) return APPLICATION_DOT[name];
  let hash = 0;
  for (const char of name.toLowerCase()) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return CUSTOM_DOTS[hash % CUSTOM_DOTS.length];
}
