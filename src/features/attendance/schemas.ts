import { z } from "zod";

import type { PunchField } from "./types";
import { legacyNumber } from "@/lib/zod-legacy";

/*
 * Attendance validation shared by the punch register, the admin edit form and
 * the /api/attendance routes, so the browser and the server agree on what a
 * punch is. Mirrors src/features/auth/schemas.ts.
 *
 * Punch times stay strings in whatever format the caller sends (ledger: the
 * stored data is a mix of ISO-UTC and naive local times, and is kept as is).
 */

/*
 * `error` covers the value being absent or not a string at all. Without it a
 * body that simply left the id out was answered with Zod's own wording —
 * "Invalid input: expected string, received undefined" — which is the raw
 * shape of the parser leaking to the caller. Every other message this API
 * returns names the problem, and the by-id routes already answer
 * "An id is required" for the same mistake in a path segment
 * (messages.errors.missingId).
 */
export const objectId = z.string({ error: "An id is required" }).regex(/^[0-9a-fA-F]{24}$/, "Invalid id");

/** The six punches, in the order the register shows them */
export const PUNCH_FIELDS = ["officeIn", "lunchIn", "lunchOut", "breakIn", "breakOut", "officeOut"] as const satisfies readonly PunchField[];

/** `officeIn` → `buttonDisabledOfficeIn` */
export const punchFlag = (field: PunchField) => `buttonDisabled${field[0].toUpperCase()}${field.slice(1)}` as const;

const punchTime = z.string({ error: "A punch time is required" }).trim().min(1, "A punch time is required").max(64);

const punches = Object.fromEntries(PUNCH_FIELDS.map((field) => [field, punchTime.optional()])) as Record<PunchField, z.ZodOptional<typeof punchTime>>;
const flags = Object.fromEntries(PUNCH_FIELDS.map((field) => [punchFlag(field), z.boolean().optional()]));

/**
 * POST /api/attendance — Office In opens the day's record.
 *
 * `user`, `date` and `officeIn` are accepted so the existing client keeps
 * working, but the route ignores them: the owner comes from the session and
 * the time from the server clock in the business zone. Nothing is required,
 * because a bare `{}` is now a valid "punch me in".
 */
export const attendanceCreateSchema = z.object({
  user: objectId.optional(),
  date: punchTime.optional(),
  officeIn: punchTime.optional(),
  /* §7.2: a number on a String path is cast with String(n), as Mongoose did */
  status: legacyNumber(z.string().trim().max(32).optional()),
  ipAddress: legacyNumber(z.string().trim().max(64).optional()),
  ...flags,
});

/*
 * PUT /api/attendance — the later punches and the admin edit form.
 * `user` is deliberately absent: a record can never be moved to another person.
 * Unknown keys (the drawer's workSummary / dayStatus, which the Attendance
 * schema does not define) are stripped here, as Mongoose stripped them before.
 */
export const attendanceUpdateSchema = z
  .object({
    _id: objectId,
    totalWorkingHours: legacyNumber(z.string().trim().max(32).nullable().optional()),
    status: legacyNumber(z.string().trim().max(32).optional()),
    ...punches,
    ...flags,
  })
  .refine(
    (value) => Object.keys(value).some((key) => key !== "_id"),
    { message: "Nothing to update" }
  );

export type AttendanceCreateInput = z.infer<typeof attendanceCreateSchema>;
export type AttendanceUpdateInput = z.infer<typeof attendanceUpdateSchema>;
