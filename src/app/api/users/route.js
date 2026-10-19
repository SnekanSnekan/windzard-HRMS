import { NextResponse } from "next/server";

import { connectDB } from "@/config/dbConfig";
import User from "@/models/User";
import Department from "@/models/Department";
import Designation from "@/models/Designation";
import City from "@/models/City";
import State from "@/models/State";
import { HttpError, requireUser } from "@/server/auth/session";
import { messages } from "@/server/http/messages";
import { userListSelect } from "@/server/services/users";

/** Active users only — what the attendance and letter pickers read. */
export async function GET(request) {
  try {
    await connectDB();
    const session = await requireUser(request);

    const user = await User.find({ activeStatus: "active" })
      .select(userListSelect(session))
      .populate("department", "name")
      .populate("designation", "name")
      .populate("workLocation", "name")
      .populate("signedBy", "firstName lastName email");

    return NextResponse.json({ data: user, message: messages.users.listOk }, { status: 200 });
  } catch (error) {
    if (error instanceof HttpError) return NextResponse.json({ data: null, message: error.message }, { status: error.status });
    console.error("active users list failed:", error);
    return NextResponse.json({ data: null, message: messages.errors.userList }, { status: 500 });
  }
}
