import { api, API_URL } from './client';
import { getPage, PAGE_SIZE, type Page } from '../sales/common';

// Job postings and their applicants — the web's /jobs and /jobs/[id]/applicants
// (src/features/jobs/*, src/server/crud/recruitment.ts).
//
//   GET    /api/jobs?page&limit&q&status          RC-JOB:view   (rows carry applicationCount)
//   GET    /api/jobs/:jobId                       RC-JOB:view
//   POST   /api/jobs   { role, department?, employmentType?, experience?, location?, deadline?, status?, description?, requirements? }  RC-JOB:create
//   PUT    /api/jobs   { _id, ... }               RC-JOB:edit
//   DELETE /api/jobs/:jobId                       RC-JOB:delete
//   PUT    /api/jobs/:jobId/statuses { statuses } RC-JOB:edit   (409 while an applicant still has a removed one)
//   GET    /api/job-applications?job&status&q&page&limit   RC-CAN:view
//   GET    /api/job-applications/:id              RC-CAN:view
//   PUT    /api/job-applications/:id { status }   RC-CAN:edit
//   DELETE /api/job-applications/:id              RC-CAN:delete

export const EMPLOYMENT_TYPES = ['Full Time', 'Part Time', 'Internship', 'Contract', 'Temporary'] as const;
export const JOB_STATUSES = ['open', 'closed'] as const;
export const DEFAULT_APPLICATION_STATUSES = ['Applied', 'Shortlisted', 'Rejected', 'Hired'] as const;
export const MAX_APPLICATION_STATUSES = 20;

export type Job = {
  _id: string;
  role?: string;
  department?: { _id?: string; name?: string } | string | null;
  description?: string;
  requirements?: string;
  experience?: string;
  location?: string;
  employmentType?: string;
  deadline?: string | null;
  status?: 'open' | 'closed';
  publicId?: string;
  image?: string | null;
  applicationStatuses?: string[];
  applicationCount?: number;
  createdAt?: string;
};

export type JobApplication = {
  _id: string;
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
  status?: string;
  createdAt?: string;
};

export type JobInput = {
  role: string;
  department?: string | null;
  employmentType?: string;
  experience?: string;
  location?: string;
  deadline?: string | null;
  status?: 'open' | 'closed';
  description?: string;
  requirements?: string;
};

export const jobKeys = {
  all: ['jobs'] as const,
  list: (q: string, status: string) => ['jobs', 'list', q, status] as const,
  one: (id: string) => ['jobs', 'one', id] as const,
  applicants: (jobId: string, q: string, status: string) => ['jobs', 'applicants', jobId, q, status] as const,
  applicant: (id: string) => ['jobs', 'applicant', id] as const,
};

export const listJobs = (q: string, status: string, page: number): Promise<Page<Job>> =>
  getPage<Job>('/api/jobs', { q, status, page, limit: PAGE_SIZE });
export const getJob = async (id: string) => (await api.get<Job>(`/api/jobs/${id}`)).data ?? null;
export const createJob = async (body: JobInput) => (await api.post<Job>('/api/jobs', body)).message;
export const updateJob = async (id: string, body: JobInput) => (await api.put<Job>('/api/jobs', { _id: id, ...body })).message;
export const deleteJob = async (id: string) => (await api.delete<null>(`/api/jobs/${id}`)).message;
export const saveApplicationStatuses = async (id: string, statuses: string[]) =>
  (await api.put<Job>(`/api/jobs/${id}/statuses`, { statuses })).message;

export const listApplicants = (jobId: string, q: string, status: string, page: number): Promise<Page<JobApplication>> =>
  getPage<JobApplication>('/api/job-applications', { job: jobId, q, status, page, limit: PAGE_SIZE });
export const getApplicant = async (id: string) => (await api.get<JobApplication>(`/api/job-applications/${id}`)).data ?? null;
export const setApplicantStatus = async (id: string, status: string) =>
  (await api.put<JobApplication>(`/api/job-applications/${id}`, { status })).message;
export const deleteApplicant = async (id: string) => (await api.delete<null>(`/api/job-applications/${id}`)).message;

/** A job's applicant statuses, in order (the defaults for a job saved before the list existed). */
export const jobApplicationStatuses = (job: Pick<Job, 'applicationStatuses'> | null | undefined): string[] =>
  job?.applicationStatuses?.length ? job.applicationStatuses : [...DEFAULT_APPLICATION_STATUSES];

/** The public application link: the web app's /apply/<publicId> on the API's host. */
export const applyUrl = (publicId: string) => `${(API_URL || 'https://windzard-hrms-uat.vercel.app').replace(/\/$/, '')}/apply/${publicId}`;

/** A deadline that has passed (the public page stops taking applications). */
export const deadlinePassed = (deadline?: string | null) => Boolean(deadline) && new Date(deadline as string).getTime() < Date.now();
