import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { connectDB } from "@/config/dbConfig";
import { attendanceRepo } from "@/server/repositories/attendance";
import { HttpError, requireAnyPermission } from "@/server/auth/session";
import { errorBody } from "@/server/http/error-body";
import { messages } from "@/server/http/messages";
import { isObjectId } from "@/server/http/object-id";
import { ATTENDANCE_USER_FIELDS, attendanceScope, todayWindow } from "@/server/services/attendance";

/**
 * Today's record for one user — what the punch register reads. The segment is
 * a USER id (legacy naming, kept per §7).
 *
 * Two bugs were fixed here: `params` is a promise in Next 16, so the id read as
 * undefined, and the fallback branch it then took was copy-pasted from the
 * leave-request route and populated `requestedBy`, so every call ended in a
 * 500. The stray default import of a missing export (§7) is gone too.
 */
export async function GET(request: NextRequest, ctx: RouteContext<"/api/attendance/todayattendance/[todayattendanceId]">) {
  try {
    const { todayattendanceId } = await ctx.params;

    await connectDB();
    const session = await requireAnyPermission(request, ["AT-ATT:view", "SS-ATT:view"]);
    // throws 403 for an employee asking for somebody else, so authorisation
    // answers before the id is judged
    const criteria = attendanceScope(session, todayattendanceId, todayWindow());

    // a malformed user id became a CastError here, reported as 500 by the
    // catch below; it is a bad request
    if (!isObjectId(todayattendanceId)) {
      return NextResponse.json({ data: null, message: messages.errors.missingId }, { status: 400 });
    }

    const todayAttendance = await attendanceRepo().list(criteria, { populateUser: ATTENDANCE_USER_FIELDS });

    return NextResponse.json({ message: messages.attendance.todayForUserOk, data: todayAttendance });
  } catch (error) {
    if (error instanceof HttpError) return NextResponse.json(errorBody(error, { withData: true }), { status: error.status });
    console.error("today attendance by user failed:", error);
    return NextResponse.json({ data: null, message: messages.errors.attendanceToday }, { status: 500 });
  }
}
