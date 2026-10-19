import { NextResponse } from "next/server";

import { connectDB } from "@/config/dbConfig";
import Attendance from "@/models/Attendance";
import User from "@/models/User";
import { HttpError, requireUser } from "@/server/auth/session";
import { messages } from "@/server/http/messages";
import {
  ATTENDANCE_USER_FIELDS,
  assertCanEdit,
  attendanceFilter,
  attendanceSearchFilter,
  punchOwner,
} from "@/server/services/attendance";
import { listQuerySchema } from "@/features/resources/list-query";
import { attendanceCreateSchema, attendanceUpdateSchema } from "@/features/attendance/schemas";
import { firstIssue } from "@/features/auth/schemas";

/* §7: no module-level connectDB(); each handler awaits it. */

/**
 * Every record for an admin, the signed-in employee's own records otherwise.
 *
 * Month / email / user-code / status / date-range filtering and paging all run
 * in MongoDB. Paging is opt-in, so callers that still want the whole list
 * (the profile tab, the dashboard) keep getting it.
 */
export async function GET(request) {
  try {
    await connectDB();
    const session = await requireUser(request);

    const { searchParams } = request.nextUrl;
    const query = listQuerySchema.parse(Object.fromEntries(searchParams.entries()));
    const paged = searchParams.has("page") || searchParams.has("limit");

    const filter = {
      // `user` lets a caller ask for one person; an employee is pinned to themselves
      ...attendanceFilter(session, searchParams.get("user")),
      ...(await attendanceSearchFilter(searchParams)),
    };

    let find = Attendance.find(filter).populate("user", ATTENDANCE_USER_FIELDS).sort({ createdAt: -1 });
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
    if (error instanceof HttpError) return NextResponse.json({ data: null, message: error.message }, { status: error.status });
    // ledger #32: same 500, but with the envelope every other route returns
    console.error("attendance list failed:", error);
    return NextResponse.json({ data: null, message: messages.errors.attendanceList }, { status: 500 });
  }
}

/** Office In: creates the day's record. */
export async function POST(request) {
  try {
    await connectDB();
    const session = await requireUser(request);

    const parsed = attendanceCreateSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) return NextResponse.json({ message: firstIssue(parsed.error) }, { status: 400 });

    const { user, ...rest } = parsed.data;
    const newattendance = await Attendance.create({ ...rest, user: punchOwner(session, user) });

    return NextResponse.json({ message: messages.attendance.createOk, data: newattendance });
  } catch (error) {
    if (error instanceof HttpError) return NextResponse.json({ message: error.message }, { status: error.status });
    console.error("attendance create failed:", error);
    return NextResponse.json({ message: messages.errors.attendanceCreate }, { status: 500 });
  }
}

/** The later punches and the admin edit form. */
export async function PUT(request) {
  try {
    await connectDB();
    const session = await requireUser(request);

    const parsed = attendanceUpdateSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) return NextResponse.json({ message: firstIssue(parsed.error) }, { status: 400 });
    const { _id, ...update } = parsed.data;

    const record = await Attendance.findById(_id);
    if (!record) return NextResponse.json({ message: messages.attendance.notFound }, { status: 404 });
    assertCanEdit(session, record);

    const updatedAttendance = await Attendance.findByIdAndUpdate(_id, update, { new: true });
    return NextResponse.json({ message: messages.attendance.updateOk, data: updatedAttendance });
  } catch (error) {
    if (error instanceof HttpError) return NextResponse.json({ message: error.message }, { status: error.status });
    console.error("attendance update failed:", error);
    return NextResponse.json({ message: messages.errors.attendanceUpdate }, { status: 500 });
  }
}
