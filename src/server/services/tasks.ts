import { addDays, startOfDay } from "date-fns";

import Client from "@/models/Client";
import User from "@/models/User";
import { can, type Session } from "@/server/auth/session";
import { literal } from "@/features/resources/list-query";
import { decodeFilterValues } from "@/features/tasks/filter-values";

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

/**
 * One filter, which may now hold several values — they are OR-ed, so picking
 * Shortlisted and Joined lists both rather than nothing.
 *
 * `$in` takes regexes, so a multi-valued substring filter stays one clause.
 */
const containsAny = (values: string[]) =>
  values.length === 1 ? contains(values[0]) : { $in: values.map((value) => new RegExp(literal(value), "i")) };

/** The same, for the lookup that turns typed text into referenced ids. */
const matchesAny = (field: string, values: string[]) => ({
  $or: values.map((value) => ({ [field]: contains(value) })),
});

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

/** TK-TSK:view: every task, not just those assigned to the caller. */
export const canSeeAllTasks = (session: Session) => can(session, "TK-TSK", "view");

/** The task's own text columns the search box looks through. */
const SEARCH_FIELDS = ["candidateName", "candidateEmail", "candidatePhone", "candidateLocation", "CurrentOrganisation", "sourcedFrom", "taskStatus"];

/**
 * The search box (`?q=`): one text looked for in every column the table shows,
 * the client and the people included. It is a `$or`, so it only ever narrows:
 * the caller's own-tasks scope and the filters still apply beside it.
 */
async function searchClause(q: string) {
  const text = q.trim().slice(0, 100);
  if (!text) return null;
  const [people, clients] = await Promise.all([
    User.find({ $or: ["firstName", "lastName", "email"].map((field) => ({ [field]: contains(text) })) }).select("_id"),
    Client.find({ clientName: contains(text) }).select("_id"),
  ]);
  const ids = (docs: { _id: unknown }[]) => ({ $in: docs.map((doc) => doc._id) });
  return [
    ...SEARCH_FIELDS.map((field) => ({ [field]: contains(text) })),
    { client: ids(clients) },
    { assignedTo: ids(people) },
    { assignedBy: ids(people) },
  ];
}

export type TaskListOptions = {
  /** when set, only this user's tasks (the `[taskId]` route's segment) */
  assignedTo?: string | null;
};

/**
 * Builds the Mongo filter for the task list.
 *
 * `session` decides whose tasks are visible: TK-TSK:view sees everyone's,
 * anyone else (SS-TSK:view, checked by the route) only their own, whatever the
 * request asked for.
 */
export async function buildTaskQuery(
  searchParams: URLSearchParams,
  session: Session,
  options: TaskListOptions = {}
) {
  const get = (key: string) => searchParams.get(key) ?? "";
  /** a filter's values; [] when it was not sent */
  const list = (key: string) => decodeFilterValues(get(key));
  const admin = canSeeAllTasks(session);

  const searchAssignedBy = list("searchAssignedBy");
  // #26: an employee's own id wins; their searchAssignedTo is ignored
  const searchAssignedTo = admin ? list("searchAssignedTo") : [];
  const searchClients = list("searchClients");

  const [assignedByUsers, assignedToUsers, clientDocs] = await Promise.all([
    searchAssignedBy.length ? User.find(matchesAny("email", searchAssignedBy)).select("_id") : [],
    searchAssignedTo.length ? User.find(matchesAny("email", searchAssignedTo)).select("_id") : [],
    searchClients.length ? Client.find(matchesAny("clientName", searchClients)).select("_id") : [],
  ]);

  /*
   * A filter that matched nobody must still narrow the list.
   *
   * These three are typed text resolved to ids, and the clause used to be
   * added only `if (ids.length)`. So filtering by a client or a colleague who
   * does not exist dropped the clause entirely and answered with EVERY task —
   * the one answer that is certainly wrong, and the one that looks like the
   * filter is being ignored.
   */
  const idsIn = (sent: string[], found: { _id: unknown }[]) =>
    sent.length ? { $in: found.map((doc) => doc._id) } : null;

  const assignedByFilter = idsIn(searchAssignedBy, assignedByUsers);
  const assignedToFilter = idsIn(searchAssignedTo, assignedToUsers);
  const clientFilter = idsIn(searchClients, clientDocs);

  const created = get("selectedCreatedDate") ? dayWindow(get("selectedCreatedDate")) : null;
  const updated = get("selectedUpdatedDate") ? dayWindow(get("selectedUpdatedDate")) : null;
  const experienceIn = list("selectedExperienceIn").filter((value) => value !== "Nil");

  /*
   * Whose tasks. An employee is always pinned to their own; an admin may ask
   * for one person (the `[taskId]` route) or for everyone.
   */
  const owner = admin ? options.assignedTo || null : session._id;
  const search = await searchClause(get("q"));

  return {
    ...(owner ? { assignedTo: owner } : {}),
    ...(list("searchName").length && { candidateName: containsAny(list("searchName")) }),
    ...(list("searchEmail").length && { candidateEmail: containsAny(list("searchEmail")) }),
    ...(list("searchPhone").length && { candidatePhone: containsAny(list("searchPhone")) }),
    ...(list("searchStatus").length && { taskStatus: containsAny(list("searchStatus")) }),
    ...(clientFilter && { client: clientFilter }),
    ...(list("searchLocation").length && { candidateLocation: containsAny(list("searchLocation")) }),
    ...(list("searchMonth").length && { statusInterviewDate: containsAny(list("searchMonth")) }),
    ...(assignedByFilter && { assignedBy: assignedByFilter }),
    // only applied for an admin; for an employee `owner` above already pinned it
    ...(assignedToFilter && { assignedTo: assignedToFilter }),
    ...(list("searchSourcedFrom").length && { sourcedFrom: containsAny(list("searchSourcedFrom")) }),
    ...(experienceIn.length && { experienceIn: { $in: experienceIn } }),
    ...(list("selectedCurrentOrganisation").length && {
      CurrentOrganisation: containsAny(list("selectedCurrentOrganisation")),
    }),
    ...(list("selectedCurrentCtc").length && { currentCtc: containsAny(list("selectedCurrentCtc")) }),
    ...(created && { createdAt: created }),
    ...(updated && { updatedAt: updated }),
    ...(search && { $or: search }),
  } as Record<string, unknown>;
}

/** `page` / `limit` with the legacy defaults (page 1, 10 per page). */
export function taskPaging(searchParams: URLSearchParams) {
  const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "10", 10) || 10));
  return { page, limit, skip: (page - 1) * limit };
}
