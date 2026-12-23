import { cutoverAt, hybridEnabled } from "@/server/db/cutover";

import { HybridAttendanceRepo } from "./hybrid";
import { mongoAttendanceRepo } from "./mongo";
import { pgAttendanceRepo } from "./pg";
import type { AttendanceRepo } from "./types";

export type * from "./types";

/**
 * The attendance store for this request.
 *
 * Hybrid (Mongo + Postgres) when DATABASE_URL and DB_CUTOVER_AT are both set;
 * otherwise Mongo-only, exactly as before the repository layer existed.
 * Read per call, so flipping the env needs no code change.
 */
export function attendanceRepo(): AttendanceRepo {
  if (!hybridEnabled()) return mongoAttendanceRepo;
  return new HybridAttendanceRepo(pgAttendanceRepo, mongoAttendanceRepo, cutoverAt()!);
}
