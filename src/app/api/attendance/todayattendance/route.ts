import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { connectDB } from "@/config/dbConfig";
import { attendanceRepo } from "@/server/repositories/attendance";
import { HttpError, requireAnyPermission } from "@/server/auth/session";
import { errorBody } from "@/server/http/error-body";
import { messages } from "@/server/http/messages";
import { ATTENDANCE_USER_FIELDS, attendanceScope, todayWindow } from "@/server/services/attendance";

/** Today's records: everyone for AT-ATT:view, the caller's own (SS-ATT:view) otherwise. */
export async function GET(request: NextRequest) {
  try {
    await connectDB();
    const session = await requireAnyPermission(request, ["AT-ATT:view", "SS-ATT:view"]);

    const todayAttendance = await attendanceRepo().list(attendanceScope(session, null, todayWindow()), {
      populateUser: ATTENDANCE_USER_FIELDS,
    });

    return NextResponse.json({ data: todayAttendance, message: messages.attendance.todayOk }, { status: 200 });
  } catch (error) {
    if (error instanceof HttpError) return NextResponse.json(errorBody(error, { withData: true }), { status: error.status });
    console.error("today attendance failed:", error);
    return NextResponse.json({ data: null, message: messages.errors.attendanceToday }, { status: 500 });
  }
}
