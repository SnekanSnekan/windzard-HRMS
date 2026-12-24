import type { Tone } from '../theme/theme';
import { api, qs } from './client';

// Tasks are recruitment candidates assigned to a recruiter (src/models/Task.ts). Routes:
//   GET  /api/tasks?page&limit         TK-TSK:view → every task; SS-TSK:view → the caller's own
//                                      → { data, total, page, totalPages, message }
//   GET  /api/tasks/[userId]           the tasks assigned to that user (the id is a USER id)
//   PUT  /api/tasks  { _id, ...patch }  → { data: task, message: "Task Update Successfully" }
//                                      (without TK-TSK:edit only one's own, never assignment fields)
//   POST /api/tasks/employee-tasks     one task, always assigned to the caller without TK-TSK:create
//                                      → { newlyCreatedTasks, message: "Tasks added successfully" }
//   GET  /api/tasks/tracker/[taskId]   status history → { data: StatusTrackerEntry[] }
//   POST /api/tasks/tracker            { task, previousStatus, currentStatus, remarks }

export type TaskPerson = { _id: string; firstName?: string; lastName?: string; email?: string; userCode?: string };

export type Task = {
  _id: string;
  files?: string;
  manualTask?: string;
  candidateName?: string;
  candidateEmail?: string;
  candidatePhone?: string;
  candidateAlternatePhone?: string;
  dob?: string;
  candidateLocation?: string;
  sourcedFrom?: string;
  client?: { _id: string; clientName?: string; clientIndustry?: string } | null;
  experienceIn?: { _id: string; name?: string } | string | null;
  experienceInName?: string;
  totalYearsOfExp?: string;
  currentCtc?: string;
  expectedCtc?: string;
  remarks?: string;
  workingStatus?: string;
  CurrentOrganisation?: string;
  taskStatus?: string;
  statusInterviewDate?: string;
  statusFollowUpDate?: string;
  assignedTo?: TaskPerson | null;
  assignedBy?: TaskPerson | null;
  createdBy?: string | null;
  createdAt?: string;
  updatedAt?: string;
};

export type StatusTrackerEntry = {
  _id: string;
  task?: { _id: string; candidateName?: string } | string | null;
  previousStatus?: string;
  currentStatus?: string;
  remarks?: string;
  updatedBy?: TaskPerson | null;
  createdAt?: string;
};

/** What a person may type on a task, as the web's employee task form (task-form.tsx). */
export type TaskInput = {
  candidateName: string;
  candidatePhone: string;
  candidateEmail: string;
  dob: string;
  candidateAlternatePhone?: string;
  candidateLocation?: string;
  CurrentOrganisation?: string;
  taskStatus?: string;
  remarks?: string;
};

export type TaskPatch = Partial<Pick<Task, 'taskStatus' | 'remarks' | 'candidatePhone' | 'candidateEmail' | 'candidateAlternatePhone' | 'CurrentOrganisation'>>;

export const taskKeys = {
  all: ['tasks'] as const,
  list: (scope: 'mine' | 'all') => ['tasks', 'list', scope] as const,
  one: (id: string) => ['tasks', 'one', id] as const,
  tracker: (id: string) => ['tasks', 'tracker', id] as const,
};

const PAGE = 200;

/**
 * Newest first. `mine` with a `userId` reads /api/tasks/[userId] (tasks assigned to that person);
 * otherwise /api/tasks, which the server scopes to the caller without TK-TSK:view.
 */
export async function listTasks(scope: 'mine' | 'all', userId?: string): Promise<Task[]> {
  const path = scope === 'mine' && userId ? `/api/tasks/${encodeURIComponent(userId)}` : '/api/tasks';
  const res = await api.get<Task[] | null>(`${path}${qs({ page: 1, limit: PAGE })}`);
  return res.data ?? [];
}

/** There is no single-task GET on the server: the task is found in the person's list. */
export async function getTask(id: string, userId?: string): Promise<Task> {
  const rows = await listTasks(userId ? 'mine' : 'all', userId);
  const task = rows.find((t) => t._id === id) ?? (userId ? (await listTasks('all')).find((t) => t._id === id) : undefined);
  if (!task) throw new Error('Task not found');
  return task;
}

export async function updateTask(id: string, patch: TaskPatch): Promise<Task> {
  const res = await api.put<Task>('/api/tasks', { _id: id, ...patch });
  return res.data;
}

export async function createTask(input: TaskInput): Promise<void> {
  await api.post('/api/tasks/employee-tasks', input);
}

export async function getTaskHistory(taskId: string): Promise<StatusTrackerEntry[]> {
  const res = await api.get<StatusTrackerEntry[]>(`/api/tasks/tracker/${encodeURIComponent(taskId)}`);
  return res.data ?? [];
}

export async function addTaskHistory(entry: { task: string; previousStatus?: string; currentStatus: string; remarks?: string }): Promise<void> {
  await api.post('/api/tasks/tracker', entry);
}

/** Change a task's status the way the web form does: update the task, then record the change. */
export async function changeTaskStatus(task: Task, currentStatus: string, remarks: string): Promise<Task> {
  const updated = await updateTask(task._id, { taskStatus: currentStatus, ...(remarks ? { remarks } : {}) });
  await addTaskHistory({
    task: task._id,
    ...(task.taskStatus ? { previousStatus: task.taskStatus } : {}),
    currentStatus,
    ...(remarks ? { remarks } : {}),
  });
  return updated;
}

/* ---------- the web's status lists (src/features/tasks/constants.ts), byte for byte ----------
 * Several values carry a no-break space or a trailing space: they are stored data. */
const NBSP = ' ';

/** The employee's status list (taskFormEmployee.js `allStatus`). */
export const EMPLOYEE_STATUSES = [
  `Call Unanswered${NBSP}`,
  'Call Back Later',
  'Number Incorrect Or Not In Use ',
  'Already Working',
  'No Response',
  'Followup',
  '2nd Followup',
  '3rd And Final Followup',
  'Switched Off',
  'Not Interested',
  'Expecting High Package',
  'No Openings In The Location',
  'Age Limit Exceeded',
  'Looking For Higher Role',
  'Interview Not Attended',
  'Interview Rescheduled',
  `Interview${NBSP}Needs To Be Scheduled`,
  'Interview Feedback Pending',
  `Assessment Link Shared${NBSP}`,
  'Assessment Completed',
  'Assessment Not Cleared',
  'Assessment Not Completed',
  'Assessment Status Pending',
  'Assessment Cleared',
  'Document Requested',
  'Document Shared',
  'Offer Pending',
  'Salary Discussion Pending',
  'Onboarding Processing',
  'Onboarding Completed',
  'Employee Code Pending',
  'Scheduled For Different Company',
  'Pending',
] as const;

/** The admin's status list (tasks/page.js `allAdminStatus`). */
export const ADMIN_STATUSES = [
  `Call Unanswered${NBSP}`,
  'Call Back Later',
  'Number Incorrect Or Not In Use ',
  'Already Working',
  'No Response',
  'Followup',
  '2nd Followup',
  '3rd And Final Followup',
  'Switched Off',
  'Not Interested',
  'Expecting High Package',
  'No Openings In The Location',
  'Age Limit Exceeded',
  'Looking For Higher Role',
  'Interview Scheduled',
  'Interview Not Attended',
  'Interview Rescheduled',
  `Interview${NBSP}Needs To Be Scheduled`,
  'Interview Feedback Pending',
  'Selected',
  'Rejected',
  'Abscond',
  `Assessment Link Shared${NBSP}`,
  'Assessment Completed',
  'Assessment Not Cleared',
  'Assessment Not Completed',
  'Assessment Status Pending',
  'Assessment Cleared',
  'Document Requested',
  'Document Shared',
  `Offer Released${NBSP}`,
  'Offer Pending',
  'Salary Discussion Pending',
  'Onboarding Processing',
  'Onboarding Completed',
  'Employee Code Pending',
  'Joined Organisation',
  'Scheduled For Different Company',
  'Interview Not Scheduled',
  'Profile Not Suitable for the Job Role',
  'Pending',
] as const;

/** A status as shown: the stored text, with its no-break / trailing spaces tidied. */
export const statusLabel = (status: string | undefined) => (status ?? '').replace(/\u00a0/g, ' ').trim();

const norm = (s: string | undefined) => statusLabel(s).toLowerCase();

const GOOD = ['selected', 'onboarding completed', 'joined organisation', 'assessment cleared', 'offer released', 'document shared', 'assessment completed'];
const BAD = ['rejected', 'abscond', 'not interested', 'assessment not cleared', 'number incorrect or not in use', 'age limit exceeded', 'interview not attended', 'profile not suitable for the job role', 'switched off', 'no openings in the location'];
const MOVING = ['interview scheduled', 'interview rescheduled', 'assessment link shared', 'document requested', 'onboarding processing', 'interview needs to be scheduled', 'offer pending', 'employee code pending', 'scheduled for different company'];

/** Status pill tone; the label is always shown next to it. */
export function taskTone(status: string | undefined): Tone {
  const s = norm(status);
  if (!s || s === 'nil') return 'neutral';
  if (GOOD.includes(s)) return 'success';
  if (BAD.includes(s)) return 'danger';
  if (MOVING.includes(s)) return 'info';
  return 'warning'; // follow-ups, pending, call back, feedback pending…
}

/** "Nil" and blanks read as empty, as the web's `show()` does. */
export const shown = (v: string | null | undefined) => {
  const t = (v ?? '').trim();
  return !t || t.toLowerCase() === 'nil' ? '' : t;
};

/** DELETE /api/tasks/[taskId] (TK-TSK:delete) → "Task deleted successfully". */
export async function deleteTask(id: string): Promise<string | undefined> {
  return (await api.delete<unknown>(`/api/tasks/${encodeURIComponent(id)}`)).message;
}
