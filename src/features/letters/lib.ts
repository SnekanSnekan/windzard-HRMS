/**
 * Shared types and the legacy formatting rules of the letter screens (module 12).
 */
import type { Doc } from "@/features/resources/use-resource";

export type NamedRef = { _id: string; name?: string } | null | undefined;

/** A user as GET /api/employee-letters, /api/internships and /api/users/allusers return it */
export type LetterUser = Doc & {
  titles?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  mobileNumber?: string;
  userCode?: string;
  role?: string;
  joinedDate?: string;
  workingShift?: string;
  workingFor?: string;
  designation?: NamedRef;
  workLocation?: NamedRef | string;
  basicSalary?: string | number;
  hra?: string | number;
  conveyance?: string | number;
  telephoneAllowance?: string | number;
  otherAllowance?: string | number;
  stipend?: string | number;
};

export type EmployeeLetter = Doc & {
  user?: LetterUser | null;
  letterType?: string;
  signedBy?: LetterUser | null;
  relievedDate?: string | null;
  reason?: string;
};

export type Internship = Doc & {
  user?: LetterUser | null;
  workingFor?: string;
  internshipLetterType?: string;
  institutionName?: string;
  registerNumber?: string;
  completionDate?: string | null;
  department?: (Doc & { name?: string }) | null;
  remarks?: string | null;
  signedBy?: LetterUser | null;
};

export const refId = (value: unknown) =>
  value && typeof value === "object" && "_id" in value ? String((value as Doc)._id) : typeof value === "string" ? value : "";

export const refName = (value: unknown) =>
  value && typeof value === "object" && "name" in value ? String((value as { name?: string }).name ?? "") : "";

function parse(value: string | null | undefined) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * The letters' local `formatDate`: YYYY-MM-DD from local-time getters.
 * A missing date shows "-" instead of NaN-NaN-NaN / 1970-01-01 (ledger #44).
 */
export function ymd(value: string | null | undefined) {
  const date = parse(value);
  if (!date) return "-";
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/**
 * helpers `formatDateAlphabetic`: the viewer's browser locale, e.g. "June 2, 2025"
 * (ledger #51: kept). A missing date shows "-" instead of "Invalid Date" (#44).
 */
export function longDate(value: string | null | undefined) {
  const date = parse(value);
  return date ? date.toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" }) : "-";
}

/**
 * `totalSalary` exactly as the legacy letters add it: Number() of each stored
 * string, so one missing part gives NaN (`Rs.NaN/-`, ledger #39: kept).
 */
export function totalSalary(user: LetterUser | null | undefined) {
  return (
    Number(user?.basicSalary) +
    Number(user?.hra) +
    Number(user?.conveyance) +
    Number(user?.telephoneAllowance) +
    Number(user?.otherAllowance) +
    Number(user?.stipend)
  );
}

/** Letter types that open each viewer (the legacy page matched these three casings exactly) */
export const isOfferLetter = (type?: string) => type === "offer" || type === "Offer" || type === "OFFER";
export const isRelievingLetter = (type?: string) => type === "relieving" || type === "Relieving" || type === "RELIEVING";

/** Legacy PDF filename, literal braces included (ledger #14: kept) */
export const LETTER_PDF_NAME = "internship_completion{month}.pdf";
