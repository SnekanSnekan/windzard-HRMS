import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { connectDB } from "@/config/dbConfig";
import Job from "@/models/Job";
import { check, clientIp, fail } from "@/server/http/rate-limit";
import { MAX_UPLOAD_BYTES, MULTIPART_OVERHEAD_BYTES, legacyUploadsAllowed, storageDriver } from "@/server/storage/config";
import { StorageError, uploadObject } from "@/server/storage/service";

/*
 * Anonymous résumé upload for the public apply page.
 *
 * This is the only unauthenticated write to storage in the app, so it is
 * scoped as tightly as the application endpoint it feeds:
 *
 *  - the caller names a job by its shareable `publicId`, never by _id, and
 *    never by a storage path;
 *  - the job must exist, be open, and be inside its deadline — the same three
 *    checks POST /api/job-applications makes;
 *  - the owner id is the job's _id, read from that lookup, so the key is
 *    entirely server-derived and a candidate cannot write under another job's
 *    prefix, let alone another module's;
 *  - type, extension and the 5 MB ceiling are enforced here rather than only
 *    in the browser, which is where they lived until now;
 *  - uploads are rate limited per IP.
 *
 * Upload is upsert:false with a UUID in the key, so nothing can be overwritten.
 */

/** 10 uploads per IP per 15 minutes. */
const UPLOAD_LIMIT = { windowMs: 15 * 60 * 1000, perIp: 10 };

/*
 * DEPRECATED — superseded by the signed-URL flow.
 *
 * Vercel refuses a request body at roughly 4.5MB (FUNCTION_PAYLOAD_TOO_LARGE)
 * before the function is entered, so this proxied route cannot carry a 25MB
 * attachment, a 10MB document, or even the documented 5MB resume. Uploads now
 * go browser -> Supabase via /api/files/application-sign-upload, and no application code
 * calls this any more (only the regression suites, which still assert its
 * guards).
 *
 * Kept deliberately, not deleted: it still works below the platform limit and
 * is a one-line client fallback if the signed flow misbehaves in production.
 * Remove once the signed flow has shipped one clean release.
 */

export async function POST(request: NextRequest) {
  try {
    // while the driver is firebase the candidate's browser uploads the legacy way —
    // but never in production, where a wrong driver is a misconfiguration and
    // the 409 that triggers that fallback must not be sent (fail closed)
    if (storageDriver !== "supabase") {
      if (!legacyUploadsAllowed) {
        return NextResponse.json({ message: "File storage is not configured" }, { status: 503 });
      }
      return NextResponse.json({ message: "Supabase uploads are not active", driver: "firebase" }, { status: 409 });
    }

    /*
     * The shared limiter counts hits recorded with fail(). Here every attempt
     * is a hit, successful or not: unlike login there is no credential to get
     * right, so throttling the whole flow is the point.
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

    // declared size first: too large to buffer would otherwise fail at
    // formData() as a 400 reading "no file was sent" (see the upload route)
    const declared = Number(request.headers.get("content-length") ?? "");
    if (Number.isFinite(declared) && declared > MAX_UPLOAD_BYTES + MULTIPART_OVERHEAD_BYTES) {
      const mb = Math.round((MAX_UPLOAD_BYTES / (1024 * 1024)) * 10) / 10;
      return NextResponse.json({ message: `That file is larger than ${mb} MB` }, { status: 413 });
    }

    const form = await request.formData().catch(() => null);
    if (!form) return NextResponse.json({ message: "Expected a file upload" }, { status: 400 });

    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ message: "No file was supplied" }, { status: 400 });
    }

    const publicId = form.get("publicId");
    if (typeof publicId !== "string" || publicId.length === 0 || publicId.length > 128) {
      return NextResponse.json({ message: "This job is no longer accepting applications" }, { status: 404 });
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
    const { key } = await uploadObject({ module: "job-applications", ownerId: String(job._id), file });
    return NextResponse.json({ key, message: "Resume uploaded successfully" });
  } catch (error) {
    if (error instanceof StorageError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    console.error("application upload failed:", error);
    return NextResponse.json({ message: "That file could not be uploaded" }, { status: 500 });
  }
}
