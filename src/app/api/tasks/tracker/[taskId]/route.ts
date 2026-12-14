import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { connectDB } from "@/config/dbConfig";
import StatusTracker from "@/models/StatusTracker";
import Task from "@/models/Task";
import User from "@/models/User";
import { HttpError, requireAnyPermission } from "@/server/auth/session";
import { errorBody } from "@/server/http/error-body";
import { messages } from "@/server/http/messages";
import { isObjectId } from "@/server/http/object-id";

void Task;
void User;

/** One task's status history. The segment is a TASK id here. */
export async function GET(request: NextRequest, ctx: RouteContext<"/api/tasks/tracker/[taskId]">) {
  try {
    const { taskId } = await ctx.params;

    await connectDB();
    await requireAnyPermission(request, ["TK-TSK:view", "SS-TSK:view"]);

    // authentication first, then the id: a malformed task id reached the
    // driver and surfaced as 500. Row visibility on this route is unchanged —
    // any holder of a task view permission may read a task's history, as today.
    if (!isObjectId(taskId)) {
      return NextResponse.json({ message: messages.errors.missingId }, { status: 400 });
    }

    const entries = await StatusTracker.find({ task: taskId })
      .populate("updatedBy", "firstName lastName email userCode")
      .populate("task", "candidateName")
      .sort({ createdAt: -1 });

    return NextResponse.json({ message: "All Status Trackers Fetched Successfully", data: entries });
  } catch (error) {
    if (error instanceof HttpError) return NextResponse.json(errorBody(error), { status: error.status });
    console.error("status tracker by task failed:", error);
    return NextResponse.json({ message: messages.errors.loadFailed }, { status: 500 });
  }
}
