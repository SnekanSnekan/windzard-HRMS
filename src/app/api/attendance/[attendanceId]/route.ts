import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { connectDB } from "@/config/dbConfig";
import Attendance from "@/models/Attendance";
// Registers the schemas `populate` resolves by name. Imported for the side
// effect only: TypeScript drops an import whose binding is never read, which
// left Mongoose throwing MissingSchemaError on a cold server.
import "@/models/User";
import { HttpError, requireAnyPermission, requirePermission } from "@/server/auth/session";
import { errorBody } from "@/server/http/error-body";
import { messages } from "@/server/http/messages";
import { isObjectId } from "@/server/http/object-id";
import { ATTENDANCE_USER_FIELDS, attendanceFilter, monthWindow, visibleUserId } from "@/server/services/attendance";

/**
 * One user's attendance for the current month.
 *
 * Segment quirk kept (§7): GET takes a USER id here, DELETE takes the record id.
 */
export async function GET(request: NextRequest, ctx: RouteContext<"/api/attendance/[attendanceId]">) {
  try {
    // §7: Next 16 removed synchronous params. Reading it synchronously gave
    // undefined, which silently fell through to "every user's records".
    const { attendanceId } = await ctx.params;

    await connectDB();
    const session = await requireAnyPermission(request, ["AT-ATT:view", "SS-ATT:view"]);
    // throws 403 for an employee asking for somebody else, so authorisation
    // still answers before the id is judged
    const filter = attendanceFilter(session, attendanceId, monthWindow());

    // a malformed user id reached the driver here and came back as a
    // CastError, which the catch below reported as 500; it is a bad request
    if (!isObjectId(attendanceId)) {
      return NextResponse.json({ data: null, message: messages.errors.missingId }, { status: 400 });
    }

    const records = await Attendance.find(filter)
      .populate("user", ATTENDANCE_USER_FIELDS)
      .sort({ createdAt: -1 });

    return NextResponse.json({
      message: visibleUserId(session, attendanceId) ? messages.attendance.monthOk : messages.attendance.monthAllOk,
      data: records,
    });
  } catch (error) {
    if (error instanceof HttpError) return NextResponse.json(errorBody(error, { withData: true }), { status: error.status });
    console.error("attendance month failed:", error);
    return NextResponse.json({ data: null, message: messages.errors.attendanceList }, { status: 500 });
  }
}

/** AT-ATT:delete. */
export async function DELETE(request: NextRequest, ctx: RouteContext<"/api/attendance/[attendanceId]">) {
  try {
    const { attendanceId } = await ctx.params;
    await connectDB();
    await requirePermission(request, "AT-ATT", "delete");

    await Attendance.findByIdAndDelete(attendanceId);
    return NextResponse.json({ message: messages.attendance.deleteOk });
  } catch (error) {
    if (error instanceof HttpError) return NextResponse.json(errorBody(error), { status: error.status });
    console.error("attendance delete failed:", error);
    return NextResponse.json({ message: messages.errors.attendanceDelete }, { status: 500 });
  }
}
