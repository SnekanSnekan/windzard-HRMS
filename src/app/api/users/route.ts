import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { connectDB } from "@/config/dbConfig";
import User from "@/models/User";
// Registers the schemas `populate` resolves by name. Imported for the side
// effect only: TypeScript drops an import whose binding is never read, which
// left Mongoose throwing MissingSchemaError on a cold server.
import "@/models/Department";
import "@/models/Designation";
import "@/models/City";
import "@/models/State";
import { HttpError, requireAnyPermission } from "@/server/auth/session";
import { errorBody } from "@/server/http/error-body";
import { messages } from "@/server/http/messages";
import { userListSelect } from "@/server/services/users";

/** Active users only — what the attendance and letter pickers read. */
export async function GET(request: NextRequest) {
  try {
    await connectDB();
    // the directory (HR-DIR) or the full records (HR-EMP); fields follow userListSelect
    const session = await requireAnyPermission(request, ["HR-DIR:view", "HR-EMP:view"]);

    const user = await User.find({ activeStatus: "active" })
      .select(userListSelect(session))
      .populate("department", "name")
      .populate("designation", "name")
      .populate("workLocation", "name")
      .populate("signedBy", "firstName lastName email");

    return NextResponse.json({ data: user, message: messages.users.listOk }, { status: 200 });
  } catch (error) {
    if (error instanceof HttpError) return NextResponse.json(errorBody(error, { withData: true }), { status: error.status });
    console.error("active users list failed:", error);
    return NextResponse.json({ data: null, message: messages.errors.userList }, { status: 500 });
  }
}
