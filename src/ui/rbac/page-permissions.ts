import type { Perm } from "@/lib/rbac/can";
import { getModule } from "@/lib/rbac/catalogue";
import { splitPerm } from "@/lib/rbac/can";

/*
 * Which permission opens which page (RBAC blueprint §10, S5) — the browser
 * twin of src/server/rbac/route-permissions.ts.
 *
 * Each entry is an any-of list: a page whose list is not satisfied redirects
 * to /access-denied before it renders, so it never fetches its data. An empty
 * list means every signed-in user. A screen with an "all rows" module and a
 * self-service twin lists both (the screen then picks its scope itself).
 *
 * Matching is by path prefix, most specific pattern first, with `[param]`
 * matching one segment — so /tasks/123/edit is /tasks/[id]/edit, and a retired
 * route such as /tasks/Search falls under /tasks.
 *
 * Deny by default: a page under the app shell that is not declared here is
 * refused. Add a page = add its line.
 *
 * This is convenience: the API refuses the data regardless (proxy.ts).
 */
export const PAGE_PERMISSIONS: Record<string, readonly Perm[]> = {
  "/dashboard": [],
  "/settings": [],
  "/access-denied": [],
  "/profile": ["SS-PRF:view"],

  // People
  "/allusers": ["HR-EMP:view"],
  "/allusers/new": ["HR-EMP:create"],
  "/allusers/[id]/edit": ["HR-EMP:edit"],
  "/attendance": ["AT-ATT:view", "SS-ATT:view"],
  "/leave-requests": ["LV-REQ:view", "SS-LV:view"],
  "/holidays": ["LV-POL:view"],

  // Tasks
  "/tasks": ["TK-TSK:view", "SS-TSK:view"],
  "/tasks/new": ["TK-TSK:create", "SS-TSK:create"],
  "/tasks/[id]/edit": ["TK-TSK:edit", "SS-TSK:edit"],
  "/experiences": ["TK-MST:view"],
  "/status": ["TK-MST:view"],

  // Sales
  "/sales-tasks": ["SL-TSK:view", "SS-SLS:view"],
  "/sales-tasks/status": ["SL-MST:view"],
  "/clients": ["SL-MST:view"],

  // Recruitment
  "/jobs": ["RC-JOB:view"],
  "/jobs/[id]/applicants": ["RC-CAN:view"],

  // Organisation
  "/departments": ["HR-ORG:view"],
  "/designations": ["HR-ORG:view"],
  "/states": ["HR-ORG:view"],
  "/cities": ["HR-ORG:view"],

  // Payslips & letters
  "/payslips": ["PY-PSL:view", "SS-PSL:view"],
  "/payslips/new": ["PY-PSL:create"],
  "/payslips/[id]/edit": ["PY-PSL:edit"],
  "/payslip-requests": ["PY-REQ:view", "SS-PSL:view"],
  "/internships": ["LT-ISS:view", "SS-LTR:view"],
  "/internships/new": ["LT-ISS:create"],
  "/internships/[id]/edit": ["LT-ISS:edit"],
  "/employee-letters": ["LT-ISS:view", "SS-LTR:view"],
  "/employee-letters/new": ["LT-ISS:create"],
  "/employee-letters/[id]/edit": ["LT-ISS:edit"],
  "/letter-templates": ["LT-TPL:view"],

  // Communication
  "/notices": ["CM-NTC:view"],
  "/events": ["CM-NTC:view"],
  "/firebaseuploads": ["CM-NTC:view"],

  // Administration
  "/admin": ["AD-ROL:view", "AD-USR:view", "AD-AUD:view"],
  "/admin/roles": ["AD-ROL:view"],
  "/admin/audit": ["AD-AUD:view"],
  "/admin/users": ["AD-USR:view"],
};

type Compiled = { regex: RegExp; segments: number; perms: readonly Perm[] };

const escape = (s: string) => s.replace(/[.*+?^${}()|\\]/g, "\\$&");

const COMPILED: Compiled[] = Object.entries(PAGE_PERMISSIONS)
  .map(([pattern, perms]) => {
    const segments = pattern.split("/").filter(Boolean);
    const body = segments.map((segment) => (/^\[[^\]]+\]$/.test(segment) ? "/[^/]+" : `/${escape(segment)}`)).join("");
    return { regex: new RegExp(`^${body}(?:/|$)`), segments: segments.length, perms };
  })
  // the most specific pattern wins: /payslips/[id]/edit before /payslips
  .sort((a, b) => b.segments - a.segments);

/** The any-of permissions that open `pathname`, or null when the page is not declared (refused). */
export function pagePermissions(pathname: string): readonly Perm[] | null {
  const path = pathname.replace(/\/+$/, "") || "/";
  return COMPILED.find((entry) => entry.regex.test(path))?.perms ?? null;
}

/** The module named on the access-denied page ("You don't have access to {module name}"). */
export function pageModuleName(pathname: string): string | null {
  const perms = pagePermissions(pathname);
  if (!perms || perms.length === 0) return null;
  const [module] = splitPerm(perms[0]);
  return getModule(module)?.name ?? null;
}
