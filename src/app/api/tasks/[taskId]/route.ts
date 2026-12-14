import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { connectDB } from "@/config/dbConfig";
import Task from "@/models/Task";
import User from "@/models/User";
import Client from "@/models/Client";
import Experience from "@/models/Experience";
import { HttpError, requireAnyPermission, requirePermission } from "@/server/auth/session";
import { errorBody } from "@/server/http/error-body";
import { messages } from "@/server/http/messages";
import { isObjectId } from "@/server/http/object-id";
import { projection } from "@/server/crud/resource-route";
import { TASK_POPULATE, buildTaskQuery, canSeeAllTasks, taskPaging } from "@/server/services/tasks";

/*
 * §7 segment quirk kept: GET takes a USER id (that person's tasks), DELETE
 * takes the task id.
 */
void User;
void Client;
void Experience;

export async function GET(request: NextRequest, ctx: RouteContext<"/api/tasks/[taskId]">) {
  try {
    const { taskId } = await ctx.params;

    await connectDB();
    // TK-TSK:view → anyone's tasks; SS-TSK:view → only when the id is the caller's own
    const session = await requireAnyPermission(request, ["TK-TSK:view", "SS-TSK:view"]);
    if (!canSeeAllTasks(session) && taskId !== session._id) throw new HttpError(messages.errors.forbidden, 403, "FORBIDDEN", { module: "TK-TSK", action: "view" });

    /*
     * After the ownership check: an employee sending an id that is not their
     * own keeps getting 403, well formed or not. For an admin the raw segment
     * went into `assignedTo` and came back as a CastError, which the catch
     * below reported as 500.
     */
    if (!isObjectId(taskId)) {
      return NextResponse.json({ data: null, message: messages.errors.missingId }, { status: 400 });
    }

    const { searchParams } = request.nextUrl;
    const { page, limit, skip } = taskPaging(searchParams);
    const query = await buildTaskQuery(searchParams, session, { assignedTo: taskId });

    /*
     * `?fields=` — a projection, as the shared CRUD routes already accept.
     *
     * Added for the sidebar badge, which reads this route to answer "has
     * anything of mine changed" and needs one timestamp per task. Without it
     * the only shape on offer was ten whole documents with four populated
     * references, five round trips in all, every two minutes per open tab.
     *
     * The populates are skipped when a projection is asked for: the referenced
     * ids are not selected, so there is nothing to resolve, and running them
     * would be four queries that return nothing. The table's own requests send
     * no `fields`, so they are untouched.
     */
    const fields = projection(searchParams.get("fields"));

    let find = Task.find(query);
    if (fields) find = find.select(fields);
    else for (const spec of TASK_POPULATE) find = find.populate(spec);

    const [tasks, totalTasks] = await Promise.all([
      find.sort({ createdAt: -1 }).skip(skip).limit(limit).exec(),
      Task.countDocuments(query),
    ]);

    return NextResponse.json({
      message: "All Tasks Assigned To You Fetched Successfully",
      data: tasks,
      total: totalTasks,
      page,
      totalPages: Math.ceil(totalTasks / limit),
    });
  } catch (error) {
    if (error instanceof HttpError) return NextResponse.json(errorBody(error, { withData: true }), { status: error.status });
    console.error("employee task list failed:", error);
    return NextResponse.json({ data: null, message: "Failed to fetch tasks due to an internal error" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, ctx: RouteContext<"/api/tasks/[taskId]">) {
  try {
    // §7: params is a promise in Next 16; read synchronously this deleted nothing
    const { taskId } = await ctx.params;

    await connectDB();
    await requirePermission(request, "TK-TSK", "delete");

    const deleted = await Task.findByIdAndDelete(taskId);
    if (!deleted) return NextResponse.json({ message: messages.errors.notFound }, { status: 404 });

    return NextResponse.json({ message: "Task deleted successfully" });
  } catch (error) {
    if (error instanceof HttpError) return NextResponse.json(errorBody(error), { status: error.status });
    console.error("task delete failed:", error);
    return NextResponse.json({ message: messages.errors.deleteFailed }, { status: 500 });
  }
}
