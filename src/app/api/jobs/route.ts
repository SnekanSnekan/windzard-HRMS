import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { Types } from "mongoose";

import JobApplication from "@/models/JobApplication";
import { jobsResource } from "@/server/crud/recruitment";
import { HttpError, requirePermission } from "@/server/auth/session";
import { errorBody } from "@/server/http/error-body";
import { resourceCollectionRoute } from "@/server/crud/resource-route";

/*
 * The job list (RC-JOB:view), plus create and update (RC-JOB:create / edit,
 * enforced by the shared handlers from the resource's `rbac`).
 *
 * POST and PUT are the shared CRUD handlers unchanged. GET wraps the shared
 * one rather than reimplementing it — search, sorting, paging and the auth
 * guard all stay in one place — and adds `applicationCount` to each row from a
 * single grouped count. Because the count rides along with the list, the admin
 * table refreshes it with the same query invalidation as everything else, so
 * it is right again the moment an application lands.
 */
const base = resourceCollectionRoute(jobsResource);

export const { POST, PUT } = base;

type JobRow = { _id: unknown; [key: string]: unknown };

export async function GET(request: NextRequest) {
  try {
    await requirePermission(request, "RC-JOB", "view");
  } catch (error) {
    if (error instanceof HttpError) return NextResponse.json(errorBody(error, { withData: true }), { status: error.status });
    throw error;
  }
  const response = await base.GET(request);
  if (response.status !== 200) return response;

  const body = (await response.json()) as { data?: JobRow[] };
  const rows = Array.isArray(body.data) ? body.data : [];
  if (rows.length === 0) return NextResponse.json(body);

  const ids = rows.map((row) => new Types.ObjectId(String(row._id)));
  const grouped = (await JobApplication.aggregate([
    { $match: { job: { $in: ids } } },
    { $group: { _id: "$job", count: { $sum: 1 } } },
  ])) as Array<{ _id: unknown; count: number }>;

  const counts = new Map(grouped.map((entry) => [String(entry._id), entry.count]));

  return NextResponse.json({
    ...body,
    data: rows.map((row) => ({ ...row, applicationCount: counts.get(String(row._id)) ?? 0 })),
  });
}
