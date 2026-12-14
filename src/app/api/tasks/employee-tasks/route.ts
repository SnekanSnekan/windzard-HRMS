import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { connectDB } from "@/config/dbConfig";
import Task from "@/models/Task";
import { HttpError, can, requireAnyPermission } from "@/server/auth/session";
import { errorBody } from "@/server/http/error-body";
import { messages } from "@/server/http/messages";
import { taskSchema } from "@/features/tasks/schemas";

/** The task form's create: one task, with at most one file (legacy behaviour). */
export async function POST(request: NextRequest) {
  try {
    await connectDB();
    const session = await requireAnyPermission(request, ["TK-TSK:create", "SS-TSK:create"]);

    const body = await request.json().catch(() => ({}));
    const parsed = taskSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ message: parsed.error.issues[0]?.message ?? "Invalid request" }, { status: 400 });
    }

    const { files, ...rest } = parsed.data;
    const admin = can(session, "TK-TSK", "create");

    const newlyCreatedTasks = await Task.create({
      ...rest,
      // the legacy route stored the first file, or the string "nil"
      files: Array.isArray(files) && files.length ? files[0] : "nil",
      createdBy: session._id,
      assignedBy: session._id,
      // without TK-TSK:create, work can only be created for oneself
      assignedTo: admin ? (rest.assignedTo ?? session._id) : session._id,
    });

    return NextResponse.json({ message: "Tasks added successfully", newlyCreatedTasks });
  } catch (error) {
    if (error instanceof HttpError) return NextResponse.json(errorBody(error), { status: error.status });
    console.error("employee task create failed:", error);
    return NextResponse.json({ message: messages.errors.createFailed }, { status: 500 });
  }
}
