import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { connectDB } from "@/config/dbConfig";
import Job from "@/models/Job";
import JobApplication from "@/models/JobApplication";
import { jobApplicationSchema } from "@/features/jobs/schemas";
import { jobApplicationStatuses } from "@/features/jobs/lib";
import { classifyFileRef } from "@/lib/file-ref";
import { StorageError, verifyStoredObject } from "@/server/storage/service";
import { HttpError, requirePermission } from "@/server/auth/session";
import { errorBody } from "@/server/http/error-body";
import { messages } from "@/server/http/messages";
import { jobApplicationsResource } from "@/server/crud/recruitment";
import { resourceCollectionRoute } from "@/server/crud/resource-route";

/*
 * Candidate applications.
 *
 *  GET  — RC-CAN:view. The shared list handler (search, `?job=`, `?status=`,
 *         sorting, paging), which applies the same rule from the resource's
 *         `rbac`; checked here first as well so the refusal never depends on
 *         the shared handler's order.
 *  POST — public. This is the only write in the app an anonymous caller may
 *         make, so it does its own validating and scoping rather than going
 *         through the generic create.
 */
const base = resourceCollectionRoute(jobApplicationsResource);

export async function GET(request: NextRequest) {
  try {
    await connectDB();
    await requirePermission(request, "RC-CAN", "view");
  } catch (error) {
    if (error instanceof HttpError) {
      return NextResponse.json(errorBody(error, { withData: true }), { status: error.status });
    }
    return NextResponse.json({ data: null, message: messages.errors.loadFailed }, { status: 500 });
  }
  return base.GET(request);
}

/** Mongo's duplicate-key error, however the driver wraps it. */
const isDuplicate = (error: unknown) =>
  typeof error === "object" && error !== null && (error as { code?: number }).code === 11000;

export async function POST(request: NextRequest) {
  try {
    const parsed = jobApplicationSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json({ message: parsed.error.issues[0]?.message ?? "Invalid request" }, { status: 400 });
    }

    await connectDB();

    // the posting must still be open; a closed or unknown job accepts nothing
    const job = await Job.findOne({ _id: parsed.data.job, status: "open" }).select("_id deadline applicationStatuses").lean<{
      _id: unknown;
      deadline?: Date | null;
      applicationStatuses?: string[];
    }>();
    if (!job) {
      return NextResponse.json({ message: "This job is no longer accepting applications" }, { status: 404 });
    }
    if (job.deadline && new Date(job.deadline).getTime() < Date.now()) {
      return NextResponse.json({ message: "The deadline for this job has passed" }, { status: 409 });
    }

    /*
     * Requirement 12: a signed upload token is permission to write, not proof
     * that the bytes arrived — and the size the browser declared when asking
     * for the token was never checked against what it actually sent.
     *
     * So a storage key is only accepted after the object itself is read back
     * from Supabase and re-judged: it must exist, be under the résumé ceiling,
     * carry an allowed content type, and sit under THIS job's prefix. Without
     * the last check a candidate could submit a key belonging to another
     * posting's résumé.
     *
     * Legacy Firebase URLs and demo blob:/data: values are not storage keys and
     * are left exactly as they were — the hybrid read path still handles them.
     */
    if (classifyFileRef(parsed.data.resume) === "supabase") {
      try {
        await verifyStoredObject(parsed.data.resume, {
          expectedModule: "job-applications",
          expectedOwnerId: String(job._id),
        });
      } catch (error) {
        if (error instanceof StorageError) {
          return NextResponse.json({ message: error.message }, { status: error.status });
        }
        throw error;
      }
    }

    /*
     * `status` is deliberately not taken from the body — the schema has no such
     * key, so a candidate cannot post themselves in as Hired. It is the job's
     * first status, which is "Applied" unless the admin changed the list.
     */
    const created = await JobApplication.create({ ...parsed.data, status: jobApplicationStatuses(job)[0] });

    // the candidate is told nothing about the record beyond "it arrived"
    return NextResponse.json({ data: { _id: created._id }, message: "Application submitted successfully" }, { status: 200 });
  } catch (error) {
    // the (job, phone) unique index: the same number already applied to this job
    if (isDuplicate(error)) {
      return NextResponse.json({ message: "You have already applied for this job" }, { status: 409 });
    }
    console.error("job application failed:", error);
    return NextResponse.json({ message: "Could not submit your application" }, { status: 500 });
  }
}
