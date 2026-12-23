import type { Access, User } from '../api/types';

// Demo people and their permissions. The employee holds exactly the web's Employee system role
// (src/lib/rbac/default-matrix.ts EMPLOYEE_GRANTS); the HR manager is a super admin, as the
// web's Admin role. Domain mock files read `currentUserId()` to scope "my" records.

export const EMPLOYEE_GRANTS = {
  'HR-DIR': ['view'],
  'SS-PRF': ['view', 'edit'],
  'SS-ATT': ['view', 'create'],
  'SS-LV': ['view', 'create', 'edit', 'delete'],
  'SS-PSL': ['view', 'create', 'edit', 'delete'],
  'SS-TSK': ['view', 'create', 'edit'],
  'SS-SLS': ['view', 'edit'],
  'SS-LTR': ['view'],
} as const;

export type DemoAccount = { user: User; password: string; access: Access; roleLabel: string };

export const DEMO_ACCOUNTS: readonly DemoAccount[] = [
  {
    roleLabel: 'Employee',
    password: 'demo1234',
    access: { superAdmin: false, grants: EMPLOYEE_GRANTS },
    user: {
      _id: '66a1f0c2b7e4a1d2c3f40001',
      firstName: 'Priya',
      lastName: 'Sharma',
      email: 'priya@windzard.in',
      mobileNumber: '98765 43210',
      userType: 'employee',
      employeeId: 'WZ-0142',
      department: { _id: '66a1f0c2b7e4a1d2c3f4d001', name: 'Technology' },
      designation: { _id: '66a1f0c2b7e4a1d2c3f4e001', name: 'UI Designer' },
      dateOfJoining: '2024-06-03',
    },
  },
  {
    roleLabel: 'HR / Admin',
    password: 'demo1234',
    access: { superAdmin: true, grants: {} },
    user: {
      _id: '66a1f0c2b7e4a1d2c3f40002',
      firstName: 'Arun',
      lastName: 'Kumar',
      email: 'arun@windzard.in',
      mobileNumber: '98400 11223',
      userType: 'employer',
      employeeId: 'WZ-0007',
      department: { _id: '66a1f0c2b7e4a1d2c3f4d002', name: 'Human Resources' },
      designation: { _id: '66a1f0c2b7e4a1d2c3f4e002', name: 'HR Manager' },
      dateOfJoining: '2021-01-11',
    },
  },
];

/** A few more people, for team views and approvals. */
export const DEMO_COLLEAGUES: readonly User[] = [
  { _id: '66a1f0c2b7e4a1d2c3f40003', firstName: 'Karthik', lastName: 'Raja', email: 'karthik@windzard.in', employeeId: 'WZ-0118', designation: { _id: 'd3', name: 'Frontend Developer' }, department: { _id: 'd1', name: 'Technology' } },
  { _id: '66a1f0c2b7e4a1d2c3f40004', firstName: 'Divya', lastName: 'Menon', email: 'divya@windzard.in', employeeId: 'WZ-0121', designation: { _id: 'd4', name: 'Sales Executive' }, department: { _id: 'd5', name: 'Sales' } },
  { _id: '66a1f0c2b7e4a1d2c3f40005', firstName: 'Suresh', lastName: 'Babu', email: 'suresh@windzard.in', employeeId: 'WZ-0098', designation: { _id: 'd6', name: 'Accountant' }, department: { _id: 'd7', name: 'Finance' } },
];

export const ALL_USERS: readonly User[] = [...DEMO_ACCOUNTS.map((a) => a.user), ...DEMO_COLLEAGUES];

let current: DemoAccount | null = null;

export const setCurrentAccount = (a: DemoAccount | null) => {
  current = a;
};
export const currentAccount = () => current;
export const currentUserId = () => current?.user._id ?? null;
export const isAdmin = () => Boolean(current?.access.superAdmin);

/** Users as the web populates them on lists: name fields only. */
export const userRef = (id: string) => {
  const u = ALL_USERS.find((x) => x._id === id);
  return u ? { _id: u._id, firstName: u.firstName, lastName: u.lastName, email: u.email } : id;
};

/** Today in IST as yyyy-mm-dd, plus helpers to build ISO stamps on IST days. */
export function istDay(offsetDays = 0): string {
  const now = new Date(Date.now() + 5.5 * 3600_000 + offsetDays * 86_400_000);
  return now.toISOString().slice(0, 10);
}
/** ISO instant for `day` (yyyy-mm-dd) at `hh:mm` IST. */
export const istAt = (day: string, hhmm: string) => new Date(`${day}T${hhmm}:00+05:30`).toISOString();
