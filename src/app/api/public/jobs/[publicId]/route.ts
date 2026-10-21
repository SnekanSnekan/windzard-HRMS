import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { connectDB } from "@/config/dbConfig";
import Job from "@/models/Job";
import "@/models/Department";

/*
 * The one route a candidate can reach without logging in: the posting behind
 * /apply/<publicId>.
 *
 * Three things keep it narrow. It is looked up by the random `publicId`, never
 * by _id, so it cannot be used to probe ids used elsewhere. It answers only
 * for an open job — a closed one is 404, exactly as an unknown token is, so
 * the response does not reveal that the job ever existed. And it selects the
 * posting fields explicitly, so nothing internal can leak by being added to
 * the model later.
 */
const PUBLIC_FIELDS = "role description requirements experience location employmentType deadline status publicId createdAt";

export async function GET(_request: NextRequest, ctx: { params: Promise<{ publicId: string }> }) {
  try {
    const { publicId } = await ctx.params;
    if (!publicId || !/^[A-Za-z0-9_-]{8,64}$/.test(publicId)) {
      return NextResponse.json({ data: null, message: "This job posting is no longer available" }, { status: 404 });
    }

    await connectDB();

    const job = await Job.findOne({ publicId, status: "open" }).select(PUBLIC_FIELDS).populate("department", "name").lean();

    if (!job) {
      return NextResponse.json({ data: null, message: "This job posting is no longer available" }, { status: 404 });
    }

    return NextResponse.json({ data: job, message: "Job fetched successfully" });
  } catch (error) {
    console.error("public job fetch failed:", error);
    return NextResponse.json({ data: null, message: "Could not load this job posting" }, { status: 500 });
  }
}
