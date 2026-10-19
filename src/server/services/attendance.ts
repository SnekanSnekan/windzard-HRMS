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
