import { literal } from "@/features/resources/list-query";

import type { AttendanceCriteria } from "./types";

/*
 * AttendanceCriteria → the MongoDB filter. Kept free of any model import so
 * the service (and tests/attendance/list-filters.test.ts) can call it without a
 * connection. The shapes are the ones the route has always sent.
 */

/** Nothing can have this `_id`, so the filter returns an empty page. */
const MATCH_NOTHING = { _id: { $in: [] as string[] } };

/** Text fields the search box looks at; `date` is a BSON date and cannot be regex-matched. */
export const SEARCH_TEXT_FIELDS = [
  "officeIn",
  "officeOut",
  "lunchIn",
  "lunchOut",
  "breakIn",
  "breakOut",
  "breaks.breakIn",
  "breaks.breakOut",
  "totalWorkingHours",
  "ipAddress",
  "status",
] as const;

const range = (window: { from?: Date; to?: Date }) => ({
  ...(window.from ? { $gte: window.from } : {}),
  ...(window.to ? { $lt: window.to } : {}),
});

export function criteriaToMongo(criteria: AttendanceCriteria): Record<string, unknown> {
  const filter: Record<string, unknown> = {};

  /*
   * Visibility and the email/code boxes are INTERSECTED. They used to be
   * spread into one object with the search filter last, so an employee pinned
   * to `user: <self>` who typed in the email box had that pin replaced by
   * `user: { $in: <whoever matched> }` and saw other people's attendance.
   */
  if (criteria.userId && criteria.userIn) {
    filter.user = { $in: criteria.userIn.filter((id) => id === criteria.userId) };
  } else if (criteria.userId) {
    filter.user = criteria.userId;
  } else if (criteria.userIn) {
    filter.user = { $in: criteria.userIn };
  }

  if (criteria.statusPrefix) filter.status = new RegExp(`^${literal(criteria.statusPrefix)}`, "i");
  if (criteria.matchNothing) Object.assign(filter, MATCH_NOTHING);
  if (criteria.date) filter.date = range(criteria.date);
  if (criteria.created) filter.createdAt = range(criteria.created);

  if (criteria.search) {
    const term = new RegExp(literal(criteria.search.term), "i");
    const clauses: Record<string, unknown>[] = SEARCH_TEXT_FIELDS.map((field) => ({ [field]: term }));
    if (criteria.search.userIds.length) clauses.push({ user: { $in: criteria.search.userIds } });
    filter.$or = clauses;
  }
  return filter;
}

/** Mongo sort document; newest first unless a column was chosen. */
export function sortToMongo(sort?: { field: string; direction: 1 | -1 } | null) {
  return sort ? { [sort.field]: sort.direction } : { createdAt: -1 as const };
}
