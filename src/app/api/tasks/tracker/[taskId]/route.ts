import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { connectDB } from "@/config/dbConfig";
import StatusTracker from "@/models/StatusTracker";
import Task from "@/models/Task";
import User from "@/models/User";
import { HttpError, requireUser } from "@/server/auth/session";
import { messages } from "@/server/http/messages";

void Task;
void User;

/** One task's status history. The segment is a TASK id here. */
export async function GET(request: NextRequest, ctx: RouteContext<"/api/tasks/tracker/[taskId]">) {
  try {
    const { taskId } = await ctx.params;

    await connectDB();
    await requireUser(request);

    const entries = await StatusTracker.find({ task: taskId })
      .populate("updatedBy", "firstName lastName email userCode")
      .populate("task", "candidateName")
      .sort({ createdAt: -1 });

    return NextResponse.json({ message: "All Status Trackers Fetched Successfully", data: entries });
  } catch (error) {
    if (error instanceof HttpError) return NextResponse.json({ message: error.message }, { status: error.status });
    console.error("status tracker by task failed:", error);
    return NextResponse.json({ message: messages.errors.loadFailed }, { status: 500 });
  }
}
