import { Types } from "mongoose";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { connectDB } from "@/config/dbConfig";
import Job from "@/models/Job";
import JobApplication from "@/models/JobApplication";
import { applicationStatusesSchema, DEFAULT_APPLICATION_STATUSES } from "@/features/jobs/schemas";
import { HttpError, requirePermission } from "@/server/auth/session";
import { errorBody } from "@/server/http/error-body";
import { isObjectId } from "@/server/http/object-id";
import { messages } from "@/server/http/messages";

/*
 * RC-JOB:edit: replace one job's applicant statuses (add, remove, reorder).
 *
 * A status that applicants of this job still hold cannot be removed: they
 * would be left on a stage the screen no longer offers. The admin moves them
 * first, and the refusal names how many and which status.
 */
export async function PUT(request: NextRequest, ctx: { params: Promise<{ jobId: string }> }) {
  try {
    const { jobId } = await ctx.params;
    if (!isObjectId(jobId)) return NextResponse.json({ message: messages.errors.missingId }, { status: 400 });

    await connectDB();
    await requirePermission(request, "RC-JOB", "edit");

    const parsed = applicationStatusesSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json({ message: parsed.error.issues[0]?.message ?? "Invalid request" }, { status: 400 });
    }
    const statuses = parsed.data.statuses;

    const job = await Job.findById(jobId).select("applicationStatuses").lean<{ applicationStatuses?: string[] }>();
    if (!job) return NextResponse.json({ message: messages.errors.notFound }, { status: 404 });

    const before = job.applicationStatuses?.length ? job.applicationStatuses : [...DEFAULT_APPLICATION_STATUSES];
    const removed = before.filter((name) => !statuses.includes(name));
    if (removed.length > 0) {
      const inUse = (await JobApplication.aggregate([
        { $match: { job: new Types.ObjectId(jobId), status: { $in: removed } } },
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ])) as Array<{ _id: string; count: number }>;
      if (inUse.length > 0) {
        const { _id: name, count } = inUse[0];
        return NextResponse.json(
          {
            message: `${count} applicant${count === 1 ? " is" : "s are"} still marked "${name}". Move them to another status before removing it.`,
          },
          { status: 409 }
        );
      }
    }

    const updated = await Job.findByIdAndUpdate(jobId, { applicationStatuses: statuses }, { new: true });
    return NextResponse.json({ data: updated, message: "Applicant statuses updated successfully" });
  } catch (error) {
    if (error instanceof HttpError) return NextResponse.json(errorBody(error), { status: error.status });
    console.error("job status update failed:", error);
    return NextResponse.json({ message: messages.errors.updateFailed }, { status: 500 });
  }
}
