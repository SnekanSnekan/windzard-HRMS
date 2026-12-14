import {
  Activity,
  Building2,
  CalendarCheck,
  BriefcaseBusiness,
  ClipboardList,
  LayoutDashboard,
  Megaphone,
  Settings,
  ShieldCheck,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

import { canAny, type AccessLike, type Perm } from "@/lib/rbac/can";
import { EMPLOYEE_GRANTS } from "@/lib/rbac/default-matrix";

export type NavLink = { label: string; href: string };
export type NavGroup = {
  id: string;
  label: string;
  icon: LucideIcon;
  /** Rail target: the first link of the group */
  links: NavLink[];
};

/**
 * One link of the navigation tree (RBAC blueprint §10).
 *
 * `perms` is an any-of list: the link shows when the user holds at least one.
 * An empty list means every signed-in user. `unless` hides it again when the
 * user holds any of those — how the self-service twin of a screen ("Leave
 * Request", "Tasks") steps aside for the all-rows one ("Leave Requests",
 * "All Tasks") that the same person also sees.
 */
export type NavTreeLink = NavLink & { perms: readonly Perm[]; unless?: readonly Perm[] };
export type NavTreeGroup = Omit<NavGroup, "links"> & { links: NavTreeLink[] };

/*
 * The ONE navigation tree. Labels and routes carried over from
 * LayoutProvider.tsx (admin_items / employee_items); which of them a person
 * sees now follows their permissions, not their user type. The order is the
 * admin's menu as it always was, then Administration, then the employee's
 * Requests group — so both system roles see exactly the menu they had
 * (Admin additionally gets Administration).
 */
export const navigationTree: NavTreeGroup[] = [
  { id: "home", label: "Home", icon: LayoutDashboard, links: [{ label: "Home", href: "/dashboard", perms: [] }] },
  {
    id: "people",
    label: "Users",
    icon: Users,
    links: [
      { label: "Users", href: "/allusers", perms: ["HR-EMP:view"] },
      { label: "Attendance", href: "/attendance", perms: ["AT-ATT:view"] },
      { label: "Leave Requests", href: "/leave-requests", perms: ["LV-REQ:view"] },
      { label: "Holidays", href: "/holidays", perms: ["LV-POL:view"] },
    ],
  },
  {
    id: "tasks",
    label: "Tasks",
    icon: ClipboardList,
    links: [
      { label: "All Tasks", href: "/tasks", perms: ["TK-TSK:view"] },
      { label: "Tasks", href: "/tasks", perms: ["SS-TSK:view"], unless: ["TK-TSK:view"] },
      { label: "Experiences", href: "/experiences", perms: ["TK-MST:view"] },
      { label: "Status", href: "/status", perms: ["TK-MST:view"] },
    ],
  },
  {
    id: "sales",
    label: "Sale Tasks",
    icon: Activity,
    links: [
      { label: "Sales Tasks", href: "/sales-tasks", perms: ["SL-TSK:view"] },
      { label: "Sales Status", href: "/sales-tasks/status", perms: ["SL-MST:view"] },
      { label: "Clients", href: "/clients", perms: ["SL-MST:view"] },
    ],
  },
  {
    id: "recruitment",
    label: "Recruitment",
    icon: BriefcaseBusiness,
    links: [{ label: "Job Postings", href: "/jobs", perms: ["RC-JOB:view"] }],
  },
  {
    id: "organisation",
    label: "Organisation",
    icon: Building2,
    links: [
      { label: "Departments", href: "/departments", perms: ["HR-ORG:view"] },
      { label: "Designations", href: "/designations", perms: ["HR-ORG:view"] },
      { label: "States", href: "/states", perms: ["HR-ORG:view"] },
      { label: "Cities", href: "/cities", perms: ["HR-ORG:view"] },
    ],
  },
  {
    id: "payroll",
    label: "Payslips",
    icon: Wallet,
    links: [
      { label: "All payslips", href: "/payslips", perms: ["PY-PSL:view"] },
      { label: "Requests", href: "/payslip-requests", perms: ["PY-REQ:view"] },
      { label: "Internships", href: "/internships", perms: ["LT-ISS:view"] },
      { label: "Employee Letters", href: "/employee-letters", perms: ["LT-ISS:view"] },
      { label: "Letter Templates", href: "/letter-templates", perms: ["LT-TPL:view"] },
    ],
  },
  {
    id: "comms",
    label: "Notices",
    icon: Megaphone,
    links: [
      { label: "All Notices", href: "/notices", perms: ["CM-NTC:view"] },
      { label: "All Events", href: "/events", perms: ["CM-NTC:view"] },
    ],
  },
  {
    id: "admin",
    label: "Administration",
    icon: ShieldCheck,
    links: [
      { label: "Roles & permissions", href: "/admin/roles", perms: ["AD-ROL:view"] },
      { label: "Audit log", href: "/admin/audit", perms: ["AD-AUD:view"] },
    ],
  },
  {
    // the self-service twins of Leave Requests and Requests (payslips)
    id: "requests",
    label: "Requests",
    icon: CalendarCheck,
    links: [
      { label: "Leave Request", href: "/leave-requests", perms: ["SS-LV:view"], unless: ["LV-REQ:view"] },
      { label: "Payslip Request", href: "/payslip-requests", perms: ["SS-PSL:view"], unless: ["PY-REQ:view"] },
    ],
  },
];

/** May this user see this link? Pure, so it is shared by the shell and the tests. */
export const showsLink = (access: AccessLike | null | undefined, link: NavTreeLink): boolean =>
  Boolean(access) &&
  (link.perms.length === 0 || canAny(access, link.perms)) &&
  !(link.unless && canAny(access, link.unless));

/**
 * The menu one user sees: every link they may open, and no group left with
 * nothing in it. Nothing at all while the permissions are unknown.
 */
export function navigationFor(access: AccessLike | null | undefined, tree: NavTreeGroup[] = navigationTree): NavGroup[] {
  return tree
    .map((group) => ({
      ...group,
      links: group.links.filter((link) => showsLink(access, link)).map(({ label, href }) => ({ label, href })),
    }))
    .filter((group) => group.links.length > 0);
}

/** The two system roles' menus, for the marketing page and the tests. */
export const adminNavigation: NavGroup[] = navigationFor({ superAdmin: true, grants: {} });
export const employeeNavigation: NavGroup[] = navigationFor({ superAdmin: false, grants: EMPLOYEE_GRANTS });

/** Account pages, shown at the bottom of the rail/panel and findable in the top-bar search. */
export const utilityNavigation: (NavLink & { icon: LucideIcon })[] = [
  { label: "Settings", href: "/settings", icon: Settings },
];

/** Reachable from the avatar menu and the search, not listed in the rail. */
export const accountLinks: NavLink[] = [
  { label: "Profile", href: "/profile" },
  { label: "Settings", href: "/settings" },
];
