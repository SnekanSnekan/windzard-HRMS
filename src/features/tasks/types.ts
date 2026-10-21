import type { Doc } from "@/features/resources/use-resource";

/** A user as the task routes populate it ('firstName lastName email') */
export type TaskPerson = { _id: string; firstName?: string; lastName?: string; email?: string; userCode?: string };

/**
 * A task (candidate) as GET /api/tasks and /api/tasks/{userId} return it:
 * assignedTo, assignedBy, client and experienceIn are populated. String fields
 * default to "Nil" in the schema (models/Task.ts).
 */
export type Task = Doc & {
  files?: string;
  manualTask?: string;
  candidateName?: string;
  candidateEmail?: string;
  candidatePhone?: string;
  candidateAlternatePhone?: string;
  dob?: string;
  candidateLocation?: string;
  sourcedFrom?: string;
  sourcedFromOthers?: string;
  client?: { _id: string; clientName?: string; clientIndustry?: string } | null;
  experienceIn?: { _id: string; name?: string } | string | null;
  totalYearsOfExp?: string;
  currentCtc?: string;
  expectedCtc?: string;
  remarks?: string;
  workingStatus?: string;
  CurrentOrganisation?: string;
  scheduledForDiffCompany?: string;
  taskStatus?: string;
  interviewDate?: string | null;
  statusInterviewDate?: string;
  assignedTo?: TaskPerson | null;
  assignedBy?: TaskPerson | null;
  createdBy?: string | null;
};

/** GET /api/tasks[/{userId}] answers the page plus paging totals */
export type TaskPage = { message?: string; data: Task[] | null; total?: number; page?: number; totalPages?: number };

/** models/StatusTracker.ts, as GET /api/tasks/tracker/{taskId} populates it */
export type StatusTrackerEntry = Doc & {
  task?: { _id: string; candidateName?: string } | string | null;
  previousStatus?: string;
  currentStatus?: string;
  remarks?: string;
  updatedBy?: TaskPerson | null;
};
