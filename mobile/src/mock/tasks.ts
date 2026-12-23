import type { StatusTrackerEntry, Task, TaskPerson } from '../api/tasks';
import { ALL_USERS, currentUserId, isAdmin } from './db';
import { fail, mockId, ok, on } from './router';

// Demo engine for the task (candidate) routes — see src/api/tasks.ts for the contract:
//   GET /api/tasks, GET /api/tasks/:userId, PUT /api/tasks, POST /api/tasks/employee-tasks,
//   GET /api/tasks/tracker/:taskId, POST /api/tasks/tracker.
// Scope as the server: TK-TSK (the admin) sees every task, everyone else their own.

const person = (id: string): TaskPerson | null => {
  const u = ALL_USERS.find((x) => x._id === id);
  return u ? { _id: u._id, firstName: u.firstName, lastName: u.lastName, email: u.email, ...(u.employeeId ? { userCode: u.employeeId } : {}) } : null;
};

const PRIYA = '66a1f0c2b7e4a1d2c3f40001';
const ARUN = '66a1f0c2b7e4a1d2c3f40002';
const KARTHIK = '66a1f0c2b7e4a1d2c3f40003';

const CLIENTS = [
  { _id: '66a1f0c2b7e4a1d2c3f4b001', clientName: 'Zoho Corporation', clientIndustry: 'IT' },
  { _id: '66a1f0c2b7e4a1d2c3f4b002', clientName: 'HDFC Bank', clientIndustry: 'Banking' },
  { _id: '66a1f0c2b7e4a1d2c3f4b003', clientName: 'Freshworks', clientIndustry: 'IT' },
];

const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();
const inDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);

type Seed = [name: string, phone: string, location: string, org: string, status: string, client: number, to: string, age: number, extra?: Partial<Task>];

const SEEDS: Seed[] = [
  ['Rahul Verma', '98401 22334', 'Chennai', 'TCS', 'Interview Rescheduled', 0, PRIYA, 2, { statusInterviewDate: inDays(3) }],
  ['Sneha Iyer', '99620 55871', 'Bengaluru', 'Infosys', 'Followup', 1, PRIYA, 1, { statusFollowUpDate: inDays(1) }],
  ['Mohammed Arif', '90030 11872', 'Coimbatore', 'Wipro', 'Assessment Link Shared ', 2, PRIYA, 4],
  ['Lakshmi Narayanan', '98845 70012', 'Chennai', 'Nil', 'Call Back Later', 0, PRIYA, 0],
  ['Vignesh Kumar', '97890 33211', 'Madurai', 'HCL', 'Onboarding Completed', 1, PRIYA, 9],
  ['Anjali Nair', '94440 76543', 'Kochi', 'Accenture', 'Not Interested', 2, PRIYA, 6],
  ['Deepak Raj', '98410 98765', 'Chennai', 'Cognizant', 'Document Requested', 0, PRIYA, 3],
  ['Fathima Begum', '90250 44112', 'Trichy', 'Nil', 'Pending', 1, PRIYA, 0],
  ['Harish Babu', '97100 22887', 'Chennai', 'Capgemini', 'Offer Pending', 0, KARTHIK, 5],
  ['Meera Krishnan', '99400 61234', 'Bengaluru', 'Mphasis', 'Selected', 2, KARTHIK, 8],
];

const TASKS: Task[] = SEEDS.map(([name, phone, location, org, status, client, to, age, extra]) => {
  const at = daysAgo(age + 1);
  return {
    _id: mockId(),
    files: 'nil',
    candidateName: name,
    candidatePhone: phone,
    candidateEmail: `${name.split(' ')[0]!.toLowerCase()}.${name.split(' ')[1]!.toLowerCase()}@gmail.com`,
    candidateAlternatePhone: 'Nil',
    dob: '1998-04-12',
    candidateLocation: location,
    sourcedFrom: 'naukri',
    client: CLIENTS[client] ?? null,
    experienceIn: { _id: '66a1f0c2b7e4a1d2c3f4a001', name: 'Software Development' },
    experienceInName: 'Software Development',
    totalYearsOfExp: '3',
    currentCtc: '4',
    expectedCtc: '6',
    remarks: 'Nil',
    workingStatus: org === 'Nil' ? 'Not Working' : 'Working',
    CurrentOrganisation: org,
    taskStatus: status,
    assignedTo: person(to),
    assignedBy: person(ARUN),
    createdBy: ARUN,
    createdAt: at,
    updatedAt: daysAgo(age),
    ...extra,
  };
});

const TRACKER: StatusTrackerEntry[] = TASKS.filter((t) => t.taskStatus !== 'Pending').map((t) => ({
  _id: mockId(),
  task: { _id: t._id, candidateName: t.candidateName ?? '' },
  previousStatus: 'Pending',
  currentStatus: t.taskStatus ?? '',
  remarks: 'Spoke to the candidate',
  updatedBy: t.assignedTo ?? null,
  createdAt: t.updatedAt ?? daysAgo(1),
}));

const ownerOf = (t: Task) => t.assignedTo?._id ?? null;
const newest = (a: Task, b: Task) => (b.createdAt ?? '').localeCompare(a.createdAt ?? '');

function page(rows: Task[], query: URLSearchParams, message: string) {
  const limit = Math.max(1, Number(query.get('limit')) || 10);
  const pageNo = Math.max(1, Number(query.get('page')) || 1);
  const sorted = rows.slice().sort(newest);
  return ok(sorted.slice((pageNo - 1) * limit, pageNo * limit), message, {
    total: sorted.length,
    page: pageNo,
    totalPages: Math.ceil(sorted.length / limit),
  });
}

on('GET', '/api/tasks', ({ query }) => {
  const me = currentUserId();
  if (!me) return fail(401, 'Please log in');
  const rows = isAdmin() ? TASKS : TASKS.filter((t) => ownerOf(t) === me);
  return page(rows, query, 'Filtered tasks fetched successfully');
});

on('GET', '/api/tasks/tracker/:taskId', ({ params }) => {
  if (!currentUserId()) return fail(401, 'Please log in');
  const rows = TRACKER.filter((e) => (typeof e.task === 'object' ? e.task?._id : e.task) === params.taskId).sort((a, b) =>
    (b.createdAt ?? '').localeCompare(a.createdAt ?? ''),
  );
  return ok(rows, 'All Status Trackers Fetched Successfully');
});

on('GET', '/api/tasks/:taskId', ({ params, query }) => {
  const me = currentUserId();
  if (!me) return fail(401, 'Please log in');
  // the segment is a USER id: the tasks assigned to that person
  if (!isAdmin() && params.taskId !== me) return fail(403, 'You do not have permission to do that');
  return page(TASKS.filter((t) => ownerOf(t) === params.taskId), query, 'All Tasks Assigned To You Fetched Successfully');
});

const EDITABLE = ['taskStatus', 'remarks', 'candidatePhone', 'candidateEmail', 'candidateAlternatePhone', 'CurrentOrganisation', 'statusInterviewDate', 'statusFollowUpDate'] as const;

on('PUT', '/api/tasks', ({ body }) => {
  const me = currentUserId();
  if (!me) return fail(401, 'Please log in');
  const { _id, ...rest } = (body ?? {}) as Record<string, unknown>;
  if (typeof _id !== 'string') return fail(400, 'An id is required');
  const task = TASKS.find((t) => t._id === _id);
  if (!task) return fail(404, 'Not found');
  if (!isAdmin() && ownerOf(task) !== me) return fail(403, 'You do not have permission to do that');
  for (const key of EDITABLE) {
    const v = rest[key];
    if (typeof v === 'string') (task as Record<string, unknown>)[key] = v.slice(0, 2000);
  }
  task.updatedAt = new Date().toISOString();
  return ok(task, 'Task Update Successfully');
});

on('POST', '/api/tasks/employee-tasks', ({ body }) => {
  const me = currentUserId();
  if (!me) return fail(401, 'Please log in');
  const b = (body ?? {}) as Record<string, unknown>;
  const str = (k: string) => (typeof b[k] === 'string' ? (b[k] as string).trim() : '');
  if (!str('candidateName')) return fail(400, 'Candidate Name is required');
  if (!str('candidatePhone')) return fail(400, 'Candidate Phone is required');
  if (!str('candidateEmail')) return fail(400, 'Candidate Email is required');
  const now = new Date().toISOString();
  const task: Task = {
    _id: mockId(),
    files: 'nil',
    candidateName: str('candidateName'),
    candidatePhone: str('candidatePhone'),
    candidateEmail: str('candidateEmail'),
    candidateAlternatePhone: str('candidateAlternatePhone') || 'Nil',
    dob: str('dob') || 'Nil',
    candidateLocation: str('candidateLocation') || 'Nil',
    CurrentOrganisation: str('CurrentOrganisation') || 'Nil',
    taskStatus: str('taskStatus') || 'Pending',
    remarks: str('remarks') || 'Nil',
    client: null,
    experienceIn: null,
    experienceInName: 'Unknown',
    // without TK-TSK:create, work can only be created for oneself
    assignedTo: person(me),
    assignedBy: person(me),
    createdBy: me,
    createdAt: now,
    updatedAt: now,
  };
  TASKS.push(task);
  return { status: 200, body: { message: 'Tasks added successfully', newlyCreatedTasks: task } };
});

on('POST', '/api/tasks/tracker', ({ body }) => {
  const me = currentUserId();
  if (!me) return fail(401, 'Please log in');
  const b = (body ?? {}) as Record<string, unknown>;
  const currentStatus = typeof b.currentStatus === 'string' ? b.currentStatus.trim() : '';
  if (!currentStatus) return fail(400, 'A status is required');
  const task = TASKS.find((t) => t._id === b.task);
  const entry: StatusTrackerEntry = {
    _id: mockId(),
    task: task ? { _id: task._id, candidateName: task.candidateName ?? '' } : String(b.task ?? ''),
    previousStatus: typeof b.previousStatus === 'string' ? b.previousStatus : '',
    currentStatus,
    remarks: typeof b.remarks === 'string' ? b.remarks : '',
    updatedBy: person(me),
    createdAt: new Date().toISOString(),
  };
  TRACKER.push(entry);
  return ok(entry, 'Status created successfully');
});
