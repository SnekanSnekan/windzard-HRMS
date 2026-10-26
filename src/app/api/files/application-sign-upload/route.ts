import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { connectDB } from "@/config/dbConfig";
import Job from "@/models/Job";
import { check, clientIp, fail } from "@/server/http/rate-limit";
import { legacyUploadsAllowed, storageDriver } from "@/server/storage/config";
import { StorageError, signUploadTarget } from "@/server/storage/service";

/*
 * The anonymous candidate's résumé upload — signed-URL version.
 *
 * This is the only unauthenticated write to storage in the app, so it is scoped
 * exactly as the proxied route it replaces, and for the same reasons:
 *
 *  - the caller names a job by its shareable `publicId`, never by _id and never
 *    by a storage path;
 *  - the job must exist, be open, and be inside its deadline — the same three
 *    checks POST /api/job-applications makes;
 *  - the owner id is the job's _id, read from that lookup, so the key is
 *    entirely server-derived: a candidate cannot write under another job's
 *    prefix, let alone another module's;
 *  - type and the 5MB résumé ceiling are enforced here, from the declared
 *    metadata (signUploadTarget → validateUpload);
 *  - requests are rate limited per IP, every attempt counting.
 *
 * The bytes then go browser → Supabase, which is the whole point: Vercel
 * refuses a body at roughly 4.5MB before the function runs, so a 5MB résumé
 * could not be delivered through a Function at all.
 *
 * The token is single-use and scoped to one key. Nothing about it lets a
 * candidate read, list, or overwrite anything — and because a token is not
 * proof of a completed upload, POST /api/job-applications re-verifies the
 * object (size, type, module, owning job) before storing the reference.
 */

/** 10 signing requests per IP per 15 minutes — the proxied route's policy. */
const UPLOAD_LIMIT = { windowMs: 15 * 60 * 1000, perIp: 10 };

export async function POST(request: NextRequest) {
  try {
    if (storageDriver !== "supabase") {
      if (!legacyUploadsAllowed) {
        return NextResponse.json({ message: "File storage is not configured" }, { status: 503 });
      }
      return NextResponse.json({ message: "Supabase uploads are not active", driver: "firebase" }, { status: 409 });
    }

    /*
     * Every attempt is a hit, successful or not: unlike login there is no
     * credential to get right, so throttling the whole flow is the point.
     * Counted BEFORE the database is touched, so a flood cannot be turned into
     * job lookups.
     */
    const ipKey = `upload:ip:${clientIp(request)}`;
    const blocked = await check(ipKey, UPLOAD_LIMIT.perIp);
    if (!blocked.allowed) {
      return NextResponse.json(
        { message: "Too many uploads from this address. Please try again later." },
        { status: 429, headers: { "Retry-After": String(blocked.retryAfter) } }
      );
    }
    await fail(ipKey, UPLOAD_LIMIT.windowMs);

    const body = await request.json().catch(() => null);
    if (!body) return NextResponse.json({ message: "Expected an upload request" }, { status: 400 });

    const { publicId, filename, contentType, size } = body as Record<string, unknown>;

    if (typeof publicId !== "string" || publicId.length === 0 || publicId.length > 128) {
      return NextResponse.json({ message: "This job is no longer accepting applications" }, { status: 404 });
    }
    if (typeof filename !== "string" || filename.length === 0 || filename.length > 255) {
      return NextResponse.json({ message: "No file was supplied" }, { status: 400 });
    }
    if (typeof size !== "number" || !Number.isFinite(size)) {
      return NextResponse.json({ message: "That file is empty" }, { status: 400 });
    }

    await connectDB();

    const job = await Job.findOne({ publicId, status: "open" }).select("_id deadline").lean<{
      _id: unknown;
      deadline?: Date | null;
    }>();
    if (!job) {
      return NextResponse.json({ message: "This job is no longer accepting applications" }, { status: 404 });
    }
    if (job.deadline && new Date(job.deadline).getTime() < Date.now()) {
      return NextResponse.json({ message: "The deadline for this job has passed" }, { status: 409 });
    }

    // owner id comes from the lookup above, never from the request
    const target = await signUploadTarget({
      module: "job-applications",
      ownerId: String(job._id),
      filename,
      contentType: typeof contentType === "string" ? contentType : "",
      size,
    });

    return NextResponse.json({ key: target.key, signedUrl: target.signedUrl, message: "Upload ready" });
  } catch (error) {
    if (error instanceof StorageError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    console.error("application sign upload failed:", error);
    return NextResponse.json({ message: "That upload could not be started" }, { status: 500 });
  }
}
