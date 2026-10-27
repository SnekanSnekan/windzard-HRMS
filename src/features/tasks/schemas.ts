import { z } from "zod";

import { objectId } from "@/features/master-data/schemas";
import { legacyNumber } from "@/lib/zod-legacy";

/*
 * Task write validation, shared by the task routes.
 *
 * The Task model has around fifty optional string fields, nearly all defaulting
 * to "Nil". Listing them here is what stops a request body from setting
 * anything it likes (§8, mass assignment); unknown keys are stripped by Zod.
 *
 * Ownership fields (createdBy, assignedBy, and assignedTo for employees) are
 * set by the route from the session, never from the body.
 */

/** An absent key stays absent, so a partial update never clears a reference. */
const ref = z
  .union([objectId, z.literal(""), z.literal("Nil"), z.null()])
  .optional()
  .transform((value) => (value === undefined ? undefined : value && value !== "Nil" ? value : null));

/* §7.2: a number on a String path is cast with String(n), as Mongoose did */
const text = (max = 500) => legacyNumber(z.string().trim().max(max).optional());
/** A field the form marks required: present, and not just whitespace. */
const required = (label: string, max: number) =>
  legacyNumber(z.string({ error: `${label} is required` }).trim().min(1, `${label} is required`).max(max));

export const taskSchema = z.object({
  files: z.union([z.array(z.string().trim().max(2048)), z.string().trim().max(2048)]).optional(),
  /*
   * The manual-task DESCRIPTION, as typed. It was `z.boolean()`, which is the
   * same mistake as the `Boolean(body.manualTask)` in the admin create route:
   * the field is a String on the model and holds the admin's text, not a flag.
   * Legacy rows that already store "true"/"false" are left exactly as they are.
   */
  manualTask: text(5000),

  /*
   * The three the task form marks required and refuses to submit without
   * (§7: the browser is never the only check). POST /api/tasks/employee-tasks
   * creates a full task from that form, so a body without them could not have
   * come from it.
   *
   * The admin's placeholder tasks are unaffected: those go to POST /api/tasks
   * with `addTasksSchema`, which has no candidate fields at all, and the
   * recruiter fills the detail in later through PUT — which validates
   * `taskUpdateSchema`, a partial, so a one-field edit still works.
   */
  candidateName: required("Candidate name", 200),
  candidateEmail: required("Candidate email", 254),
  candidatePhone: required("Candidate phone", 32),
  candidateAlternatePhone: text(32),
  candidateLocation: text(200),
  candidateState: text(120),
  sourcedFrom: text(120),
  sourcedFromOthers: text(200),
  totalYearsOfExp: text(64),
  currentCtc: text(64),
  expectedCtc: text(64),
  remarks: text(5000),
  workingStatus: text(120),
  CurrentOrganisation: text(200),
  scheduledForDiffCompany: text(200),

  taskStatus: text(200),
  statusInterviewDate: text(64),
  statusFollowUpDate: text(64),
  statusecondFollowUpDate: text(64),
  statusLastFollowUpDate: text(64),
  statusCurrentCtc: text(64),
  statusExpectedCtc: text(64),
  statusCity: text(120),

  /*
   * The rest of the status branch, and the candidate's date of birth.
   *
   * These are String paths on the Task model and the task form collects them —
   * "Candidate DOB" (required on create), "Select State", "Enter Age",
   * "Interview Location / Branch", "Company", "Cibil Score", "Employee Code" —
   * but they were missing here, and Zod strips what an object schema does not
   * name. So POST /api/tasks/employee-tasks answered "Tasks added
   * successfully" and dropped all of them on the way to the database, while
   * the edit path (PUT /api/tasks, which did not validate at all) kept them.
   * A recruiter's interview details survived an edit and never survived a
   * create.
   */
  dob: text(64),
  statusState: text(120),
  statusExceededAge: text(64),
  statusInterviewLocation: text(200),
  statusInterviewBranch: text(200),
  statusCompanyFor: text(200),
  statusCibilScore: text(64),
  statusJoinedOrganisation: text(200),
  /* the two "company" selects write their own status field as well */
  statusScheduledForDiffCompany: text(200),
  statusOrganisationNeedToSpecify: text(200),
  /* legacy spare paths on the model, kept writable as they were */
  candidateBranch: text(200),
  candidateLastCompany: text(200),
  statusEmployeeCode: text(200),

  client: ref,
  experienceIn: ref,
  assignedTo: ref,
});

/**
 * PUT /api/tasks — the task form's edit and the bulk reassign.
 *
 * That route validated NOTHING: it spread the request body into
 * `findByIdAndUpdate` / `updateMany({ $set })`, so every field skipped the
 * format rules the create path applies, and `interviewDate` (a Date on the
 * model) could be set to any string. Mongoose strips paths it does not know,
 * which is the only reason an arbitrary key never landed.
 *
 * Partial, because an edit sends only what changed (task-form's buildBody).
 * `_id` and `taskIds` are read by the route itself and validated there.
 */
export const taskUpdateSchema = taskSchema.partial().extend({
  /* the one Date path; the form sends back whatever it was given */
  interviewDate: z.union([z.string().trim().max(64), z.coerce.date(), z.null()]).optional(),
  /* set by the route from the session for an employee; an admin may send it */
  assignedBy: ref,
  files: z.union([z.array(z.string().trim().max(2048)), z.string().trim().max(2048)]).optional(),
});

/**
 * POST /api/tasks: one placeholder task per uploaded file.
 */
export const addTasksSchema = z.object({
  assignedTo: z.union([objectId, z.literal(""), z.null()]).optional(),
  manualTask: z.string().trim().max(5000).optional(),
  files: z.array(z.string().trim().max(2048)).max(20).optional(),
});

export const statusTrackerSchema = z.object({
  task: objectId,
  previousStatus: z.string().trim().max(200).optional(),
  currentStatus: z.string({ error: "A status is required" }).trim().min(1, "A status is required").max(200),
  remarks: z.string().trim().max(2000).optional(),
});

export type TaskInput = z.infer<typeof taskSchema>;
export type TaskUpdateInput = z.infer<typeof taskUpdateSchema>;
export type StatusTrackerInput = z.infer<typeof statusTrackerSchema>;
