import { isAdminType, type Session } from "@/server/auth/session";

/*
 * Server-side authorization for /api/*, enforced in proxy.ts before any route
 * runs. Admin = userType "employer" (same as the UI). Employees may read, and may
 * write only the resources their screens write to; everything else is admin-only.
 * Row-level scoping (an employee only touching their own rows) stays in the routes.
 */

const PUBLIC = [
  { method: "POST", path: "/api/users/login" },
  { method: "POST", path: "/api/users/register" }, // the route itself limits what an anonymous caller may set
  { method: "POST", path: "/api/users/logout" },
];

/** Prefixes an employee may write to (POST/PUT/DELETE) */
const EMPLOYEE_WRITE = ["/api/tasks", "/api/leave-requests", "/api/payslip-requests", "/api/attendance", "/api/users/change-password"];
/** Employees may delete only their own requests */
const EMPLOYEE_DELETE = ["/api/leave-requests", "/api/payslip-requests"];

const under = (pathname: string, prefix: string) => pathname === prefix || pathname.startsWith(`${prefix}/`);

/** @returns {{ status: number, message: string } | null} null = allowed */
export function authorize(method: string, pathname: string, session: Session | null | undefined) {
  if (PUBLIC.some((rule) => rule.method === method && rule.path === pathname)) return null;
  if (!session) return { status: 401, message: "Please log in to continue" };
  if (isAdminType(session.userType)) return null;
  if (method === "GET" || method === "HEAD") return null;

  // self-service profile edit: the route restricts an employee to their own record and safe fields
  if (method === "PUT" && pathname === "/api/users/register") return null;

  const list = method === "DELETE" ? EMPLOYEE_DELETE : EMPLOYEE_WRITE;
  if (list.some((prefix) => under(pathname, prefix))) return null;
  return { status: 403, message: "You do not have permission to do this" };
}
