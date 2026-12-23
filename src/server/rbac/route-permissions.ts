/*
 * Every API route × method, and who may reach it (blueprint §9.1).
 *
 * Keys are the route's folder under src/app, in Next's own syntax, so a key is
 * exactly the file it governs: "/api/leave-requests/[leaveRequestId]" is
 * src/app/api/leave-requests/[leaveRequestId]/route.ts.
 * tests/rbac/route-coverage.test.ts walks src/app/api and FAILS for any
 * exported handler that has no entry here, and for any entry with no handler.
 *
 * A declaration is one of:
 *   "public"         no session needed (the route limits what an anonymous caller may do)
 *   "authenticated"  any signed-in user; the route itself scopes what they see
 *   Perm[]           signed in AND holding AT LEAST ONE of these. The proxy
 *                    checks this coarse gate; the route then applies the exact
 *                    rule (e.g. LV-REQ:view → every row, SS-LV:view → own rows).
 *
 * proxy.ts → src/helpers/access.ts authorize() enforces it before any route
 * runs; the route enforces it again with requirePermission(). Deny by default:
 * an /api path or method that is not declared here is refused.
 */
import type { Perm } from "@/lib/rbac/can";

export type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
export type RouteAccess = "public" | "authenticated" | readonly Perm[];
export type RouteDeclaration = Partial<Record<Method, RouteAccess>>;

/** CRUD on a master-data collection: everyone reads (pickers), the module writes. */
const masterCollection = (module: string): RouteDeclaration => ({
  GET: "authenticated",
  POST: [`${module}:create` as Perm],
  PUT: [`${module}:edit` as Perm],
});
const masterItem = (module: string): RouteDeclaration => ({ DELETE: [`${module}:delete` as Perm] });

/** An "all rows" module paired with its self-service module. */
const owned = (all: string, self: string, a: string, s: string = a): Perm[] => [`${all}:${a}` as Perm, `${self}:${s}` as Perm];

export const ROUTE_PERMISSIONS: Record<string, RouteDeclaration> = {
  // ── Auth & session ──────────────────────────────────────────────────
  "/api/auth/[...nextauth]": { GET: "public", POST: "public" },
  "/api/users/login": { POST: "public" },
  "/api/users/logout": { POST: "public" },
  "/api/users/currentuser": { GET: "authenticated" },
  "/api/users/change-password": { POST: "authenticated" },
  "/api/me/permissions": { GET: "authenticated" },
  // the HRMS mobile app (MOBILE-APP-PLAN.md B1/B2): bearer token instead of cookie
  "/api/mobile/auth/login": { POST: "public" },
  "/api/mobile/auth/logout": { POST: "public" },
  "/api/mobile/session": { GET: "authenticated" },

  // ── Users ───────────────────────────────────────────────────────────
  // POST: anonymous self sign-up, or HR-EMP:create (the route decides which)
  "/api/users/register": { POST: "public", PUT: ["HR-EMP:edit", "SS-PRF:edit"] },
  "/api/users": { GET: ["HR-DIR:view", "HR-EMP:view"] },
  "/api/users/allusers": { GET: ["HR-DIR:view", "HR-EMP:view"] },
  "/api/users/[userId]": { GET: ["HR-EMP:view", "SS-PRF:view"], DELETE: ["HR-EMP:delete"] },
  "/api/users/[userId]/roles": { GET: ["AD-USR:view"], PUT: ["AD-USR:edit"] },
  // Switch user: the route checks AD-USR:edit on the user behind the session
  "/api/users/accounts": { GET: "authenticated", POST: "authenticated" },

  // ── RBAC administration ─────────────────────────────────────────────
  "/api/rbac/catalogue": { GET: ["AD-ROL:view", "AD-USR:view"] },
  "/api/rbac/audit": { GET: ["AD-AUD:view"] },
  "/api/roles": { GET: ["AD-ROL:view", "AD-USR:view"], POST: ["AD-ROL:create"] },
  "/api/roles/[roleId]": { GET: ["AD-ROL:view", "AD-USR:view"], PATCH: ["AD-ROL:edit"], DELETE: ["AD-ROL:delete"] },
  "/api/roles/[roleId]/permissions": { PUT: ["AD-ROL:edit"] },

  // ── Organisation & master data ──────────────────────────────────────
  "/api/states": masterCollection("HR-ORG"),
  "/api/states/[stateId]": masterItem("HR-ORG"),
  "/api/cities": masterCollection("HR-ORG"),
  "/api/cities/[cityId]": masterItem("HR-ORG"),
  "/api/departments": masterCollection("HR-ORG"),
  "/api/departments/[departmentId]": masterItem("HR-ORG"),
  "/api/designations": masterCollection("HR-ORG"),
  "/api/designations/[designationId]": masterItem("HR-ORG"),
  "/api/holidays": masterCollection("LV-POL"),
  "/api/holidays/[holidayId]": masterItem("LV-POL"),
  "/api/experiences": masterCollection("TK-MST"),
  "/api/experiences/[experienceId]": masterItem("TK-MST"),
  "/api/status": masterCollection("TK-MST"),
  "/api/status/[statusId]": masterItem("TK-MST"),
  "/api/sales-tasks/status": masterCollection("SL-MST"),
  "/api/sales-tasks/status/[statusId]": masterItem("SL-MST"),
  "/api/clients": masterCollection("SL-MST"),
  "/api/clients/[clientId]": masterItem("SL-MST"),
  "/api/notices": masterCollection("CM-NTC"),
  "/api/notices/[noticeId]": masterItem("CM-NTC"),
  "/api/events": masterCollection("CM-NTC"),
  "/api/events/[eventId]": masterItem("CM-NTC"),

  // ── Attendance & leave ──────────────────────────────────────────────
  // employee punches after Office In are PUTs on their own day: SS-ATT:create
  "/api/attendance": {
    GET: owned("AT-ATT", "SS-ATT", "view"),
    POST: owned("AT-ATT", "SS-ATT", "create"),
    PUT: owned("AT-ATT", "SS-ATT", "edit", "create"),
  },
  "/api/attendance/[attendanceId]": { GET: owned("AT-ATT", "SS-ATT", "view"), DELETE: ["AT-ATT:delete"] },
  "/api/attendance/todayattendance": { GET: owned("AT-ATT", "SS-ATT", "view") },
  "/api/attendance/todayattendance/[todayattendanceId]": { GET: owned("AT-ATT", "SS-ATT", "view") },
  "/api/leave-requests": {
    GET: owned("LV-REQ", "SS-LV", "view"),
    POST: owned("LV-REQ", "SS-LV", "create"),
    PUT: ["LV-REQ:edit", "LV-REQ:approve", "SS-LV:edit"],
  },
  "/api/leave-requests/[leaveRequestId]": { GET: owned("LV-REQ", "SS-LV", "view"), DELETE: owned("LV-REQ", "SS-LV", "delete") },

  // ── Payslips & letters ──────────────────────────────────────────────
  "/api/payslip-requests": {
    GET: owned("PY-REQ", "SS-PSL", "view"),
    POST: owned("PY-REQ", "SS-PSL", "create"),
    PUT: ["PY-REQ:edit", "PY-REQ:approve", "SS-PSL:edit"],
  },
  "/api/payslip-requests/[payslipReqId]": { GET: owned("PY-REQ", "SS-PSL", "view"), DELETE: owned("PY-REQ", "SS-PSL", "delete") },
  "/api/payslips": { GET: owned("PY-PSL", "SS-PSL", "view"), POST: ["PY-PSL:create"], PUT: ["PY-PSL:edit"] },
  "/api/payslips/[payslipId]": { GET: owned("PY-PSL", "SS-PSL", "view"), DELETE: ["PY-PSL:delete"] },
  "/api/employee-letters": { GET: owned("LT-ISS", "SS-LTR", "view"), POST: ["LT-ISS:create"], PUT: ["LT-ISS:edit"] },
  "/api/employee-letters/[employeeLetterId]": { GET: owned("LT-ISS", "SS-LTR", "view"), DELETE: ["LT-ISS:delete"] },
  "/api/internships": { GET: owned("LT-ISS", "SS-LTR", "view"), POST: ["LT-ISS:create"], PUT: ["LT-ISS:edit"] },
  "/api/internships/[internshipId]": { GET: owned("LT-ISS", "SS-LTR", "view"), DELETE: ["LT-ISS:delete"] },
  // read by anyone printing their own letter; issuing one is LT-ISS
  "/api/letter-snapshots": { GET: "authenticated", POST: ["LT-ISS:create"] },
  "/api/letter-templates": { GET: "authenticated", POST: ["LT-TPL:create", "LT-TPL:edit"] },

  // ── Tasks ───────────────────────────────────────────────────────────
  "/api/tasks": {
    GET: owned("TK-TSK", "SS-TSK", "view"),
    POST: owned("TK-TSK", "SS-TSK", "create"),
    PUT: owned("TK-TSK", "SS-TSK", "edit"),
    DELETE: ["TK-TSK:delete"],
  },
  "/api/tasks/[taskId]": { GET: owned("TK-TSK", "SS-TSK", "view"), DELETE: ["TK-TSK:delete"] },
  "/api/tasks/employee-tasks": { POST: owned("TK-TSK", "SS-TSK", "create") },
  "/api/tasks/taskStats": { GET: owned("TK-TSK", "SS-TSK", "view") },
  "/api/tasks/taskStats/[taskId]": { GET: owned("TK-TSK", "SS-TSK", "view") },
  "/api/tasks/tracker": {
    GET: owned("TK-TSK", "SS-TSK", "view"),
    POST: owned("TK-TSK", "SS-TSK", "edit"),
    PUT: owned("TK-TSK", "SS-TSK", "edit"),
  },
  "/api/tasks/tracker/[taskId]": { GET: owned("TK-TSK", "SS-TSK", "view") },

  // ── Sales ───────────────────────────────────────────────────────────
  "/api/sales-tasks": { GET: owned("SL-TSK", "SS-SLS", "view"), POST: ["SL-TSK:create"], PUT: owned("SL-TSK", "SS-SLS", "edit") },
  "/api/sales-tasks/[salesTaskId]": { GET: owned("SL-TSK", "SS-SLS", "view"), DELETE: ["SL-TSK:delete"] },

  // ── Recruitment ─────────────────────────────────────────────────────
  "/api/jobs": { GET: ["RC-JOB:view"], POST: ["RC-JOB:create"], PUT: ["RC-JOB:edit"] },
  "/api/jobs/[jobId]": { GET: ["RC-JOB:view"], DELETE: ["RC-JOB:delete"] },
  "/api/jobs/[jobId]/statuses": { PUT: ["RC-JOB:edit"] },
  "/api/public/jobs/[publicId]": { GET: "public" },
  // POST: a candidate applying, with no account
  "/api/job-applications": { GET: ["RC-CAN:view"], POST: "public" },
  "/api/job-applications/[applicationId]": { GET: ["RC-CAN:view"], PUT: ["RC-CAN:edit"], DELETE: ["RC-CAN:delete"] },

  // ── Files ───────────────────────────────────────────────────────────
  // every key is authorized per module and owner in src/server/storage/authorize.ts
  "/api/files/upload": { POST: "authenticated" },
  "/api/files/sign-upload": { POST: "authenticated" },
  "/api/files/sign": { POST: "authenticated" },
  "/api/files/[...key]": { DELETE: "authenticated" },
  "/api/files/application-upload": { POST: "public" },
  "/api/files/application-sign-upload": { POST: "public" },
};

/* ------------------------------------------------------------------ *
 * Matching a request path to its declaration
 * ------------------------------------------------------------------ */

type Compiled = { key: string; regex: RegExp; staticSegments: number; declaration: RouteDeclaration };

const escape = (s: string) => s.replace(/[.*+?^${}()|\\]/g, "\\$&");

function compile(key: string, declaration: RouteDeclaration): Compiled {
  const segments = key.split("/").filter(Boolean);
  const pattern = segments
    .map((segment) => {
      if (/^\[\.\.\.[^\]]+\]$/.test(segment)) return "(?:/.+)";
      if (/^\[[^\]]+\]$/.test(segment)) return "/[^/]+";
      return `/${escape(segment)}`;
    })
    .join("");
  return {
    key,
    regex: new RegExp(`^${pattern}/?$`),
    staticSegments: segments.filter((s) => !s.startsWith("[")).length,
    declaration,
  };
}

/** Static segments win over dynamic ones, as in Next's router (/users/allusers before /users/[userId]). */
const COMPILED: Compiled[] = Object.entries(ROUTE_PERMISSIONS)
  .map(([key, declaration]) => compile(key, declaration))
  .sort((a, b) => b.staticSegments - a.staticSegments);

/** The declaration for a request path, or null when no route is declared for it. */
export function findRoute(pathname: string): { key: string; declaration: RouteDeclaration } | null {
  const hit = COMPILED.find((route) => route.regex.test(pathname));
  return hit ? { key: hit.key, declaration: hit.declaration } : null;
}

/** HEAD is answered as GET. */
export function routeAccess(method: string, pathname: string): RouteAccess | null {
  const route = findRoute(pathname);
  if (!route) return null;
  const m = (method === "HEAD" ? "GET" : method) as Method;
  return route.declaration[m] ?? null;
}
