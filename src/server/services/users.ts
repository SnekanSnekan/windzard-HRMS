import { isAdminType, type Session } from "@/server/auth/session";
import {
  USER_SEARCH_FIELDS,
  parseUserSort,
  userListQuerySchema,
  type UserListQuery,
} from "@/features/users/schemas";

/*
 * Users list rules (blueprint §5: services hold the business rules).
 *
 * Search, department/status filters, sorting and paging all run in MongoDB, so
 * the browser never downloads the whole collection to page it.
 */

/**
 * Pay, bank and identity fields. Admins see them; everyone else does not
 * (§8: "restrict full-profile reads (bank, Aadhaar, PAN) to admins").
 */
const PRIVATE_FIELDS = [
  "password", "bankName", "accountHolderName", "accountNumber", "ifscCode", "bankBranch", "upiNumber",
  "aadhar", "panNumber", "grossSalaryPerMonth", "grossCtc", "basicSalary", "hra", "conveyance",
  "telephoneAllowance", "otherAllowance", "stipend", "esiNumber", "pfNumber", "esiPercentage",
  "pfPercentage", "tdsPercentage", "lopPerDay", "fatherName", "motherName", "spouseName", "dob",
];

/** Mongoose `.select()` string: the password always goes, the rest only for admins. */
export const userListSelect = (session: Session | null) =>
  (isAdminType(session?.userType) ? ["password"] : PRIVATE_FIELDS).map((field) => `-${field}`).join(" ");

/**
 * A caller-supplied `?fields=` projection, narrowed to what this session may
 * read. Without this, asking for `fields=password,accountNumber` would hand
 * back exactly the columns userListSelect exists to withhold.
 */
export function userFieldProjection(fields: string | null, session: Session | null) {
  if (!fields) return null;
  const denied = new Set(isAdminType(session?.userType) ? ["password"] : PRIVATE_FIELDS);
  const allowed = fields.split(" ").filter((field) => !denied.has(field));
  return allowed.length ? allowed.join(" ") : null;
}

/** ledger #16: user input is matched literally, never as a regular expression. */
const literal = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Paging is opt-in. `/api/users/allusers` with no page/limit still returns the
 * whole list, because about ten pickers (letters, payslips, tasks, sales tasks)
 * read it to fill their dropdowns.
 */
export function parseUserListQuery(searchParams: URLSearchParams) {
  const raw = Object.fromEntries(searchParams.entries());
  const query = userListQuerySchema.parse(raw);
  const paged = searchParams.has("page") || searchParams.has("limit");
  return { query, paged };
}

/** The Mongo filter for a parsed list query. */
export function userListFilter({ q, dept, status }: UserListQuery) {
  const filter: Record<string, unknown> = {};

  if (q) {
    const needle = new RegExp(literal(q), "i");
    filter.$or = USER_SEARCH_FIELDS.map((field) => ({ [field]: needle }));
  }
  if (dept) filter.department = dept;
  if (status === "active") filter.activeStatus = "active";
  // same rule as the Status column: anything set that is not "active" counts as inactive
  if (status === "inactive") filter.activeStatus = { $nin: ["active", "", null] };

  return filter;
}

/** `.sort()` argument; falls back to the legacy newest-first order. */
export function userListSort(query: UserListQuery): Record<string, 1 | -1> {
  const parsed = parseUserSort(query.sort);
  return parsed ? { [parsed.field]: parsed.direction } : { createdAt: -1 };
}

export const userListSkip = (query: UserListQuery) => (query.page - 1) * query.limit;
