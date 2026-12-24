import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { connectDB } from "@/config/dbConfig";
import { attendanceRepo } from "@/server/repositories/attendance";
import { HttpError, requireAnyPermission } from "@/server/auth/session";
import { errorBody } from "@/server/http/error-body";
import { messages } from "@/server/http/messages";
import { ATTENDANCE_USER_FIELDS, attendanceScope, todayWindow, withCarriedSessions } from "@/server/services/attendance";

/** Today's records: everyone for AT-ATT:view, the caller's own (SS-ATT:view) otherwise. */
export async function GET(request: NextRequest) {
  try {
    await connectDB();
    const session = await requireAnyPermission(request, ["AT-ATT:view", "SS-ATT:view"]);

    const repo = attendanceRepo();
    const read = (window: { $gte: Date; $lt: Date }) =>
      repo.list(attendanceScope(session, null, window), { populateUser: ATTENDANCE_USER_FIELDS });
    // a night shift opened before midnight and still open counts as today's
    const todayAttendance = await withCarriedSessions(await read(todayWindow()), read);

    return NextResponse.json({ data: todayAttendance, message: messages.attendance.todayOk }, { status: 200 });
  } catch (error) {
    if (error instanceof HttpError) return NextResponse.json(errorBody(error, { withData: true }), { status: error.status });
    console.error("today attendance failed:", error);
    return NextResponse.json({ data: null, message: messages.errors.attendanceToday }, { status: 500 });
  }
}
