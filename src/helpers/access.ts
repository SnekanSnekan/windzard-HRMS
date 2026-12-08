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
  /*
   * The résumé that accompanies that application. The route takes the job's
   * shareable publicId (never an id or a storage path), re-checks that the
   * posting is open, derives the storage key itself and rate limits by IP, so
   * an anonymous caller can add a file to one open job and nothing else.
   */
  { method: "POST", path: "/api/files/application-upload" },
  /*
   * The same résumé upload, signed-URL form. Vercel refuses a request body at
   * roughly 4.5MB before the function runs, so the proxied route above cannot
   * carry the documented 5MB résumé in production; this one takes only the
   * file's metadata and hands back a single-use Supabase URL the browser PUTs
   * to directly. Identically scoped: the job's publicId must name an open
   * posting, the key is derived from that job, and it is rate limited per IP.
   */
  { method: "POST", path: "/api/files/application-sign-upload" },
  /*
   * NextAuth/Auth.js own endpoints (migration plan §6.7). The handler at
   * src/app/api/auth/[...nextauth]/route.ts serves `session`, `csrf`,
   * `providers`, `signin` and `callback/credentials`; they ARE the sign-in
   * path, so the session gate cannot stand in front of them. Without these two
   * entries login fails entirely (plan R4) — the Phase 1 baseline pins that as
   * case A22.
   *
   * Only GET and POST are opened, which is all NextAuth uses; PUT/PATCH/DELETE
   * under /api/auth stay gated. Nothing else in the app lives under /api/auth,
   * so this grants reachability to the NextAuth handler and nothing more —
   * credential verification still happens inside it, and it is rate limited at
   * the same per-IP and per-account policy as /api/users/login
   * (src/server/auth/credentials.ts).
   */
  { method: "GET", path: "/api/auth", prefix: true },
  { method: "POST", path: "/api/auth", prefix: true },
];

/**
 * Prefixes an employee may write to (POST/PUT/DELETE)
 *
 * `/api/files` covers uploading an attachment and asking for a signed URL —
 * both of which an employee's own screens already do. Neither is a blanket
 * grant: the upload route pins the owner id to the session unless the caller
 * is an admin, and the sign route authorizes every key individually against
 * the matrix in src/server/storage/authorize.ts. DELETE is not listed here, so
 * it stays admin-only via requireAdmin in the route itself.
 */
const EMPLOYEE_WRITE = ["/api/tasks", "/api/leave-requests", "/api/payslip-requests", "/api/attendance", "/api/users/change-password", "/api/files"];

/**
 * Exact paths an employee may write to, where the prefix form would grant more
 * than intended.
 *
 * `/api/sales-tasks` as a prefix would also open `/api/sales-tasks/status`,
 * which is admin-only master data whose route answers `requireAdmin`. The
 * proxy would then permit what the route refuses — the very disagreement this
 * entry exists to remove — so the grant is pinned to the collection itself.
 *
 * The sales-task route already scopes an employee to rows where they are the
 * `assignedTo`, and strips `assignedTo` / `assignedBy` from their update
 * (src/server/crud/hr-records.ts), so this grants editing one's own task and
 * nothing more. DELETE is unaffected: it is checked against EMPLOYEE_DELETE.
 */
const EMPLOYEE_WRITE_EXACT = [
  "/api/sales-tasks",
  // an admin who switched into an employee has to be able to switch back; the
  // route refuses every session that did not begin as an admin's
  "/api/users/accounts",
];

/**
 * Employees may delete only their own requests.
 *
 * The row-level check is in `resourceItemRoute`, which reads the stored owner
 * rather than anything in the request (src/server/crud/resource-route.ts).
 */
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

  if (method !== "DELETE" && EMPLOYEE_WRITE_EXACT.includes(pathname)) return null;

  const list = method === "DELETE" ? EMPLOYEE_DELETE : EMPLOYEE_WRITE;
  if (list.some((prefix) => under(pathname, prefix))) return null;
  return { status: 403, message: "You do not have permission to do this" };
}
