import { connectDB } from "@/config/dbConfig";
import User from "@/models/User";
// registers the schemas `populate` resolves by name (see src/app/api/users/route.ts)
import "@/models/Department";
import "@/models/Designation";
import type { Access } from "@/server/rbac/resolver";

/*
 * The session payload the HRMS mobile app reads (mobile/src/api/types.ts):
 *   { user: { _id, firstName, lastName, email, mobileNumber, userType, employeeId,
 *             department: {_id,name}, designation: {_id,name}, dateOfJoining, photo },
 *     access: { superAdmin, grants } }
 *
 * Only profile fields are sent — no bank, salary or identity numbers; those stay
 * behind their own permission-checked routes.
 */

const PROFILE_FIELDS = "firstName lastName email mobileNumber userType userCode department designation joinedDate photo";

export type MobileProfile = Record<string, unknown>;

export async function mobileProfile(userId: string): Promise<MobileProfile | null> {
  await connectDB();
  const user = await User.findById(userId)
    .select(PROFILE_FIELDS)
    .populate("department", "name")
    .populate("designation", "name")
    .lean<Record<string, unknown>>();
  if (!user) return null;
  const { userCode, joinedDate, _id, ...rest } = user;
  return { ...rest, _id: String(_id), employeeId: userCode ?? undefined, dateOfJoining: joinedDate ?? undefined };
}

export const mobileAccess = (access: Access) => ({ superAdmin: access.superAdmin, grants: access.grants });
