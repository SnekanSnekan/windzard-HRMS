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

export const taskSchema = z.object({
  files: z.union([z.array(z.string().trim().max(2048)), z.string().trim().max(2048)]).optional(),
  /*
   * The manual-task DESCRIPTION, as typed. It was `z.boolean()`, which is the
   * same mistake as the `Boolean(body.manualTask)` in the admin create route:
   * the field is a String on the model and holds the admin's text, not a flag.
   * Legacy rows that already store "true"/"false" are left exactly as they are.
   */
  manualTask: text(5000),

  candidateName: text(200),
  candidateEmail: text(254),
  candidatePhone: text(32),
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

  client: ref,
  experienceIn: ref,
  assignedTo: ref,
});

/**
 * One reviewed candidate from the Add Task review step: the résumé's storage
 * key plus whatever the admin left in the fields.
 *
 * Built from `taskSchema`, so the allow-list is shared and unknown keys are
 * stripped — a candidate row cannot smuggle in a field of its own. `assignedTo`
 * is accepted by the parent schema but overwritten by the route from the
 * session / the form's single assignee, never taken per row.
 */
export const reviewedCandidateSchema = taskSchema.extend({
  /** the Supabase key this candidate's résumé is stored under (never a URL) */
  files: z.string().trim().max(2048).optional(),
});

/**
 * POST /api/tasks.
 *
 * Two shapes, both supported on purpose:
 *  - `candidates`: the review step's output, one task per reviewed résumé;
 *  - `files`: the legacy shape, one placeholder task per uploaded file.
 */
export const addTasksSchema = z.object({
  assignedTo: z.union([objectId, z.literal(""), z.null()]).optional(),
  manualTask: z.string().trim().max(5000).optional(),
  files: z.array(z.string().trim().max(2048)).max(20).optional(),
  candidates: z.array(reviewedCandidateSchema).max(20).optional(),
});

export const statusTrackerSchema = z.object({
  task: objectId,
  previousStatus: z.string().trim().max(200).optional(),
  currentStatus: z.string({ error: "A status is required" }).trim().min(1, "A status is required").max(200),
  remarks: z.string().trim().max(2000).optional(),
});

export type TaskInput = z.infer<typeof taskSchema>;
export type StatusTrackerInput = z.infer<typeof statusTrackerSchema>;
