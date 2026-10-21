import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { connectDB } from "@/config/dbConfig";
import Attendance from "@/models/Attendance";
// Registers the schemas `populate` resolves by name. Imported for the side
// effect only: TypeScript drops an import whose binding is never read, which
// left Mongoose throwing MissingSchemaError on a cold server.
import "@/models/User";
import { HttpError, requireUser } from "@/server/auth/session";
import { messages } from "@/server/http/messages";
import { ATTENDANCE_USER_FIELDS, attendanceFilter, todayWindow } from "@/server/services/attendance";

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
    const session = await requireUser(request);

    const todayAttendance = await Attendance.find(attendanceFilter(session, todayattendanceId, todayWindow()))
      .populate("user", ATTENDANCE_USER_FIELDS);

    return NextResponse.json({ message: messages.attendance.todayForUserOk, data: todayAttendance });
  } catch (error) {
    if (error instanceof HttpError) return NextResponse.json({ data: null, message: error.message }, { status: error.status });
    console.error("today attendance by user failed:", error);
    return NextResponse.json({ data: null, message: messages.errors.attendanceToday }, { status: 500 });
  }
}
