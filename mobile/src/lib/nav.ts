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

/** Employee: Home · Attendance · Requests · Profile. Approver: Dashboard · Approvals · Team · Profile. */
export function dockFor(access: Access | null | undefined): { key: string; tabs: DockTab[] } {
  if (!access) return { key: 'none', tabs: [] };
  const pick = isApprover(access)
    ? [ITEMS.dashboard, ITEMS.approvals, ITEMS.team]
    : [ITEMS.home, ITEMS.attendance, ITEMS.requests];
  const tabs: DockTab[] = pick
    .filter((i) => i.show(access))
    .map((i) => ({ id: i.href.slice(1), label: i.label, icon: i.icon, href: i.href }));
  tabs.push({ id: 'profile', label: 'Profile', icon: 'avatar', href: '/profile' });
  return { key: tabs.map((t) => t.id).join(','), tabs };
}

/** Where a signed-in person lands. */
export const homeFor = (access: Access | null | undefined): Href & string =>
  access && isApprover(access) ? '/dashboard' : '/home';
