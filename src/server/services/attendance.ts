import { TZDate } from "@date-fns/tz";
import { addDays, addMonths, endOfMonth, isValid, parse, startOfDay, startOfMonth } from "date-fns";

import User from "@/models/User";
import { HttpError, can, forbidden, type Session } from "@/server/auth/session";
import { messages } from "@/server/http/messages";
import { PUNCH_REFUSALS } from "@/features/attendance/punch-state";
import { formatDuration, workedMs, type BreakSpan } from "@/features/attendance/worked-time";
import { literal } from "@/features/resources/list-query";
import type { Window } from "@/server/db/cutover";
import { criteriaToMongo } from "@/server/repositories/attendance/mongo-filter";
import type { AttendanceCriteria, AttendanceRepo } from "@/server/repositories/attendance/types";

/*
 * Attendance business rules (blueprint §5: services hold "attendance windows").
 *
 * Time zone (D8): "today" and "this month" are computed in one explicit zone
 * instead of whatever the host clock happens to be, so moving the app to a UTC
 * box cannot shift every punch by 5h30. The zone is APP_TIME_ZONE, defaulting
 * to Asia/Kolkata (to be confirmed against production, §15).
 */

export const TIME_ZONE = process.env.APP_TIME_ZONE || "Asia/Kolkata";

/** The user fields the attendance routes populate. Never the password. */
export const ATTENDANCE_USER_FIELDS =
  " userType userCode titles firstName lastName email workEmail mobileNumber altMobileNumber isAdmin isActive role";

const nowInZone = () => TZDate.tz(TIME_ZONE);
/** Mongo compares plain Dates; TZDate carries the zone only for the arithmetic above. */
const plain = (date: Date) => new Date(date.getTime());

/** `[today 00:00, tomorrow 00:00)` in the app's zone. */
export function todayWindow() {
  const now = nowInZone();
  return { $gte: plain(startOfDay(now)), $lt: plain(startOfDay(addDays(now, 1))) };
}

/**
 * `[1st 00:00, last day 00:00)` in the app's zone.
 *
 * The last day of the month is excluded. That is the legacy behaviour
 * (`new Date(y, m + 1, 0)`) and is ledger #10, still awaiting sign-off, so it
 * is reproduced rather than fixed.
 */
export function monthWindow() {
  const now = nowInZone();
  return { $gte: plain(startOfMonth(now)), $lt: plain(startOfDay(endOfMonth(now))) };
}

/**
 * Which user's rows this session may read.
 * AT-ATT:view: whoever was asked for, or everyone. SS-ATT:view: always themselves.
 * @throws HttpError 403 when a self-service caller asks for somebody else, or
 *         the caller holds neither permission
 */
export function visibleUserId(session: Session, requestedUserId?: string | null): string | null {
  if (can(session, "AT-ATT", "view")) return requestedUserId || null;
  if (!can(session, "SS-ATT", "view")) throw forbidden("AT-ATT", "view");
  if (requestedUserId && requestedUserId !== session._id) {
    throw new HttpError(messages.errors.forbidden, 403, "FORBIDDEN", { module: "AT-ATT", action: "view" });
  }
  return session._id;
}

/** The Month box's own format, and the spellings worth accepting beside it. */
const MONTH_FORMATS = ["MMMM-yyyy", "MMM-yyyy", "yyyy-MM"];

/**
 * The Month box → a window on `date`.
 *
 * This used to be `{ date: { $regex: month } }`, which never matched anything:
 * `date` is declared `type: Date` on the schema, and a `$regex` against a BSON
 * date matches no document and raises no error — so choosing a month silently
 * emptied the table. (The legacy screen filtered the month TEXT of rows it had
 * already loaded, which is why the same idea worked there.)
 *
 * The bounds are built in the app's zone, like `todayWindow` and
 * `monthWindow`, so a server moved to a UTC box does not shift the month by
 * 5h30. Unlike `monthWindow` the last day is INCLUDED: that exclusion is
 * ledger #10, a legacy quirk reproduced deliberately for "this month", and
 * repeating it in a filter would quietly drop the 30th from every search.
 *
 * The box accepts free text, so a value that is not a month matches nothing
 * rather than being dropped — a filter that is on but ignored is what this
 * whole function is being fixed for.
 */
function monthWindowOf(value: string): Window | null {
  for (const pattern of MONTH_FORMATS) {
    const parsed = parse(value, pattern, new Date());
    if (!isValid(parsed)) continue;
    const start = startOfMonth(TZDate.tz(TIME_ZONE, parsed.getFullYear(), parsed.getMonth(), 1));
    return { from: plain(start), to: plain(addMonths(start, 1)) };
  }
  return null;
}

/**
 * The table's own search box → the clauses one row may match on.
 *
 * `q` was parsed by `listQuerySchema` and sent by the table, and then nothing
 * read it: typing in the box refetched and returned the same rows. The table
 * runs in `manualFiltering` mode on this screen, so it does not filter what it
 * is given either — the search simply did nothing.
 *
 * `date` is not searched: it is a BSON date, and a regex cannot match one.
 * Everything else on the row is a string, and the person is reached through
 * their user document the way the email and user-code boxes already do.
 */
async function searchCriteria(q: string): Promise<NonNullable<AttendanceCriteria["search"]>> {
  const term = new RegExp(literal(q), "i");
  const users = await User.find({
    $or: [{ email: term }, { userCode: term }, { firstName: term }, { lastName: term }],
  }).select("_id");
  // the row's own text fields are listed once, per store (mongo-filter.ts / pg.ts)
  return { term: q, userIds: users.map((user: { _id: unknown }) => String(user._id)) };
}

/** Columns the list may be ordered by: fields of the attendance document itself. */
export const ATTENDANCE_SORT_FIELDS: Record<string, string> = {
  date: "date",
  officeIn: "officeIn",
  officeOut: "officeOut",
  totalWorkingHours: "totalWorkingHours",
  ipAddress: "ipAddress",
  status: "status",
};

/**
 * The /attendance list filters, read from the query string.
 *
 * `email`, `code` and `status` keep the legacy "starts with" match, now
 * case-INSENSITIVE. Case sensitivity was not a feature: the Status box offers
 * "Present" and "absent" — the lower-case spelling the legacy filter used —
 * while the schema stores "Absent", so `^absent` matched no record and the
 * Absent filter always came back empty. The same applies to anything typed by
 * hand into the email and user-code boxes, which accept free text.
 *
 * `month` and `q` are explained above. `from`/`to` bound the day. Values are
 * escaped, so none of them can be a regular expression (ledger #16).
 */
export async function attendanceSearchCriteria(searchParams: URLSearchParams): Promise<AttendanceCriteria> {
  const get = (key: string) => (searchParams.get(key) ?? "").trim();
  const startsWith = (value: string) => new RegExp(`^${literal(value)}`, "i");

  const q = get("q");
  const email = get("email");
  const code = get("code");
  const month = get("month");
  const status = get("status");
  const from = get("from");
  const to = get("to");

  const criteria: AttendanceCriteria = {};

  // email and user code live on the user (still in MongoDB), so they resolve to ids first
  if (email || code) {
    const users = await User.find({
      ...(email ? { email: startsWith(email) } : {}),
      ...(code ? { userCode: startsWith(code) } : {}),
    }).select("_id");
    criteria.userIn = users.map((user: { _id: unknown }) => String(user._id));
  }
  if (status) criteria.statusPrefix = status;
  if (month) {
    const window = monthWindowOf(month);
    if (window) criteria.date = window;
    else criteria.matchNothing = true;
  }
  if (from || to) {
    criteria.created = {
      ...(from ? { from: new Date(`${from}T00:00:00.000Z`) } : {}),
      ...(to ? { to: new Date(`${to}T23:59:59.999Z`) } : {}),
    };
  }
  if (q) criteria.search = await searchCriteria(q);
  return criteria;
}

/** The same filters as the MongoDB query they become (kept for the filter tests). */
export async function attendanceSearchFilter(searchParams: URLSearchParams) {
  return criteriaToMongo(await attendanceSearchCriteria(searchParams));
}

/**
 * The session's visibility plus an optional createdAt window, as criteria.
 * @throws HttpError 403 (see visibleUserId)
 */
export function attendanceScope(
  session: Session,
  requestedUserId?: string | null,
  window?: { $gte: Date; $lt: Date }
): AttendanceCriteria {
  const userId = visibleUserId(session, requestedUserId);
  return {
    ...(window ? { created: { from: window.$gte, to: window.$lt } } : {}),
    ...(userId ? { userId } : {}),
  };
}

/**
 * Who a new record belongs to: AT-ATT:create may record on someone else's
 * behalf; SS-ATT:create punches only for themselves (a body `user` is ignored).
 * @throws HttpError 403 when the caller holds neither
 */
export function punchOwner(session: Session, requestedUserId?: string) {
  if (can(session, "AT-ATT", "create")) return requestedUserId || session._id;
  if (can(session, "SS-ATT", "create")) return session._id;
  throw forbidden("AT-ATT", "create");
}

/** Is this caller making an admin correction (AT-ATT:edit) rather than a punch? */
export const isAttendanceAdmin = (session: Session) => can(session, "AT-ATT", "edit");

/** AT-ATT:edit changes any record; a punch (SS-ATT:create) only the caller's own. */
export function assertCanEdit(session: Session, record: { user?: unknown }) {
  if (isAttendanceAdmin(session)) return;
  if (!can(session, "SS-ATT", "create")) throw forbidden("AT-ATT", "edit");
  if (String(record.user) !== session._id) {
    throw new HttpError(messages.errors.forbidden, 403, "FORBIDDEN", { module: "AT-ATT", action: "edit" });
  }
}

/* ---------- the Office In / Office Out session ---------- */

/**
 * Status for a day that was opened but never closed. The Attendance schema
 * already carries `status` (default "Absent"), so reusing it means no new
 * field, no migration and no scheduled job.
 */
export const AUTO_CLOSED = "Auto Closed";
export const PRESENT = "Present";

/** Every punch flag, so a closed day can never leave Lunch or Break "open". */
const ALL_FLAGS = {
  buttonDisabledOfficeIn: true,
  buttonDisabledLunchIn: true,
  buttonDisabledLunchOut: true,
  buttonDisabledBreakIn: true,
  buttonDisabledBreakOut: true,
  buttonDisabledOfficeOut: true,
};

/** Server time, in the business zone, as the ISO string the records store. */
export const punchStamp = () => new Date().toISOString();

/**
 * Closes any day this user opened and never closed, before today.
 *
 * `officeOut` is deliberately left empty: nobody knows when they actually
 * left, and inventing a time would put a false figure into the record. The day
 * is marked `Auto Closed` and every punch flag is switched off, so Lunch and
 * Break cannot stay active and the next day's register starts clean.
 *
 * Runs on the server before each Office In, so it never depends on anyone
 * opening the dashboard. A night shift still open from before midnight is
 * shown as today's (OPEN_SESSION_HOURS) and closed with Office Out; only a new
 * Office In, which means that session is over, closes it here. Today's own
 * open row is never touched, so a repeated Office In cannot close it.
 */
export function closeStaleSessions(repo: AttendanceRepo, userId: string) {
  return repo.closeStaleSessions(userId, todayWindow().$gte, { ...ALL_FLAGS, status: AUTO_CLOSED });
}

/**
 * How long an Office In without an Office Out stays the CURRENT session.
 *
 * Attendance is filed by calendar day, but a night shift (say 21:00 to 06:00)
 * crosses midnight: from 00:00 its row belongs to yesterday, the register found
 * no row for "today", offered Office In again and could not take Office Out.
 * So a session opened within this many hours and still open keeps showing as
 * today's until it is closed. Older than this, it is left for the next Office
 * In to auto-close.
 */
export const OPEN_SESSION_HOURS = 16;

/** Opened (Office In), not closed (no Office Out) and not auto-closed. */
export const isOpenSession = (r: { officeIn?: unknown; officeOut?: unknown; status?: unknown }) =>
  Boolean(r.officeIn) && !r.officeOut && r.status !== AUTO_CLOSED;

/** `[now - OPEN_SESSION_HOURS, start of today)`, or null once that is empty (late in the day). */
export function carryOverWindow(now = new Date()) {
  const from = new Date(now.getTime() - OPEN_SESSION_HOURS * 3_600_000);
  const to = todayWindow().$gte;
  return from < to ? { $gte: from, $lt: to } : null;
}

/** A punch as milliseconds, whether stored as a Date or an ISO string. */
const stampOf = (value: unknown) => new Date(value as string).getTime() || 0;

/** The owner's id whether `user` is populated or not. */
const ownerIdOf = (r: { user?: any }) => String(r.user?._id ?? r.user ?? "");

/**
 * Today's rows plus, for each user with no row today, a session they opened
 * before midnight and have not closed yet (a night shift). `readEarlier`
 * lists the caller's rows (their attendanceScope) for a window.
 */
export async function withCarriedSessions<T extends { user?: any; officeIn?: unknown; officeOut?: unknown; status?: unknown }>(
  todayRows: T[],
  readEarlier: (window: { $gte: Date; $lt: Date }) => Promise<T[]>
): Promise<T[]> {
  const window = carryOverWindow();
  if (!window) return todayRows;
  const hasToday = new Set(todayRows.map(ownerIdOf));
  const carried = new Map<string, T>();
  // newest first, so each user keeps their latest open session
  for (const row of (await readEarlier(window)).filter(isOpenSession)) {
    const owner = ownerIdOf(row);
    if (hasToday.has(owner)) continue;
    const kept = carried.get(owner);
    if (!kept || stampOf(row.officeIn) > stampOf(kept.officeIn)) carried.set(owner, row);
  }
  return [...carried.values(), ...todayRows];
}

/**
 * The status a punch leaves behind.
 *
 * `status` is the server's to set, not the caller's: Office In marks the day
 * Present, and Lunch, Break and Office Out must not undo that. Nothing in the
 * register sends a status today, but the route accepted one, so a stale or
 * hand-made body could flip a punched-in day back to "Absent".
 *
 *  - a status in the body is honoured only for AT-ATT:edit (the edit screens);
 *  - a day with no Office In is left exactly as it is;
 *  - a punched-in day that reads blank or "Absent" is put back to Present;
 *  - any other status an admin has set (a half day, say) is left alone.
 */
export function punchStatus(
  record: { officeIn?: unknown; status?: unknown },
  requested: string | undefined,
  session: Session
) {
  if (requested && isAttendanceAdmin(session)) return { status: requested };
  if (!record.officeIn) return {};

  const current = typeof record.status === "string" ? record.status.trim() : "";
  const needsPresent = current === "" || current.toLowerCase() === "absent";
  return needsPresent ? { status: PRESENT } : {};
}

/**
 * Net worked ms up to `officeOutIso`, minus the lunch and break pauses.
 *
 * Delegates to the one shared implementation, so the figure the server stores
 * is produced by exactly the function the timer on screen uses.
 */
export function netWorkedMs(
  record: PauseRecord,
  officeOutIso: string
): number {
  const iso = (value: unknown) => (typeof value === "string" ? value : null);
  return workedMs(
    {
      officeIn: iso(record.officeIn),
      officeOut: officeOutIso,
      lunchIn: iso(record.lunchIn),
      lunchOut: iso(record.lunchOut),
      breakIn: iso(record.breakIn),
      breakOut: iso(record.breakOut),
      breaks: record.breaks,
    },
    new Date(officeOutIso)
  );
}

/** HH:MM:SS, the format totalWorkingHours has always stored. */
export const formatWorkedDuration = formatDuration;

/**
 * What Office Out writes: the server's own time, the hours worked, and every
 * flag off so no Lunch or Break stays active behind a closed day.
 *
 * The total is computed HERE, from the stamp this function just took and the
 * pauses already on the record — not taken from the request.
 *
 * The client used to send a total it had computed with its own clock, while
 * the server stamped `officeOut` a moment later with its own. The two drifted
 * by the round-trip, so a record could store 00:00:04 for a span that was
 * really 00:00:05, and the saved figure disagreed with both the server's
 * timestamps and the last value on screen.
 */
export function officeOutUpdate(
  record: PauseRecord
) {
  const officeOut = punchStamp();
  return {
    officeOut,
    ...ALL_FLAGS,
    status: PRESENT,
    totalWorkingHours: formatWorkedDuration(netWorkedMs(record, officeOut)),
  };
}

/* ---------- punch sequence ---------- */

type PauseRecord = {
  officeIn?: unknown;
  lunchIn?: unknown;
  lunchOut?: unknown;
  breakIn?: unknown;
  breakOut?: unknown;
  breaks?: BreakSpan[] | null;
};

const stamped = (value: unknown) => typeof value === "string" && value.trim() !== "";

/**
 * Why a pause punch must be refused, or null when it is valid.
 *
 * The UI already greys out the wrong buttons, but that is a hint, not a rule:
 * a double-tap, a stale tab or a replayed request would otherwise overwrite
 * `lunchIn` with a later stamp and silently shorten the deducted pause, or
 * write a `lunchOut` with no `lunchIn` for it to close.
 *
 * Only the four pause fields are policed, and only one pause may be open at a
 * time. Office Out is deliberately NOT blocked while a pause is open: leaving
 * during lunch is legitimate, and workedMs counts an open pause up to the
 * close, so the total stays correct.
 *
 * Admin corrections bypass this — the same PUT backs the admin edit form,
 * where setting these fields out of order is the whole point.
 */
export function punchSequenceError(record: PauseRecord, body: Record<string, unknown>): string | null {
  const punching = (field: string) => field in body && stamped(body[field]);

  if (!stamped(record.officeIn) && (punching("lunchIn") || punching("breakIn") || punching("lunchOut") || punching("breakOut"))) {
    return PUNCH_REFUSALS.officeInFirst;
  }

  const onLunch = stamped(record.lunchIn) && !stamped(record.lunchOut);
  const onBreak = stamped(record.breakIn) && !stamped(record.breakOut);

  if (punching("lunchIn")) {
    if (stamped(record.lunchIn)) return PUNCH_REFUSALS.lunchStarted;
    if (onBreak) return PUNCH_REFUSALS.endBreakFirst;
  }
  if (punching("lunchOut")) {
    if (!stamped(record.lunchIn)) return PUNCH_REFUSALS.lunchInFirst;
    if (stamped(record.lunchOut)) return PUNCH_REFUSALS.lunchEnded;
  }
  if (punching("breakIn")) {
    // repeat breaks are fine once the last one has ended (archiveBreak keeps it)
    if (onBreak) return PUNCH_REFUSALS.breakOpen;
    if (onLunch) return PUNCH_REFUSALS.endLunchFirst;
  }
  if (punching("breakOut")) {
    if (!onBreak) return PUNCH_REFUSALS.breakInFirst;
  }

  return null;
}
