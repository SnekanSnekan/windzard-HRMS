import {
  Activity,
  Building2,
  CalendarCheck,
  BriefcaseBusiness,
  ClipboardList,
  LayoutDashboard,
  Megaphone,
  Settings,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export type NavLink = { label: string; href: string };
export type NavGroup = {
  id: string;
  label: string;
  icon: LucideIcon;
  /** Rail target: the first link of the group */
  links: NavLink[];
};

// Labels and routes carried over from LayoutProvider.tsx (admin_items / employee_items).
export const adminNavigation: NavGroup[] = [
  { id: "home", label: "Home", icon: LayoutDashboard, links: [{ label: "Home", href: "/dashboard" }] },
  {
    id: "people",
    label: "Users",
    icon: Users,
    links: [
      { label: "Users", href: "/allusers" },
      { label: "Attendance", href: "/attendance" },
      { label: "Leave Requests", href: "/leave-requests" },
      { label: "Holidays", href: "/holidays" },
    ],
  },
  {
    id: "tasks",
    label: "Tasks",
    icon: ClipboardList,
    links: [
      { label: "All Tasks", href: "/tasks" },
      { label: "Experiences", href: "/experiences" },
      { label: "Status", href: "/status" },
    ],
  },
  {
    id: "sales",
    label: "Sale Tasks",
    icon: Activity,
    links: [
      { label: "Sales Tasks", href: "/sales-tasks" },
      { label: "Sales Status", href: "/sales-tasks/status" },
      { label: "Clients", href: "/clients" },
    ],
  },
  {
    id: "recruitment",
    label: "Recruitment",
    icon: BriefcaseBusiness,
    links: [{ label: "Job Postings", href: "/jobs" }],
  },
  {
    id: "organisation",
    label: "Organisation",
    icon: Building2,
    links: [
      { label: "Departments", href: "/departments" },
      { label: "Designations", href: "/designations" },
      { label: "States", href: "/states" },
      { label: "Cities", href: "/cities" },
    ],
  },
  {
    id: "payroll",
    label: "Payslips",
    icon: Wallet,
    links: [
      { label: "All payslips", href: "/payslips" },
      { label: "Requests", href: "/payslip-requests" },
      { label: "Internships", href: "/internships" },
      { label: "Employee Letters", href: "/employee-letters" },
      { label: "Letter Templates", href: "/letter-templates" },
    ],
  },
  {
    id: "comms",
    label: "Notices",
    icon: Megaphone,
    links: [
      { label: "All Notices", href: "/notices" },
      { label: "All Events", href: "/events" },
    ],
  },
];

export const employeeNavigation: NavGroup[] = [
  { id: "home", label: "Home", icon: LayoutDashboard, links: [{ label: "Home", href: "/dashboard" }] },
  { id: "tasks", label: "Tasks", icon: ClipboardList, links: [{ label: "Tasks", href: "/tasks" }] },
  {
    id: "requests",
    label: "Requests",
    icon: CalendarCheck,
    links: [
      { label: "Leave Request", href: "/leave-requests" },
      { label: "Payslip Request", href: "/payslip-requests" },
    ],
  },
];

/** Account pages, shown at the bottom of the rail/panel and findable in the top-bar search. */
export const utilityNavigation: (NavLink & { icon: LucideIcon })[] = [
  { label: "Settings", href: "/settings", icon: Settings },
];

/** Reachable from the avatar menu and the search, not listed in the rail. */
export const accountLinks: NavLink[] = [
  { label: "Profile", href: "/profile" },
  { label: "Settings", href: "/settings" },
];
