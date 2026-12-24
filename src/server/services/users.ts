import { can, type Session } from "@/server/auth/session";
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
 * Field visibility on a user record (§8, RBAC blueprint §9):
 *   password                 never returned, to anyone
 *   PAY_FIELDS               salary and bank: HR-PAY:view only
 *   IDENTITY_FIELDS          Aadhaar, PAN, parents, DOB: HR-EMP:view only
 * With the two system roles this is the old rule: Admin sees both groups, an
 * Employee neither.
 */
export const PAY_FIELDS = [
  "bankName", "accountHolderName", "accountNumber", "ifscCode", "bankBranch", "upiNumber",
  "grossSalaryPerMonth", "grossCtc", "basicSalary", "hra", "conveyance", "telephoneAllowance",
  "otherAllowance", "stipend", "esiNumber", "pfNumber", "esiPercentage", "pfPercentage",
  "tdsPercentage", "lopPerDay",
] as const;

export const IDENTITY_FIELDS = ["aadhar", "panNumber", "fatherName", "motherName", "spouseName", "dob"] as const;

/** The user fields this session may NOT read. */
export function hiddenUserFields(session: Session | null): string[] {
  return [
    "password",
    ...(can(session, "HR-PAY", "view") ? [] : PAY_FIELDS),
    ...(can(session, "HR-EMP", "view") ? [] : IDENTITY_FIELDS),
  ];
}

/** Mongoose `.select()` string: the password always goes, the rest by permission. */
export const userListSelect = (session: Session | null) =>
  hiddenUserFields(session).map((field) => `-${field}`).join(" ");

/**
 * A caller-supplied `?fields=` projection, narrowed to what this session may
 * read. Without this, asking for `fields=password,accountNumber` would hand
 * back exactly the columns userListSelect exists to withhold.
 */
export function userFieldProjection(fields: string | null, session: Session | null) {
  if (!fields) return null;
  const denied = new Set(hiddenUserFields(session));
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
export function userListFilter({ q, dept, status, designation, location, role, jobType, shift, workingFor, joinedFrom, joinedTo }: UserListQuery) {
  const filter: Record<string, unknown> = {};

  if (q) {
    const needle = new RegExp(literal(q), "i");
    filter.$or = USER_SEARCH_FIELDS.map((field) => ({ [field]: needle }));
  }
  if (dept) filter.department = dept;
  if (status === "active") filter.activeStatus = "active";
  // same rule as the Status column: anything set that is not "active" counts as inactive
  if (status === "inactive") filter.activeStatus = { $nin: ["active", "", null] };
  if (designation) filter.designation = designation;
  if (location) filter.workLocation = location;
  // holds that role (an account the RBAC migration never touched has no roleIds yet)
  if (role) filter.roleIds = role;
  if (jobType) filter.jobType = jobType;
  if (shift) filter.workingShift = shift;
  if (workingFor) filter.workingFor = workingFor;
  // the days are read as UTC, the same as the attendance date filters; `to` covers that whole day
  if (joinedFrom || joinedTo) {
    filter.joinedDate = {
      ...(joinedFrom ? { $gte: new Date(`${joinedFrom}T00:00:00.000Z`) } : {}),
      ...(joinedTo ? { $lte: new Date(`${joinedTo}T23:59:59.999Z`) } : {}),
    };
  }

  return filter;
}

/** `.sort()` argument; falls back to the legacy newest-first order. */
export function userListSort(query: UserListQuery): Record<string, 1 | -1> {
  const parsed = parseUserSort(query.sort);
  return parsed ? { [parsed.field]: parsed.direction } : { createdAt: -1 };
}

export const userListSkip = (query: UserListQuery) => (query.page - 1) * query.limit;
