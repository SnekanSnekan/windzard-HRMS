import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { connectDB } from "@/config/dbConfig";
import Task from "@/models/Task";
import User from "@/models/User";
import Client from "@/models/Client";
import Experience from "@/models/Experience";
import { HttpError, can, requireAnyPermission, requirePermission } from "@/server/auth/session";
import { errorBody } from "@/server/http/error-body";
import { messages } from "@/server/http/messages";
import { TASK_POPULATE, buildTaskQuery, taskPaging } from "@/server/services/tasks";
import { addTasksSchema, taskUpdateSchema } from "@/features/tasks/schemas";
import { classifyFileRef } from "@/lib/file-ref";
import { StorageError, verifyStoredObject } from "@/server/storage/service";

/*
 * The recruitment pipeline list and its writes.
 *
 * Kept from the legacy route (§7 contract freeze): the URL, the filter
 * parameter names, the `{ data, total, page, totalPages, message }` envelope,
 * every message string, and DELETE taking a JSON body.
 *
 * The models imported but not referenced register themselves with Mongoose so
 * populate can resolve the refs.
 */
void User;
void Client;
void Experience;

const fail = (error: unknown, log: string, fallback: string, status = 500) => {
  if (error instanceof HttpError) return NextResponse.json(errorBody(error, { withData: true }), { status: error.status });
  console.error(`${log}:`, error);
  return NextResponse.json({ data: null, message: fallback }, { status });
};

export async function GET(request: NextRequest) {
  try {
    await connectDB();
    // TK-TSK:view → every task; SS-TSK:view → the caller's own (buildTaskQuery pins it)
    const session = await requireAnyPermission(request, ["TK-TSK:view", "SS-TSK:view"]);

    const { searchParams } = request.nextUrl;
    const { page, limit, skip } = taskPaging(searchParams);
    const query = await buildTaskQuery(searchParams, session);

    let find = Task.find(query);
    for (const spec of TASK_POPULATE) find = find.populate(spec);

    const [tasks, totalTasks] = await Promise.all([
      find.sort({ createdAt: -1 }).skip(skip).limit(limit).exec(),
      Task.countDocuments(query),
    ]);

    /*
     * `experienceInName`: the name of the task's Experience, and "Unknown"
     * only when the task has none.
     *
     * The legacy route (route.js:225-238) built a map of Experience id → name
     * and then looked that map up with the *populated* `experienceIn`
     * document instead of its id, so the lookup never hit and the
     * `|| "Unknown"` fallback won on every row — including rows whose
     * Experience was right there. Ledger #25 recorded the constant as Keep;
     * it is deliberately fixed here (API-COMPARISON-REPORT.md §1), because
     * the field carried no information at all and nothing reads it: the table
     * renders `experienceIn.name` itself (tasks-table.tsx:121).
     *
     * The old second branch, `experienceIn === "Nil"`, stays dead: the field
     * is an ObjectId ref defaulting to null (models/Task.ts:77-81), never
     * that string.
     */
    const tasksWithExperienceNames = tasks.map((task) => {
      const row = task.toObject();
      const experience = row.experienceIn as { name?: string } | null | undefined;
      return { ...row, experienceInName: experience?.name || "Unknown" };
    });

    return NextResponse.json({
      data: tasksWithExperienceNames,
      total: totalTasks,
      page,
      totalPages: Math.ceil(totalTasks / limit),
      message: "Filtered tasks fetched successfully",
    });
  } catch (error) {
    return fail(error, "task list failed", "Failed to fetch tasks due to an internal error");
  }
}

/**
 * One task per uploaded file.
 *
 * `files` is the only body shape: one placeholder task per file, whose
 * candidate details are filled in afterwards by editing the task.
 *
 * `manualTask` is stored as the TEXT the admin typed. It used to be
 * `Boolean(body.manualTask)`, which Mongoose cast to the string "true"/"false"
 * on this String field — discarding the description, and making every
 * admin-created row draw the manual-task icon because a non-empty string is
 * truthy.
 */
export async function POST(request: NextRequest) {
  try {
    await connectDB();
    const session = await requireAnyPermission(request, ["TK-TSK:create", "SS-TSK:create"]);

    const parsed = addTasksSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json({ message: parsed.error.issues[0]?.message ?? "Invalid request" }, { status: 400 });
    }
    const body = parsed.data;

    const files = body.files ?? [];
    if (files.length === 0) {
      return NextResponse.json({ message: messages.errors.noFiles }, { status: 400 });
    }

    // TK-TSK:create may assign to anyone; self-service (SS-TSK:create) only to themselves.
    // The creator is always the signed-in user.
    const assignedTo = can(session, "TK-TSK", "create") ? (body.assignedTo ?? null) : session._id;
    const ownership = {
      createdBy: session._id,
      assignedTo,
      assignedBy: session._id,
      // the description, as typed — absent stays absent rather than becoming "false"
      ...(body.manualTask ? { manualTask: body.manualTask } : {}),
    };

    /*
     * Requirement 12: a storage key is only stored once the object behind it is
     * confirmed. A signed upload token is permission to write, not evidence the
     * bytes arrived, and the size declared when the token was issued was never
     * compared with what was actually sent — so each key is read back from
     * Supabase and re-judged on its real size and content type against the
     * attachment ceiling.
     *
     * Legacy Firebase URLs and demo blob:/data: values are not keys and pass
     * through untouched; the hybrid read path still handles them.
     */
    for (const file of files) {
      if (classifyFileRef(file) !== "supabase") continue;
      try {
        await verifyStoredObject(file, { expectedModule: "tasks" });
      } catch (error) {
        if (error instanceof StorageError) {
          return NextResponse.json({ message: error.message }, { status: error.status });
        }
        throw error;
      }
    }

    const documents = files.map((file) => ({ files: file, ...ownership }));

    const newlyCreatedTasks = await Task.insertMany(documents);

    return NextResponse.json({ message: "Task added successfully", newlyCreatedTasks });
  } catch (error) {
    if (error instanceof HttpError) return NextResponse.json(errorBody(error), { status: error.status });
    console.error("task create failed:", error);
    return NextResponse.json({ message: messages.errors.createFailed }, { status: 400 });
  }
}

/** One task by `_id`, or many by `taskIds` (the bulk reassign / status change). */
export async function PUT(request: NextRequest) {
  try {
    await connectDB();
    const session = await requireAnyPermission(request, ["TK-TSK:edit", "SS-TSK:edit"]);
    const editAll = can(session, "TK-TSK", "edit");

    const reqBody = await request.json().catch(() => ({}));
    const { _id, taskIds, ...rest } = reqBody;

    /*
     * §7: the same rules the create path applies. This route validated nothing
     * — `rest` went straight into findByIdAndUpdate / updateMany — so an edit
     * could store an email or a phone number the form would have refused, and
     * `interviewDate` could be set to any string on a Date path.
     *
     * Partial, because an edit sends only the fields that changed.
     */
    const parsed = taskUpdateSchema.safeParse(rest);
    if (!parsed.success) {
      return NextResponse.json({ message: parsed.error.issues[0]?.message ?? "Invalid request" }, { status: 400 });
    }

    // reassigning is TK-TSK:edit (§8: derived from what the UI hides)
    const update = editAll ? parsed.data : omit(parsed.data, ["assignedTo", "assignedBy", "createdBy"]);

    if (_id) {
      const task = await Task.findById(_id).select("assignedTo");
      if (!task) return NextResponse.json({ message: messages.errors.notFound }, { status: 404 });
      if (!editAll && String(task.assignedTo) !== session._id) {
        return NextResponse.json(
          errorBody(new HttpError(messages.errors.forbidden, 403, "FORBIDDEN", { module: "TK-TSK", action: "edit" })),
          { status: 403 }
        );
      }
      const updatedTask = await Task.findByIdAndUpdate(_id, update, { new: true });
      return NextResponse.json({ message: "Task Update Successfully", data: updatedTask });
    }

    if (!Array.isArray(taskIds) || taskIds.length === 0) {
      return NextResponse.json({ message: messages.errors.missingId }, { status: 400 });
    }
    // a bulk edit only ever touches the caller's own tasks without TK-TSK:edit
    const scope = editAll ? {} : { assignedTo: session._id };
    const updatedTasks = await Task.updateMany({ _id: { $in: taskIds }, ...scope }, { $set: update });
    return NextResponse.json({ message: "Tasks Updated Successfully", data: updatedTasks });
  } catch (error) {
    if (error instanceof HttpError) return NextResponse.json(errorBody(error), { status: error.status });
    console.error("task update failed:", error);
    return NextResponse.json({ message: messages.errors.updateFailed }, { status: 500 });
  }
}

/** TK-TSK:delete. Takes the id(s) in a JSON body, as the legacy route did (§7). */
export async function DELETE(request: NextRequest) {
  try {
    await connectDB();
    await requirePermission(request, "TK-TSK", "delete");

    const reqBody = await request.json().catch(() => ({}));
    if (reqBody._id) {
      const deletedTask = await Task.findByIdAndDelete(reqBody._id);
      if (!deletedTask) return NextResponse.json({ message: messages.errors.notFound }, { status: 404 });
      return NextResponse.json({ message: "Task Deleted Successfully", data: deletedTask });
    }
    if (!Array.isArray(reqBody.taskIds) || reqBody.taskIds.length === 0) {
      return NextResponse.json({ message: messages.errors.missingId }, { status: 400 });
    }
    const deletedTasks = await Task.deleteMany({ _id: { $in: reqBody.taskIds } });
    return NextResponse.json({ message: "Tasks Deleted Successfully", data: deletedTasks });
  } catch (error) {
    if (error instanceof HttpError) return NextResponse.json(errorBody(error), { status: error.status });
    console.error("task delete failed:", error);
    return NextResponse.json({ message: messages.errors.deleteFailed }, { status: 500 });
  }
}

function omit(source: Record<string, unknown>, keys: string[]) {
  return Object.fromEntries(Object.entries(source).filter(([key]) => !keys.includes(key)));
}
