import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { connectDB } from "@/config/dbConfig";
import JobApplication from "@/models/JobApplication";
import Job from "@/models/Job";
import { applicationStatusSchema } from "@/features/jobs/schemas";
import { jobApplicationStatuses } from "@/features/jobs/lib";
import { HttpError, requirePermission } from "@/server/auth/session";
import { errorBody } from "@/server/http/error-body";
import { isObjectId } from "@/server/http/object-id";
import { messages } from "@/server/http/messages";
import { jobApplicationsResource } from "@/server/crud/recruitment";
import { resourceItemRoute } from "@/server/crud/resource-route";

/*
 * One application in full (the candidate detail panel, RC-CAN:view), and the
 * status change that is the only edit anyone makes to it (RC-CAN:edit).
 * DELETE is the shared handler, gated on RC-CAN:delete by the resource's `rbac`.
 */
export const { DELETE } = resourceItemRoute(jobApplicationsResource);

export async function GET(request: NextRequest, ctx: { params: Promise<{ applicationId: string }> }) {
  try {
    const { applicationId } = await ctx.params;

    await connectDB();
    // applicant data is RC-CAN's to read, so the refusal comes before the id is judged
    await requirePermission(request, "RC-CAN", "view");

    if (!isObjectId(applicationId)) {
      return NextResponse.json({ data: null, message: messages.errors.missingId }, { status: 400 });
    }

    const record = await JobApplication.findById(applicationId).populate("job", "role status publicId");
    if (!record) return NextResponse.json({ data: null, message: messages.errors.notFound }, { status: 404 });

    return NextResponse.json({ data: record, message: "Application fetched successfully" });
  } catch (error) {
    if (error instanceof HttpError) return NextResponse.json(errorBody(error, { withData: true }), { status: error.status });
    console.error("application fetch failed:", error);
    return NextResponse.json({ data: null, message: messages.errors.loadFailed }, { status: 500 });
  }
}

/** Moves the application to another of its job's statuses. Nothing else about an application is editable. */
export async function PUT(request: NextRequest, ctx: { params: Promise<{ applicationId: string }> }) {
  try {
    const { applicationId } = await ctx.params;
    if (!isObjectId(applicationId)) {
      return NextResponse.json({ message: messages.errors.missingId }, { status: 400 });
    }

    await connectDB();
    await requirePermission(request, "RC-CAN", "edit");

    const parsed = applicationStatusSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json({ message: parsed.error.issues[0]?.message ?? "Invalid request" }, { status: 400 });
    }

    const application = await JobApplication.findById(applicationId).select("job").lean<{ job?: unknown }>();
    if (!application) return NextResponse.json({ message: messages.errors.notFound }, { status: 404 });

    // only a status this job offers, so a stale screen cannot set a removed one
    const job = await Job.findById(application.job).select("applicationStatuses").lean<{ applicationStatuses?: string[] }>();
    if (!jobApplicationStatuses(job).includes(parsed.data.status)) {
      return NextResponse.json({ message: `"${parsed.data.status}" is not a status of this job` }, { status: 400 });
    }

    const updated = await JobApplication.findByIdAndUpdate(applicationId, { status: parsed.data.status }, { new: true });
    if (!updated) return NextResponse.json({ message: messages.errors.notFound }, { status: 404 });

    return NextResponse.json({ data: updated, message: "Application updated successfully" });
  } catch (error) {
    if (error instanceof HttpError) return NextResponse.json(errorBody(error), { status: error.status });
    console.error("application update failed:", error);
    return NextResponse.json({ message: messages.errors.updateFailed }, { status: 500 });
  }
}
