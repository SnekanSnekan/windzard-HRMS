import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { connectDB } from "@/config/dbConfig";
import StatusTracker from "@/models/StatusTracker";
import Task from "@/models/Task";
import User from "@/models/User";
import { HttpError, requireAnyPermission } from "@/server/auth/session";
import { errorBody } from "@/server/http/error-body";
import { messages } from "@/server/http/messages";
import { statusTrackerSchema } from "@/features/tasks/schemas";
import { parseTrackerUpdate } from "@/features/tasks/tracker-update";

void Task;
void User;

const POPULATE = [
  ["updatedBy", "firstName lastName email userCode"],
  ["task", "candidateName"],
];

const fail = (error: unknown, log: string, fallback: string) => {
  if (error instanceof HttpError) return NextResponse.json(errorBody(error), { status: error.status });
  console.error(`${log}:`, error);
  return NextResponse.json({ message: fallback }, { status: 500 });
};

export async function GET(request: NextRequest) {
  try {
    await connectDB();
    await requireAnyPermission(request, ["TK-TSK:view", "SS-TSK:view"]);

    let find = StatusTracker.find({});
    for (const [path, fields] of POPULATE) find = find.populate(path, fields);

    return NextResponse.json({
      message: "All Status Fetched Successfully",
      data: await find.sort({ createdAt: -1 }).exec(),
    });
  } catch (error) {
    return fail(error, "status tracker list failed", messages.errors.loadFailed);
  }
}

/** A status change on a task; the entry is always attributed to the signed-in user. */
export async function POST(request: NextRequest) {
  try {
    await connectDB();
    const session = await requireAnyPermission(request, ["TK-TSK:edit", "SS-TSK:edit"]);

    const parsed = statusTrackerSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json({ message: parsed.error.issues[0]?.message ?? "Invalid request" }, { status: 400 });
    }

    const newStatus = await StatusTracker.create({ ...parsed.data, updatedBy: session._id });
    return NextResponse.json({ message: "Status created successfully", data: newStatus });
  } catch (error) {
    return fail(error, "status tracker create failed", messages.errors.createFailed);
  }
}

export async function PUT(request: NextRequest) {
  try {
    await connectDB();
    await requireAnyPermission(request, ["TK-TSK:edit", "SS-TSK:edit"]);

    const body = await request.json().catch(() => ({}));
    /*
     * D-partial: a PUT validates only the fields the body actually carries,
     * as the shared CRUD factory already does for every other update in this
     * codebase. See src/features/tasks/tracker-update.ts for why this route
     * used to reject a partial body the legacy route accepted.
     */
    const parsed = parseTrackerUpdate(body);
    if (!parsed.ok) {
      return NextResponse.json({ message: parsed.message }, { status: parsed.status });
    }

    const updatedstatus = await StatusTracker.findByIdAndUpdate(parsed.id, parsed.update, { new: true });
    if (!updatedstatus) return NextResponse.json({ message: messages.errors.notFound }, { status: 404 });

    return NextResponse.json({ message: "Status Update Successfully", data: updatedstatus });
  } catch (error) {
    return fail(error, "status tracker update failed", messages.errors.updateFailed);
  }
}
