import type { Doc } from "@/features/resources/use-resource";
import type { ApplicationStatus, JobStatus } from "./schemas";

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

/** Dot colour per application status, matching the leave-request badges. */
export const APPLICATION_DOT: Record<ApplicationStatus, string> = {
  Applied: "animate-pulse bg-sky-500",
  Shortlisted: "bg-amber-500",
  Rejected: "bg-brand",
  Hired: "bg-emerald-500",
};
