/*
 * Rule R5: at least one ACTIVE user always holds a super-admin role.
 *
 * Shared by every path that can take super admin away from someone:
 *  - PUT /api/users/[userId]/roles (removing the Admin role),
 *  - PUT /api/users/register (deactivating a user),
 *  - DELETE /api/users/[userId].
 *
 * A user with no role assignment yet counts by legacy userType, exactly as the
 * resolver treats them (src/server/rbac/resolver.ts rolesForUser).
 */
import { HttpError } from "@/server/auth/session";

async function models() {
  const [{ connectDB }, { default: Role }, { default: User }] = await Promise.all([
    import("@/config/dbConfig"),
    import("@/models/Role"),
    import("@/models/User"),
  ]);
  await connectDB();
  return { Role, User };
}

/** Mongo filter: active users holding a super-admin role (or, unassigned, a legacy employer). */
async function activeSuperAdminFilter() {
  const { Role } = await models();
  const superRoleIds = (await Role.find({ superAdmin: true, isDeleted: { $ne: true } }).select("_id").lean()).map(
    (r: { _id: unknown }) => r._id
  );
  return {
    isActive: { $ne: false },
    activeStatus: { $ne: "inactive" },
    $or: [
      { roleIds: { $in: superRoleIds } },
      { $and: [{ $or: [{ roleIds: { $exists: false } }, { roleIds: { $size: 0 } }] }, { userType: "employer" }] },
    ],
  };
}

/** How many active super admins there are, optionally not counting one user. */
export async function countActiveSuperAdmins(excludeUserId?: string): Promise<number> {
  const { User } = await models();
  const filter: Record<string, unknown> = await activeSuperAdminFilter();
  if (excludeUserId) filter._id = { $ne: excludeUserId };
  return User.countDocuments(filter);
}

/** Is this user currently an active super admin? */
export async function isActiveSuperAdmin(userId: string): Promise<boolean> {
  const { User } = await models();
  return (await User.countDocuments({ ...(await activeSuperAdminFilter()), _id: userId })) > 0;
}

/**
 * Throws 422 LAST_SUPER_ADMIN when `userId` is an active super admin and is the
 * only one. Call it BEFORE a change that would deactivate, delete or demote them.
 * `stillSuperAfter` lets a role change that keeps super admin pass.
 */
export async function assertKeepsASuperAdmin(userId: string, stillSuperAfter = false) {
  if (stillSuperAfter) return;
  if (!(await isActiveSuperAdmin(userId))) return;
  if ((await countActiveSuperAdmins(userId)) > 0) return;
  throw new HttpError(
    "At least one active user must keep the Admin role. Give it to someone else first.",
    422,
    "LAST_SUPER_ADMIN"
  );
}
