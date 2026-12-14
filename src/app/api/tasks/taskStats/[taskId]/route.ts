import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { connectDB } from "@/config/dbConfig";
import Task from "@/models/Task";
import User from "@/models/User";
import Client from "@/models/Client";
import { HttpError, requireAnyPermission } from "@/server/auth/session";
import { errorBody } from "@/server/http/error-body";
import { canSeeAllTasks } from "@/server/services/tasks";
import { messages } from "@/server/http/messages";
import { isObjectId } from "@/server/http/object-id";

void User;
void Client;

/** One employee's tasks, for their dashboard counts. The segment is a USER id. */
export async function GET(request: NextRequest, ctx: RouteContext<"/api/tasks/taskStats/[taskId]">) {
  try {
    const { taskId } = await ctx.params;

    await connectDB();
    const session = await requireAnyPermission(request, ["TK-TSK:view", "SS-TSK:view"]);
    if (!canSeeAllTasks(session) && taskId !== session._id) throw new HttpError(messages.errors.forbidden, 403, "FORBIDDEN", { module: "TK-TSK", action: "view" });

    // after the ownership check, so an employee still gets 403; a malformed
    // id used to reach `assignedTo` and surface as a 500 CastError
    if (!isObjectId(taskId)) {
      return NextResponse.json({ message: messages.errors.missingId }, { status: 400 });
    }

    const stats = await Task.find({ assignedTo: taskId })
      .populate("assignedTo", "firstName lastName email")
      .populate("assignedBy", "firstName lastName email")
      .populate("client", "clientName clientIndustry")
      .sort({ createdAt: -1 });

    return NextResponse.json({ message: "All EMP Task Stats Fetched Successfully", data: stats });
  } catch (error) {
    if (error instanceof HttpError) return NextResponse.json(errorBody(error), { status: error.status });
    console.error("employee task stats failed:", error);
    return NextResponse.json({ message: messages.errors.loadFailed }, { status: 500 });
  }
}
