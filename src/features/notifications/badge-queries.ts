/**
 * What the sidebar badges ask the server for, and which writes make them ask
 * again.
 *
 * Why this exists as its own module: the badges used to be kept fresh by
 * polling alone, and the three requests they polled with were the expensive
 * kind — the leave and payslip lists came back UNPAGED (paging is opt-in in
 * resourceCollectionRoute, so a URL with no page/limit returns every row), and
 * the tasks request returned ten whole documents with four populated
 * references. That was affordable only because the interval is two minutes and
 * stops entirely while the tab is unfocused — which is also why a new row
 * seemed to need a refresh to show up.
 *
 * The fix is not to poll harder. It is to
 *
 *   1. ask again when something is actually written (`feedsBadges`), and
 *   2. make each request constant-size, so the badge costs the same whether
 *      the collection holds fifty rows or fifty thousand.
 *
 * Together those make the feature cheaper than it was AND fresher: the polling
 * interval is untouched, so no steady-state load is added anywhere.
 *
 * No React and no imports, so the rules can be tested directly.
 */

/** Cache key prefix for every badge query. Invalidating it refetches all three. */
export const NAV_BADGE_KEY = ["nav-badge"] as const;

/** The status both request models default to, i.e. nothing decided yet. */
export const PENDING_STATUS = "inprocessing";

/** The statuses that mean a decision was made. */
export const DECIDED_STATUSES = "yes,no";

/**
 * How many rows a badge request may return.
 *
 * The badge shows "9+" above nine, so a larger window would change nothing a
 * person can see. Twenty is one of the sizes the list contract permits
 * (PAGE_SIZES), which matters because `limit` is validated against that list
 * and silently falls back to ten otherwise.
 *
 * The consequence to know: an admin queue of fifty pending requests is counted
 * as twenty. The display shows "9+" either way. The alternative — fetching all
 * fifty thousand rows a mature collection will hold, every two minutes, in
 * every open tab — is the thing that would actually make the app slow.
 */
export const BADGE_ROWS = 20;

/**
 * Endpoints whose writes change a badge.
 *
 * Scoped deliberately: invalidating on every resource write would send three
 * requests when somebody renames a Designation. Matched by prefix because the
 * mutation hook is given the bare collection endpoint while a caller may pass
 * a per-user list endpoint alongside it.
 */
const BADGE_ENDPOINTS = ["/api/leave-requests", "/api/payslip-requests", "/api/tasks"];

export function feedsBadges(endpoint: string): boolean {
  const path = endpoint.split("?")[0];
  return BADGE_ENDPOINTS.some((candidate) => path === candidate || path.startsWith(`${candidate}/`));
}

/**
 * The rows a badge needs, and nothing else.
 *
 * `fields` keeps the payload to the two columns the counting rules read.
 *
 * One thing it does NOT remove: these two collections populate `requestedBy`
 * and `approvedBy`, and Mongoose puts a populated path back into the projection
 * so it has something to resolve — so a `requestedBy` document still comes
 * back. That is left alone deliberately. With the row cap it is one lookup over
 * at most twenty ids, constant whatever the collection holds, where before the
 * cap it was a lookup over every row in it. Suppressing it would mean changing
 * how the shared CRUD route treats `fields`, which every table's option picker
 * also goes through — a real risk, to save one small bounded query.
 *
 * `status` asks the server for only the rows that role cares about — an admin
 * counts what is still waiting, an employee counts what has been decided since
 * they last looked — so neither pulls the other's rows. `sort` is by
 * `updatedAt` because "changed since you last looked" is the question being
 * answered; sorting by creation date would let a long-standing request that was
 * decided this morning fall outside the window.
 */
/** `queue`: the caller approves these (LV-REQ:approve), so count what is waiting; else what was decided. */
export function leaveBadgeUrl(queue: boolean): string {
  return requestBadgeUrl("/api/leave-requests", "approvalStatus", queue);
}

/** `queue`: the caller decides these (PY-REQ:approve), so count what is waiting; else what was decided. */
export function payslipBadgeUrl(queue: boolean): string {
  return requestBadgeUrl("/api/payslip-requests", "status", queue);
}

function requestBadgeUrl(endpoint: string, statusField: string, queue: boolean): string {
  const params = new URLSearchParams({
    fields: `${statusField},updatedAt`,
    status: queue ? PENDING_STATUS : DECIDED_STATUSES,
    sort: "updatedAt.desc",
    page: "1",
    limit: String(BADGE_ROWS),
  });
  return `${endpoint}?${params}`;
}

/**
 * An employee's recent tasks.
 *
 * `fields=updatedAt` is the change that matters here: without it this route
 * populates `assignedTo`, `assignedBy`, `client` and `experienceIn` and returns
 * whole task documents, for a badge that only compares timestamps.
 */
export function tasksBadgeUrl(userId: string): string {
  const params = new URLSearchParams({ fields: "updatedAt", page: "1", limit: String(BADGE_ROWS) });
  return `/api/tasks/${userId}?${params}`;
}
