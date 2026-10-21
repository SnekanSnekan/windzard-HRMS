import { isAdminType, type Session } from "@/server/auth/session";

/*
 * Server-side authorization for /api/*, enforced in proxy.ts before any route
 * runs. Admin = userType "employer" (same as the UI). Employees may read, and may
 * write only the resources their screens write to; everything else is admin-only.
 * Row-level scoping (an employee only touching their own rows) stays in the routes.
 */

/** `prefix` matches the path and anything under it; otherwise the match is exact. */
const PUBLIC: Array<{ method: string; path: string; prefix?: boolean }> = [
  { method: "POST", path: "/api/users/login" },
  { method: "POST", path: "/api/users/register" }, // the route itself limits what an anonymous caller may set
  { method: "POST", path: "/api/users/logout" },
  /*
   * Recruitment: a candidate applies without an account.
   *  - the posting is read by its random publicId, and only while the job is
   *    open (src/app/api/public/jobs/[publicId]);
   *  - the submission validates the body, re-checks that the job is open and
   *    takes no status from the caller (src/app/api/job-applications).
   * Everything else under /api/jobs and /api/job-applications stays behind the
   * admin checks in those routes.
   */
  { method: "GET", path: "/api/public/jobs", prefix: true },
  { method: "POST", path: "/api/job-applications" },
];

/** Prefixes an employee may write to (POST/PUT/DELETE) */
const EMPLOYEE_WRITE = ["/api/tasks", "/api/leave-requests", "/api/payslip-requests", "/api/attendance", "/api/users/change-password"];
/** Employees may delete only their own requests */
const EMPLOYEE_DELETE = ["/api/leave-requests", "/api/payslip-requests"];

const under = (pathname: string, prefix: string) => pathname === prefix || pathname.startsWith(`${prefix}/`);

/** @returns {{ status: number, message: string } | null} null = allowed */
export function authorize(method: string, pathname: string, session: Session | null | undefined) {
  const isPublic = PUBLIC.some(
    (rule) => rule.method === method && (rule.prefix ? under(pathname, rule.path) : rule.path === pathname)
  );
  if (isPublic) return null;
  if (!session) return { status: 401, message: "Please log in to continue" };
  if (isAdminType(session.userType)) return null;
  if (method === "GET" || method === "HEAD") return null;

  // self-service profile edit: the route restricts an employee to their own record and safe fields
  if (method === "PUT" && pathname === "/api/users/register") return null;

  const list = method === "DELETE" ? EMPLOYEE_DELETE : EMPLOYEE_WRITE;
  if (list.some((prefix) => under(pathname, prefix))) return null;
  return { status: 403, message: "You do not have permission to do this" };
}
