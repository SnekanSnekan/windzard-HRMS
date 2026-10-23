import { TZDate } from "@date-fns/tz";
import { addDays, endOfMonth, startOfDay, startOfMonth } from "date-fns";

import User from "@/models/User";
import { HttpError, isAdminType, type Session } from "@/server/auth/session";
import { messages } from "@/server/http/messages";
import { literal } from "@/features/resources/list-query";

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
 * Admin: whoever was asked for, or everyone. Employee: always themselves.
 * @throws HttpError 403 when an employee asks for somebody else
 */
export function visibleUserId(session: Session, requestedUserId?: string | null): string | null {
  if (isAdminType(session.userType)) return requestedUserId || null;
  if (requestedUserId && requestedUserId !== session._id) throw new HttpError(messages.errors.forbidden, 403);
  return session._id;
}

/**
 * The /attendance list filters, read from the query string.
 *
 * `email`, `code` and `status` keep the legacy "starts with", case-sensitive
 * match; `month` matches the stored date text, as the legacy screen's Month box
 * did. `from`/`to` bound the day. Values are escaped, so none of them can be a
 * regular expression (ledger #16).
 */
export async function attendanceSearchFilter(searchParams: URLSearchParams) {
  const get = (key: string) => (searchParams.get(key) ?? "").trim();
  const startsWith = (value: string) => new RegExp(`^${literal(value)}`);

  const email = get("email");
  const code = get("code");
  const month = get("month");
  const status = get("status");
  const from = get("from");
  const to = get("to");

  const filter: Record<string, unknown> = {};

  // email and user code live on the populated user, so they resolve to ids first
  if (email || code) {
    const users = await User.find({
      ...(email ? { email: startsWith(email) } : {}),
      ...(code ? { userCode: startsWith(code) } : {}),
    }).select("_id");
    filter.user = { $in: users.map((user) => user._id) };
  }
  if (status) filter.status = startsWith(status);
  if (month) filter.date = { $regex: literal(month), $options: "i" };
  if (from || to) {
    filter.createdAt = {
      ...(from ? { $gte: new Date(`${from}T00:00:00.000Z`) } : {}),
      ...(to ? { $lt: new Date(`${to}T23:59:59.999Z`) } : {}),
    };
  }
  return filter;
}

/** Mongo filter for a window plus the session's visibility. */
export function attendanceFilter(
  session: Session,
  requestedUserId?: string | null,
  window?: { $gte: Date; $lt: Date }
) {
  const userId = visibleUserId(session, requestedUserId);
  return {
    ...(window ? { createdAt: window } : {}),
    ...(userId ? { user: userId } : {}),
  };
}

/**
 * Who a new record belongs to: an employee can only punch for themselves, an
 * admin may record on someone else's behalf.
 */
export function punchOwner(session: Session, requestedUserId?: string) {
  return isAdminType(session.userType) && requestedUserId ? requestedUserId : session._id;
}

/** An employee may only change their own record. */
export function assertCanEdit(session: Session, record: { user?: unknown }) {
  if (!isAdminType(session.userType) && String(record.user) !== session._id) {
    throw new HttpError(messages.errors.forbidden, 403);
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
 * opening the dashboard.
 */
export async function closeStaleSessions(AttendanceModel: any, userId: string) {
  const today = todayWindow();
  const result = await AttendanceModel.updateMany(
    {
      user: userId,
      createdAt: { $lt: today.$gte },
      officeIn: { $nin: [null, ""] },
      $or: [{ officeOut: null }, { officeOut: "" }, { officeOut: { $exists: false } }],
    },
    { $set: { ...ALL_FLAGS, status: AUTO_CLOSED } }
  );
  return result.modifiedCount ?? 0;
}

/**
 * The status a punch leaves behind.
 *
 * `status` is the server's to set, not the caller's: Office In marks the day
 * Present, and Lunch, Break and Office Out must not undo that. Nothing in the
 * register sends a status today, but the route accepted one, so a stale or
 * hand-made body could flip a punched-in day back to "Absent".
 *
 *  - a status in the body is honoured only for an admin (the edit screens);
 *  - a day with no Office In is left exactly as it is;
 *  - a punched-in day that reads blank or "Absent" is put back to Present;
 *  - any other status an admin has set (a half day, say) is left alone.
 */
export function punchStatus(
  record: { officeIn?: unknown; status?: unknown },
  requested: string | undefined,
  session: Session
) {
  if (requested && isAdminType(session.userType)) return { status: requested };
  if (!record.officeIn) return {};

  const current = typeof record.status === "string" ? record.status.trim() : "";
  const needsPresent = current === "" || current.toLowerCase() === "absent";
  return needsPresent ? { status: PRESENT } : {};
}

/**
 * What Office Out writes: the server's own time, the hours worked, and every
 * flag off so no Lunch or Break stays active behind a closed day.
 */
export function officeOutUpdate(totalWorkingHours?: string | null) {
  return {
    officeOut: punchStamp(),
    ...ALL_FLAGS,
    status: PRESENT,
    ...(totalWorkingHours ? { totalWorkingHours } : {}),
  };
}
