import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { connectDB } from "@/config/dbConfig";
import Task from "@/models/Task";
import User from "@/models/User";
import Client from "@/models/Client";
import Experience from "@/models/Experience";
import { HttpError, requireAnyPermission } from "@/server/auth/session";
import { errorBody } from "@/server/http/error-body";
import { canSeeAllTasks } from "@/server/services/tasks";
import { messages } from "@/server/http/messages";

void User;
void Client;
void Experience;

/** Every task, for the dashboard's status counts. Employees see only their own. */
export async function GET(request: NextRequest) {
  try {
    await connectDB();
    const session = await requireAnyPermission(request, ["TK-TSK:view", "SS-TSK:view"]);
    const scope = canSeeAllTasks(session) ? {} : { assignedTo: session._id };

    const allTaskStats = await Task.find(scope)
      .populate("assignedTo", "firstName lastName email")
      .populate("assignedBy", "firstName lastName email")
      .populate("client", "clientName clientIndustry")
      .populate("experienceIn")
      .sort({ createdAt: -1 });

    return NextResponse.json({ message: "All Task Stats Fetched Successfully", data: allTaskStats });
  } catch (error) {
    if (error instanceof HttpError) return NextResponse.json(errorBody(error), { status: error.status });
    console.error("task stats failed:", error);
    return NextResponse.json({ message: messages.errors.loadFailed }, { status: 500 });
  }
}
