import { api } from './client';
import { getPage, PAGE_SIZE, type Page } from '../sales/common';

// Internships — the web's /internships (src/features/letters/internship-*, hrRecords.internships).
//
//   GET    /api/internships?page&limit&q    LT-ISS:view all, SS-LTR:view own
//   GET    /api/internships/:internshipId   LT-ISS:view / own
//   POST   /api/internships   { user, workingFor, internshipLetterType, completionDate?, ... }  LT-ISS:create
//   PUT    /api/internships   { _id, ... }  LT-ISS:edit
//   DELETE /api/internships/:internshipId   LT-ISS:delete

export type InternUser = {
  _id?: string;
  titles?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  mobileNumber?: string;
  joinedDate?: string | null;
  userCode?: string;
  workingFor?: string;
  basicSalary?: string | number;
  hra?: string | number;
  conveyance?: string | number;
  telephoneAllowance?: string | number;
  otherAllowance?: string | number;
  stipend?: string | number;
  designation?: { name?: string } | string | null;
};

export type Internship = {
  _id: string;
  user?: InternUser | null;
  workingFor?: string;
  internshipLetterType?: string;
  institutionName?: string;
  registerNumber?: string;
  completionDate?: string | null;
  department?: { _id?: string; name?: string } | string | null;
  stipend?: string;
  remarks?: string;
  signedBy?: { _id?: string; firstName?: string; lastName?: string; email?: string } | string | null;
  createdAt?: string;
};

export type InternshipInput = {
  user?: string;
  titles?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  mobileNumber?: string;
  remarks?: string;
  workingFor: string;
  institutionName?: string;
  registerNumber?: string;
  stipend?: string;
  internshipLetterType: string;
  signedBy?: string;
  completionDate?: string | null;
  department?: string;
};

/** The web's WORKING FOR choices, verbatim values. */
export const WORKING_FOR = ['Windzard Technologies Private Limited', 'Windzard Ecommerce Private Limited', 'Ternate Souls'] as const;
/** LETTER TYPE: stored values and the web's labels. */
export const LETTER_TYPES = [
  { id: 'joining', label: 'Joining Letter' },
  { id: 'completion', label: 'Completion Letter' },
] as const;

export const internshipKeys = {
  all: ['internships'] as const,
  list: (q: string) => ['internships', 'list', q] as const,
  one: (id: string) => ['internships', 'one', id] as const,
};

export const listInternships = (q: string, page: number): Promise<Page<Internship>> =>
  getPage<Internship>('/api/internships', { q, page, limit: PAGE_SIZE });
export const getInternship = async (id: string) => (await api.get<Internship>(`/api/internships/${id}`)).data ?? null;
export const createInternship = async (body: InternshipInput) => (await api.post<Internship>('/api/internships', body)).message;
export const updateInternship = async (id: string, body: InternshipInput) =>
  (await api.put<Internship>('/api/internships', { _id: id, ...body })).message;
export const deleteInternship = async (id: string) => (await api.delete<null>(`/api/internships/${id}`)).message;

/** The letter type folded to one word, as the web's letterKind ("Joining Letter" → "joining"). */
export const letterKind = (t?: string) => t?.trim().split(/\s+/)[0]?.toLowerCase() ?? '';
export const letterTitle = (t?: string) =>
  letterKind(t) === 'joining' ? 'Joining Letter' : letterKind(t) === 'completion' ? 'Completion Letter' : 'Internship Letter';
