import type { EmployeeLetter, LetterPerson } from '../api/letters';
import { currentAccount, DEMO_ACCOUNTS, isAdmin, istAt } from './db';
import { fail, ok, on } from './router';

// Demo employee letters, answering /api/employee-letters as the web does
// (src/server/crud/hr-records.ts employeeLetters): an employee (SS-LTR) gets only their own rows,
// a holder of LT-ISS:view (here the admin) gets every row; `user` and `signedBy` are populated with
// the fields the letters print. Messages are the web's.

const employee = DEMO_ACCOUNTS.find((a) => !a.access.superAdmin)!.user;
const hr = DEMO_ACCOUNTS.find((a) => a.access.superAdmin)!.user;

const designation = (d: unknown) => (d && typeof d === 'object' ? (d as { _id: string; name: string }) : null);

const EMPLOYEE: LetterPerson = {
  _id: employee._id,
  userCode: employee.employeeId ?? '',
  titles: 'Ms',
  firstName: employee.firstName,
  lastName: employee.lastName,
  email: employee.email,
  location: 'Chennai',
  joinedDate: employee.dateOfJoining ?? '',
  designation: designation(employee.designation),
  workLocation: { _id: '66a1f0c2b7e4a1d2c3f4a001', name: 'Chennai' },
  basicSalary: '28000',
  hra: '8000',
  conveyance: '1600',
  telephoneAllowance: '800',
  otherAllowance: '1600',
  stipend: '0',
};

const SIGNER: LetterPerson = {
  _id: hr._id,
  firstName: hr.firstName,
  lastName: hr.lastName,
  email: hr.email,
  designation: designation(hr.designation),
};

const LETTERS: EmployeeLetter[] = [
  {
    _id: '66a1f0c2b7e4a1d2c3f4c001',
    user: EMPLOYEE,
    letterType: 'Offer',
    signedBy: SIGNER,
    relievedDate: null,
    salary: '40000',
    reason: 'Appointment as UI Designer',
    createdAt: istAt('2024-05-27', '11:00'),
  },
  {
    _id: '66a1f0c2b7e4a1d2c3f4c002',
    user: EMPLOYEE,
    letterType: 'Offer',
    signedBy: SIGNER,
    relievedDate: null,
    salary: '',
    reason: 'Revised compensation after the annual appraisal',
    createdAt: istAt('2025-04-02', '15:30'),
  },
  {
    _id: '66a1f0c2b7e4a1d2c3f4c003',
    user: EMPLOYEE,
    letterType: 'Relieving',
    signedBy: SIGNER,
    relievedDate: istAt('2024-05-24', '18:00'),
    salary: '',
    reason: 'Relieving letter on file from the previous internship',
    createdAt: istAt('2024-05-24', '18:30'),
  },
].map((l) => ({ ...l, updatedAt: l.createdAt }));

const ownerOf = (l: EmployeeLetter) => (l.user && typeof l.user === 'object' ? l.user._id : l.user);
const visible = () => (isAdmin() ? LETTERS : LETTERS.filter((l) => ownerOf(l) === currentAccount()?.user._id));

on('GET', '/api/employee-letters', () => {
  if (!currentAccount()) return fail(401, 'Please log in');
  const rows = [...visible()].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  return ok(rows, 'All Employee letters fetched successfully');
});

on('GET', '/api/employee-letters/:employeeLetterId', ({ params }) => {
  if (!currentAccount()) return fail(401, 'Please log in');
  const id = params.employeeLetterId ?? '';
  if (!/^[0-9a-f]{24}$/i.test(id)) return { status: 400, body: { data: null, message: 'Invalid id' } };
  const row = LETTERS.find((l) => l._id === id);
  if (row && !isAdmin() && ownerOf(row) !== currentAccount()?.user._id) return fail(403, 'You can only view your own letters');
  if (!row) return { status: 404, body: { data: null, message: 'Record not found' } };
  return ok(row, 'All Employee letters fetched successfully');
});
