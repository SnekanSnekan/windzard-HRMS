import { addDays, startOfDay } from "date-fns";

import Client from "@/models/Client";
import User from "@/models/User";
import { isAdminType, type Session } from "@/server/auth/session";
import { literal } from "@/features/resources/list-query";

/*
 * Task search (blueprint §5: services hold "task search").
 *
 * Two fixes over the legacy query builder, both §11 items:
 *  - #16: every filter value reached `$regex` raw, so `a.b` matched `axb` and a
 *    crafted value could hang the server. Values are escaped to literals now;
 *    the match is still a case-insensitive substring, so results are unchanged.
 *  - #26: an employee could widen their own list by sending `searchAssignedTo`,
 *    which overrode the assignedTo restriction. The server now pins it.
 *
 * moment is gone (§4b); the day windows use date-fns and mean the same thing.
 */

export const TASK_FILTER_KEYS = [
  "searchName",
  "searchEmail",
  "searchPhone",
  "searchStatus",
  "searchAssignedBy",
  "searchAssignedTo",
  "searchClients",
  "searchLocation",
  "searchMonth",
  "searchSourcedFrom",
  "selectedExperienceIn",
  "selectedCurrentOrganisation",
  "selectedCurrentCtc",
  "selectedCreatedDate",
  "selectedUpdatedDate",
] as const;

/** Case-insensitive substring, matched literally. */
const contains = (value: string) => ({ $regex: literal(value), $options: "i" });

/** `[day 00:00, next day 00:00)`, as moment().startOf('day') gave. */
function dayWindow(value: string) {
  const day = new Date(value);
  if (Number.isNaN(day.getTime())) return null;
  return { $gte: startOfDay(day), $lt: startOfDay(addDays(day, 1)) };
}

export const TASK_POPULATE = [
  { path: "assignedTo", select: "firstName lastName email" },
  { path: "assignedBy", select: "firstName lastName email" },
  { path: "client", select: "clientName clientIndustry" },
  { path: "experienceIn", select: "name" },
];

export type TaskListOptions = {
  /** when set, only this user's tasks (the `[taskId]` route's segment) */
  assignedTo?: string | null;
};

/**
 * Builds the Mongo filter for the task list.
 *
 * `session` decides whose tasks are visible: an admin sees everyone's, an
 * employee only their own, whatever the request asked for.
 */
export async function buildTaskQuery(
  searchParams: URLSearchParams,
  session: Session,
  options: TaskListOptions = {}
) {
  const get = (key: string) => searchParams.get(key) ?? "";
  const admin = isAdminType(session.userType);

  const searchAssignedBy = get("searchAssignedBy");
  const searchAssignedTo = get("searchAssignedTo");

  const [assignedByUsers, assignedToUsers, clientIds] = await Promise.all([
    searchAssignedBy ? User.find({ email: contains(searchAssignedBy) }).select("_id") : [],
    // #26: an employee's own id wins; their searchAssignedTo is ignored
    admin && searchAssignedTo ? User.find({ email: contains(searchAssignedTo) }).select("_id") : [],
    get("searchClients") ? Client.find({ clientName: contains(get("searchClients")) }).select("_id") : [],
  ]);

  const created = get("selectedCreatedDate") ? dayWindow(get("selectedCreatedDate")) : null;
  const updated = get("selectedUpdatedDate") ? dayWindow(get("selectedUpdatedDate")) : null;
  const experienceIn = get("selectedExperienceIn");

  /*
   * Whose tasks. An employee is always pinned to their own; an admin may ask
   * for one person (the `[taskId]` route) or for everyone.
   */
  const owner = admin ? options.assignedTo || null : session._id;

  return {
    ...(owner ? { assignedTo: owner } : {}),
    ...(get("searchName") && { candidateName: contains(get("searchName")) }),
    ...(get("searchEmail") && { candidateEmail: contains(get("searchEmail")) }),
    ...(get("searchPhone") && { candidatePhone: contains(get("searchPhone")) }),
    ...(get("searchStatus") && { taskStatus: contains(get("searchStatus")) }),
    ...(clientIds.length && { client: { $in: clientIds.map((client) => client._id) } }),
    ...(get("searchLocation") && { candidateLocation: contains(get("searchLocation")) }),
    ...(get("searchMonth") && { statusInterviewDate: contains(get("searchMonth")) }),
    ...(assignedByUsers.length && { assignedBy: { $in: assignedByUsers.map((user) => user._id) } }),
    // only applied for an admin; for an employee `owner` above already pinned it
    ...(assignedToUsers.length && { assignedTo: { $in: assignedToUsers.map((user) => user._id) } }),
    ...(get("searchSourcedFrom") && { sourcedFrom: contains(get("searchSourcedFrom")) }),
    ...(experienceIn && experienceIn !== "Nil" && { experienceIn }),
    ...(get("selectedCurrentOrganisation") && { CurrentOrganisation: contains(get("selectedCurrentOrganisation")) }),
    ...(get("selectedCurrentCtc") && { currentCtc: contains(get("selectedCurrentCtc")) }),
    ...(created && { createdAt: created }),
    ...(updated && { updatedAt: updated }),
  } as Record<string, unknown>;
}

/** `page` / `limit` with the legacy defaults (page 1, 10 per page). */
export function taskPaging(searchParams: URLSearchParams) {
  const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "10", 10) || 10));
  return { page, limit, skip: (page - 1) * limit };
}
