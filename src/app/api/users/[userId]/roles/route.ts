import type { NextRequest } from "next/server";

import { requirePermission } from "@/server/auth/session";
import { messages } from "@/server/http/messages";
import { errorResponse, ok, readBody, requestMeta } from "@/server/rbac/api-error";
import { rolesService } from "@/server/rbac/roles-service";

/*
 * GET /api/users/[userId]/roles — a user's roles, effective permissions, where
 *     each permission comes from, and which roles the caller may assign them.
 * PUT /api/users/[userId]/roles — replace their roles { roleIds, revision, reason? }.
 *     The Employee role is always kept; the caller can never change their own roles.
 */
type Ctx = { params: Promise<{ userId: string }> };

export async function GET(request: NextRequest, ctx: Ctx) {
  try {
    const { userId } = await ctx.params;
    const session = await requirePermission(request, "AD-USR", "view");
    return ok(await rolesService().getUserRoles(session, userId), "User roles fetched");
  } catch (error) {
    return errorResponse(error, "user roles read", messages.errors.loadFailed);
  }
}

export async function PUT(request: NextRequest, ctx: Ctx) {
  try {
    const { userId } = await ctx.params;
    const session = await requirePermission(request, "AD-USR", "edit");
    const body = await readBody(request);
    const view = await rolesService().setUserRoles(session, requestMeta(request), userId, body);
    return ok(view, "Roles saved");
  } catch (error) {
    return errorResponse(error, "user roles update", messages.errors.userUpdate);
  }
}
