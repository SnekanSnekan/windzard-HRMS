import type { Href } from 'expo-router';
import type { IconName } from '../components/icon';
import type { Access } from '../api/types';
import { canAny, isApprover } from './can';

// The app's menu: the dock tabs (max 4, as the Enterprise dock) and the "More" drawer groups.
// Every item follows /api/me/permissions with the web's module keys; a screen not offered here
// is not reachable from the menus (the server still enforces every call).

export type NavItem = { label: string; href: Href & string; icon: IconName; show: (a: Access) => boolean };
export type NavGroup = { id: string; name: string; icon: IconName; items: readonly NavItem[] };

const always = () => true;

export const ITEMS = {
  home: { label: 'Home', href: '/home', icon: 'home', show: always },
  attendance: { label: 'Attendance', href: '/attendance', icon: 'clock', show: (a) => canAny(a, ['SS-ATT:view', 'AT-ATT:view']) },
  requests: { label: 'Requests', href: '/requests', icon: 'inbox', show: (a) => canAny(a, ['SS-LV:view', 'SS-PSL:view', 'LV-REQ:view', 'PY-REQ:view']) },
  payslips: { label: 'Payslips', href: '/payslips', icon: 'rupee', show: (a) => canAny(a, ['SS-PSL:view', 'PY-PSL:view']) },
  tasks: { label: 'Tasks', href: '/tasks', icon: 'task', show: (a) => canAny(a, ['SS-TSK:view', 'TK-TSK:view']) },
  letters: { label: 'Employee Letters', href: '/letters', icon: 'file', show: (a) => canAny(a, ['SS-LTR:view', 'LT-ISS:view']) },
  notices: { label: 'Notices', href: '/notices', icon: 'megaphone', show: always },
  events: { label: 'Events', href: '/events', icon: 'gift', show: always },
  holidays: { label: 'Holidays', href: '/holidays', icon: 'calendar', show: always },
  dashboard: { label: 'Dashboard', href: '/dashboard', icon: 'grid', show: isApprover },
  approvals: { label: 'Approvals', href: '/approvals', icon: 'check', show: (a) => canAny(a, ['LV-REQ:approve', 'PY-REQ:approve']) },
  team: { label: 'Team', href: '/team', icon: 'users', show: (a) => canAny(a, ['AT-ATT:view', 'HR-EMP:view']) },
  profile: { label: 'Profile', href: '/profile', icon: 'user', show: always },
} as const satisfies Record<string, NavItem>;

/*
 * The drawer's contents: the web sidebar's menu (src/ui/layout/navigation.ts) — the same group
 * names, order and pages, minus Letter Templates — with the self-service twin of a link stepping
 * aside (`unless`) for the all-rows one, exactly as the web menu does. Drawn in the Enterprise
 * app's drawer style (components/nav-drawer.tsx).
 */
export type DrawerLink = { label: string; href: string; icon: IconName; perms: readonly string[]; unless?: readonly string[] };
export type DrawerGroup = { id: string; label: string; icon: IconName; links: DrawerLink[] };

const DRAWER_TREE: readonly DrawerGroup[] = [
  {
    id: 'home',
    label: 'Home',
    icon: 'home',
    links: [
      { label: 'Home', href: '/home', icon: 'home', perms: [] },
      // the web's Dashboard page (without its Work Status Report), for everyone as on the web
      { label: 'Dashboard', href: '/dashboard', icon: 'dashboard', perms: [] },
    ],
  },
  {
    id: 'attendance',
    label: 'Attendance',
    icon: 'clock',
    links: [{ label: 'My Attendance', href: '/attendance', icon: 'clock', perms: ['SS-ATT:view', 'AT-ATT:view'] }],
  },
  {
    id: 'people',
    label: 'Users',
    icon: 'users',
    links: [
      { label: 'Users', href: '/users', icon: 'users', perms: ['HR-EMP:view'] },
      { label: 'Attendance', href: '/all-attendance', icon: 'table', perms: ['AT-ATT:view'] },
      { label: 'Leave Requests', href: '/requests?tab=leave', icon: 'inbox', perms: ['LV-REQ:view'] },
      { label: 'Holidays', href: '/holidays', icon: 'calendar', perms: ['LV-POL:view'] },
      { label: 'Approvals', href: '/approvals', icon: 'check', perms: ['LV-REQ:approve', 'PY-REQ:approve'] },
      { label: 'Team today', href: '/team', icon: 'eye', perms: ['AT-ATT:view', 'HR-EMP:view'] },
    ],
  },
  {
    id: 'tasks',
    label: 'Tasks',
    icon: 'clipboard',
    links: [
      { label: 'All Tasks', href: '/tasks', icon: 'task', perms: ['TK-TSK:view'] },
      { label: 'Tasks', href: '/tasks', icon: 'task', perms: ['SS-TSK:view'], unless: ['TK-TSK:view'] },
      { label: 'Experiences', href: '/experiences', icon: 'briefcase', perms: ['TK-MST:view'] },
      { label: 'Status', href: '/task-status', icon: 'list', perms: ['TK-MST:view'] },
    ],
  },
  {
    id: 'sales',
    label: 'Sale Tasks',
    icon: 'chart',
    links: [
      { label: 'Sales Tasks', href: '/sales-tasks', icon: 'chart', perms: ['SL-TSK:view', 'SS-SLS:view'] },
      { label: 'Sales Status', href: '/sales-status', icon: 'list', perms: ['SL-MST:view'] },
      { label: 'Clients', href: '/clients', icon: 'briefcase', perms: ['SL-MST:view'] },
    ],
  },
  {
    id: 'recruitment',
    label: 'Recruitment',
    icon: 'briefcase',
    links: [{ label: 'Job Postings', href: '/jobs', icon: 'briefcase', perms: ['RC-JOB:view'] }],
  },
  {
    id: 'organisation',
    label: 'Organisation',
    icon: 'grid',
    links: [
      { label: 'Departments', href: '/departments', icon: 'folder', perms: ['HR-ORG:view'] },
      { label: 'Designations', href: '/designations', icon: 'user', perms: ['HR-ORG:view'] },
      { label: 'States', href: '/states', icon: 'pin', perms: ['HR-ORG:view'] },
      { label: 'Cities', href: '/cities', icon: 'pin', perms: ['HR-ORG:view'] },
    ],
  },
  {
    id: 'payroll',
    label: 'Payslips',
    icon: 'wallet',
    links: [
      { label: 'All payslips', href: '/payslips', icon: 'rupee', perms: ['PY-PSL:view'] },
      { label: 'Payslips', href: '/payslips', icon: 'rupee', perms: ['SS-PSL:view'], unless: ['PY-PSL:view'] },
      { label: 'Requests', href: '/requests?tab=payslip', icon: 'inbox', perms: ['PY-REQ:view'] },
      { label: 'Internships', href: '/internships', icon: 'file', perms: ['LT-ISS:view'] },
      { label: 'Employee Letters', href: '/letters', icon: 'file', perms: ['LT-ISS:view', 'SS-LTR:view'] },
    ],
  },
  {
    id: 'comms',
    label: 'Notices',
    icon: 'megaphone',
    links: [
      { label: 'All Notices', href: '/notices', icon: 'megaphone', perms: [] },
      { label: 'All Events', href: '/events', icon: 'gift', perms: [] },
      // the web lists Holidays under Users for LV-POL; everyone else reads them here
      { label: 'Holidays', href: '/holidays', icon: 'calendar', perms: [], unless: ['LV-POL:view'] },
    ],
  },
  {
    id: 'admin',
    label: 'Administration',
    icon: 'shield',
    links: [
      { label: 'Roles & permissions', href: '/admin/roles', icon: 'lock', perms: ['AD-ROL:view'] },
      { label: 'Audit log', href: '/admin/audit', icon: 'list', perms: ['AD-AUD:view'] },
    ],
  },
  {
    id: 'requests',
    label: 'Requests',
    icon: 'calendarCheck',
    links: [
      { label: 'Leave Request', href: '/requests?tab=leave', icon: 'calendar', perms: ['SS-LV:view'], unless: ['LV-REQ:view'] },
      { label: 'Payslip Request', href: '/requests?tab=payslip', icon: 'rupee', perms: ['SS-PSL:view'], unless: ['PY-REQ:view'] },
    ],
  },
  {
    id: 'account',
    label: 'Account',
    icon: 'user',
    links: [
      { label: 'Profile', href: '/profile', icon: 'user', perms: [] },
      { label: 'Settings', href: '/settings', icon: 'settings', perms: [] },
    ],
  },
];

const showsLink = (a: Access, l: DrawerLink) =>
  (l.perms.length === 0 || canAny(a, l.perms)) && !(l.unless && canAny(a, l.unless));

/** The drawer one person sees: every link they may open, no empty group (web navigationFor). */
export function drawerFor(access: Access | null | undefined): DrawerGroup[] {
  if (!access) return [];
  return DRAWER_TREE.map((g) => ({
    ...g,
    links: g.links.filter((l) => showsLink(access, l)),
  })).filter((g) => g.links.length);
}

const GROUPS: readonly NavGroup[] = [
  { id: 'mine', name: 'My work', icon: 'briefcase', items: [ITEMS.home, ITEMS.attendance, ITEMS.requests, ITEMS.payslips, ITEMS.tasks, ITEMS.letters] },
  { id: 'manage', name: 'Manage', icon: 'shield', items: [ITEMS.dashboard, ITEMS.approvals, ITEMS.team] },
  { id: 'company', name: 'Company', icon: 'megaphone', items: [ITEMS.notices, ITEMS.events, ITEMS.holidays] },
  { id: 'account', name: 'Account', icon: 'user', items: [ITEMS.profile] },
];

export function navFor(access: Access | null | undefined): NavGroup[] {
  if (!access) return [];
  return GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => i.show(access)) })).filter((g) => g.items.length);
}

export type DockTab = { id: string; label: string; icon: IconName | 'avatar'; href: Href & string; also?: readonly string[] };

/** Employee: Home · Attendance · Requests · Profile. Approver: Home · Approvals · Team · Profile. */
export function dockFor(access: Access | null | undefined): { key: string; tabs: DockTab[] } {
  if (!access) return { key: 'none', tabs: [] };
  const pick = isApprover(access)
    ? [ITEMS.home, ITEMS.approvals, ITEMS.team]
    : [ITEMS.home, ITEMS.attendance, ITEMS.requests];
  const tabs: DockTab[] = pick
    .filter((i) => i.show(access))
    .map((i) => ({ id: i.href.slice(1), label: i.label, icon: i.icon, href: i.href }));
  tabs.push({ id: 'profile', label: 'Profile', icon: 'avatar', href: '/profile' });
  return { key: tabs.map((t) => t.id).join(','), tabs };
}

/** Where a signed-in person lands: Home (the punch card) for everyone; Dashboard is in the menu. */
export const homeFor = (_access: Access | null | undefined): Href & string => '/home';
