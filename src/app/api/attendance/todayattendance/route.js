import { NextResponse } from "next/server";

import { connectDB } from "@/config/dbConfig";
import Attendance from "@/models/Attendance";
import User from "@/models/User";
import { HttpError, requireUser } from "@/server/auth/session";
import { messages } from "@/server/http/messages";
import { ATTENDANCE_USER_FIELDS, attendanceFilter, todayWindow } from "@/server/services/attendance";

/** Today's records: everyone for an admin, the signed-in employee otherwise. */
export async function GET(request) {
  try {
    await connectDB();
    const session = await requireUser(request);

    const todayAttendance = await Attendance.find(attendanceFilter(session, null, todayWindow()))
      .populate("user", ATTENDANCE_USER_FIELDS);

    return NextResponse.json({ data: todayAttendance, message: messages.attendance.todayOk }, { status: 200 });
  } catch (error) {
    if (error instanceof HttpError) return NextResponse.json({ data: null, message: error.message }, { status: error.status });
    console.error("today attendance failed:", error);
    return NextResponse.json({ data: null, message: messages.errors.attendanceToday }, { status: 500 });
  }
}
