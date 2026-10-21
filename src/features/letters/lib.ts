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
  /** typed on the letter; blank means use the user's earnings total */
  salary?: string | number;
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
  /** typed on the internship; blank means use the user's earnings total */
  stipend?: string | number;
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
 * The earnings a letter prints: the six per-month parts of the user record,
 * added up.
 *
 * The legacy code added `Number()` of each stored string, so one missing part
 * turned the whole total into NaN and the letter read "Rs.NaN/-" (ledger #39).
 * Every user in the data is missing at least one part, so every letter printed
 * NaN. A part that is absent, blank or not a number now counts as nothing,
 * which is what the letter means by it.
 */
const amount = (value: unknown) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

export function totalSalary(user: LetterUser | null | undefined) {
  return (
    amount(user?.basicSalary) +
    amount(user?.hra) +
    amount(user?.conveyance) +
    amount(user?.telephoneAllowance) +
    amount(user?.otherAllowance) +
    amount(user?.stipend)
  );
}

/**
 * What a letter should print as the amount: the figure typed on the letter
 * when there is one, and the user's earnings total when there is not.
 */
export const letterAmount = (override: unknown, user: LetterUser | null | undefined) => {
  const typed = String(override ?? "").trim();
  return typed === "" ? String(totalSalary(user)) : String(amount(typed));
};

/**
 * The letter type reduced to the one word that identifies it.
 *
 * The forms store the legacy option values ("Offer", "Relieving", "joining",
 * "completion"), but rows written by anything else — the seed script, an
 * import — carry the option *label* instead ("Offer Letter"). The legacy page
 * compared the three casings literally, so those rows matched nothing and the
 * letter simply never opened. Folding the type down to its first word matches
 * both spellings without a data migration.
 */
export const letterKind = (type?: string) => type?.trim().split(/\s+/)[0]?.toLowerCase() ?? "";

/** The type as it is printed in a subject line: "Offer", "Relieving". */
export const letterTypeWord = (type?: string) => {
  const kind = letterKind(type);
  return kind ? kind[0].toUpperCase() + kind.slice(1) : "";
};

/** Letter types that open each viewer */
export const isOfferLetter = (type?: string) => letterKind(type) === "offer";
export const isRelievingLetter = (type?: string) => letterKind(type) === "relieving";

/** Legacy PDF filename, literal braces included (ledger #14: kept) */
export const LETTER_PDF_NAME = "internship_completion{month}.pdf";
