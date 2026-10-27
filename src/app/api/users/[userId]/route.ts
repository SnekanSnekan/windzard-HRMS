import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { connectDB } from "@/config/dbConfig";
import User from "@/models/User";
import { HttpError, forgetAccountFreshness, isAdminType, requireAdmin, requireUser } from "@/server/auth/session";
import { messages } from "@/server/http/messages";
import { isObjectId } from "@/server/http/object-id";
import { userListSelect } from "@/server/services/users";

/**
 * One user by id — what the user editor reads instead of downloading the whole
 * list. An employee may only read their own record.
 */
export async function GET(request: NextRequest, ctx: RouteContext<"/api/users/[userId]">) {
  try {
    const { userId } = await ctx.params;

    await connectDB();
    const session = await requireUser(request);
    if (!isAdminType(session.userType) && userId !== session._id) {
      return NextResponse.json({ data: null, message: messages.errors.forbidden }, { status: 403 });
    }

    /*
     * The guard this route has always had, from the shared helper and after
     * the two checks above, so the order is the same on every by-id route:
     * authentication, then authorisation, then the id. The status an existing
     * caller sees is unchanged — an admin still gets 400, and an anonymous
     * caller is still refused by the proxy before the route runs.
     */
    if (!isObjectId(userId)) {
      return NextResponse.json({ data: null, message: messages.errors.missingId }, { status: 400 });
    }

    const user = await User.findById(userId)
      .select(userListSelect(session))
      .populate("department", "name")
      .populate("designation", "name")
      .populate("workLocation", "name")
      .populate("signedBy", "firstName lastName email");

    if (!user) return NextResponse.json({ data: null, message: messages.auth.noUser }, { status: 404 });

    return NextResponse.json({ data: user, message: messages.users.listOk });
  } catch (error) {
    if (error instanceof HttpError) return NextResponse.json({ data: null, message: error.message }, { status: error.status });
    console.error("user read failed:", error);
    return NextResponse.json({ data: null, message: messages.errors.userList }, { status: 500 });
  }
}

/** Admin only. */
export async function DELETE(request: NextRequest, ctx: RouteContext<"/api/users/[userId]">) {
  try {
    // §7: Next 16 removed synchronous params. Read synchronously this was
    // undefined, so findByIdAndDelete deleted nothing and still answered 200.
    const { userId } = await ctx.params;

    await connectDB();
    const session = await requireAdmin(request);

    if (userId === session._id) {
      return NextResponse.json({ message: messages.errors.deleteSelf }, { status: 400 });
    }

    const deleted = await User.findByIdAndDelete(userId);
    if (!deleted) return NextResponse.json({ message: messages.auth.noUser }, { status: 404 });

    // a deleted user's session must stop working now, not when their cached
    // account state expires (see forgetAccountFreshness in server/auth/session)
    forgetAccountFreshness(userId);

    return NextResponse.json({ message: messages.users.deleteOk });
  } catch (error) {
    if (error instanceof HttpError) return NextResponse.json({ message: error.message }, { status: error.status });
    console.error("user delete failed:", error);
    return NextResponse.json({ message: messages.errors.userDelete }, { status: 500 });
  }
}
