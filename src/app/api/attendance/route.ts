import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { connectDB } from "@/config/dbConfig";
import Attendance from "@/models/Attendance";
// Registers the schemas `populate` resolves by name. Imported for the side
// effect only: TypeScript drops an import whose binding is never read, which
// left Mongoose throwing MissingSchemaError on a cold server.
import "@/models/User";
import { HttpError, requireAnyPermission } from "@/server/auth/session";
import { errorBody } from "@/server/http/error-body";
import { messages } from "@/server/http/messages";
import {
  ATTENDANCE_SORT_FIELDS,
  ATTENDANCE_USER_FIELDS,
  PRESENT,
  assertCanEdit,
  attendanceFilter,
  attendanceSearchFilter,
  closeStaleSessions,
  officeOutUpdate,
  punchOwner,
  punchStatus,
  punchStamp,
  todayWindow,
  punchSequenceError,
  isAttendanceAdmin,
} from "@/server/services/attendance";
import { listQuerySchema, parseSort } from "@/features/resources/list-query";
import { PUNCH_REFUSALS, archiveBreak } from "@/features/attendance/punch-state";
import { attendanceCreateSchema, attendanceUpdateSchema } from "@/features/attendance/schemas";
import { firstIssue } from "@/features/auth/schemas";

/* §7: no module-level connectDB(); each handler awaits it. */

/**
 * Every record for AT-ATT:view, the caller's own records (SS-ATT:view) otherwise.
 *
 * Month / email / user-code / status / date-range filtering and paging all run
 * in MongoDB. Paging is opt-in, so callers that still want the whole list
 * (the profile tab, the dashboard) keep getting it.
 */
export async function GET(request: NextRequest) {
  try {
    await connectDB();
    const session = await requireAnyPermission(request, ["AT-ATT:view", "SS-ATT:view"]);

    const { searchParams } = request.nextUrl;
    const query = listQuerySchema.parse(Object.fromEntries(searchParams.entries()));
    const paged = searchParams.has("page") || searchParams.has("limit");

    const filter = {
      // `user` lets a caller ask for one person; an employee is pinned to themselves
      ...attendanceFilter(session, searchParams.get("user")),
      ...(await attendanceSearchFilter(searchParams)),
    };

    /*
     * `query.sort` was parsed and then thrown away — the order was always
     * `createdAt: -1`, so the sortable column headers on the All Attendance
     * table changed the URL and returned the same page. `parseSort` maps a
     * column id through an allow-list, so nothing a caller sends can reach
     * `.sort()` unchecked, and an unknown column falls back to newest first.
     */
    const order = parseSort(query.sort, ATTENDANCE_SORT_FIELDS);
    let find = Attendance.find(filter)
      .populate("user", ATTENDANCE_USER_FIELDS)
      .sort(order ? { [order.field]: order.direction } : { createdAt: -1 });
    if (paged) find = find.skip((query.page - 1) * query.limit).limit(query.limit);

    const [attendances, total] = await Promise.all([
      find.exec(),
      paged ? Attendance.countDocuments(filter) : null,
    ]);

    return NextResponse.json(
      {
        data: attendances,
        message: messages.attendance.listOk,
        ...(paged ? { total, page: query.page, limit: query.limit } : {}),
      },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof HttpError) return NextResponse.json(errorBody(error, { withData: true }), { status: error.status });
    // ledger #32: same 500, but with the envelope every other route returns
    console.error("attendance list failed:", error);
    return NextResponse.json({ data: null, message: messages.errors.attendanceList }, { status: 500 });
  }
}

/**
 * Office In: opens today's session.
 *
 *  - the punch time is the SERVER's, in the business zone, not the browser's;
 *  - any earlier day left open is closed first (status "Auto Closed", no
 *    invented checkout time), so a missed Office Out never blocks today;
 *  - a second Office In on the same day is refused rather than creating a
 *    duplicate record, which would split the day's history in two.
 */
export async function POST(request: NextRequest) {
  try {
    await connectDB();
    const session = await requireAnyPermission(request, ["AT-ATT:create", "SS-ATT:create"]);

    const parsed = attendanceCreateSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) return NextResponse.json({ message: firstIssue(parsed.error) }, { status: 400 });

    const { user, date, officeIn, ...rest } = parsed.data;
    const owner = punchOwner(session, user);

    // resolve yesterday before opening today; never waits for the dashboard
    await closeStaleSessions(Attendance, owner);

    const stamp = punchStamp();
    /*
     * One atomic write: the day opens only if this user has no record in
     * today's window yet, so two quick clicks cannot both insert.
     * (A unique index on user + day would close the last of the race; that is
     * a migration, so it is reported rather than applied.)
     */
    const result = await Attendance.findOneAndUpdate(
      { user: owner, createdAt: todayWindow() },
      {
        $setOnInsert: {
          ...rest,
          user: owner,
          date: stamp,
          officeIn: stamp,
          status: PRESENT,
          buttonDisabledOfficeIn: true,
          createdAt: new Date(stamp),
        },
      },
      { new: true, upsert: true, rawResult: true }
    );

    const doc = result.value ?? result;
    if (!result?.lastErrorObject?.upserted) {
      return NextResponse.json({ message: messages.attendance.alreadyIn, data: doc }, { status: 409 });
    }

    return NextResponse.json({ message: messages.attendance.createOk, data: doc });
  } catch (error) {
    if (error instanceof HttpError) return NextResponse.json(errorBody(error), { status: error.status });
    console.error("attendance create failed:", error);
    return NextResponse.json({ message: messages.errors.attendanceCreate }, { status: 500 });
  }
}

/** The later punches and the admin edit form. */
export async function PUT(request: NextRequest) {
  try {
    await connectDB();
    const session = await requireAnyPermission(request, ["AT-ATT:edit", "SS-ATT:create"]);

    const parsed = attendanceUpdateSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) return NextResponse.json({ message: firstIssue(parsed.error) }, { status: 400 });
    // `status` is handled by punchStatus below, never written straight from the body
    const { _id, status: requestedStatus, ...body } = parsed.data;

    const record = await Attendance.findById(_id);
    if (!record) return NextResponse.json({ message: messages.attendance.notFound }, { status: 404 });
    assertCanEdit(session, record);

    /*
     * Office Out is a session close, not a plain field write: the server
     * stamps the time and switches every punch flag off. A day that is already
     * closed stays closed, and no later punch may reopen it.
     */
    const closing = "officeOut" in body;
    if (record.officeOut) {
      return NextResponse.json({ message: messages.attendance.alreadyOut, data: record }, { status: 409 });
    }

    /*
     * Duplicate or out-of-order pause punches are refused here, not just
     * greyed out in the UI. Admin corrections go through the same PUT and are
     * exempt, since fixing a record out of order is what that form is for.
     */
    if (!isAttendanceAdmin(session)) {
      const invalid = punchSequenceError(record, body);
      if (invalid) return NextResponse.json({ message: invalid, data: record }, { status: 409 });
    }
    const archived = archiveBreak(record, body);
    const update = {
      // officeOutUpdate computes totalWorkingHours itself, so a body value cannot override it
      ...body,
      ...archived,
      ...(closing ? officeOutUpdate(record) : {}),
      // a punched-in day stays Present whichever punch this is
      ...punchStatus(record, requestedStatus, session),
    };

    /*
     * Starting another break moves the finished one into `breaks`. The write
     * only lands if that break is still the latest, so a double-tap cannot
     * store it twice and deduct it twice.
     */
    const unchanged = archived ? { breakIn: record.breakIn, breakOut: record.breakOut } : {};
    const updatedAttendance = await Attendance.findOneAndUpdate({ _id, ...unchanged }, update, { new: true });
    if (archived && !updatedAttendance) {
      return NextResponse.json({ message: PUNCH_REFUSALS.breakOpen, data: record }, { status: 409 });
    }
    return NextResponse.json({ message: messages.attendance.updateOk, data: updatedAttendance });
  } catch (error) {
    if (error instanceof HttpError) return NextResponse.json(errorBody(error), { status: error.status });
    console.error("attendance update failed:", error);
    return NextResponse.json({ message: messages.errors.attendanceUpdate }, { status: 500 });
  }
}
