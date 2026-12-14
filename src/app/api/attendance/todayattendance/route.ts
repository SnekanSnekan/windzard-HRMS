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
import { ATTENDANCE_USER_FIELDS, attendanceFilter, todayWindow } from "@/server/services/attendance";

/** Today's records: everyone for AT-ATT:view, the caller's own (SS-ATT:view) otherwise. */
export async function GET(request: NextRequest) {
  try {
    await connectDB();
    const session = await requireAnyPermission(request, ["AT-ATT:view", "SS-ATT:view"]);

    const todayAttendance = await Attendance.find(attendanceFilter(session, null, todayWindow()))
      .populate("user", ATTENDANCE_USER_FIELDS);

    return NextResponse.json({ data: todayAttendance, message: messages.attendance.todayOk }, { status: 200 });
  } catch (error) {
    if (error instanceof HttpError) return NextResponse.json(errorBody(error, { withData: true }), { status: error.status });
    console.error("today attendance failed:", error);
    return NextResponse.json({ data: null, message: messages.errors.attendanceToday }, { status: 500 });
  }
}
