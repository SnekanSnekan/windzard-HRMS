import type { NextRequest } from "next/server";

import { requireAnyPermission, requirePermission } from "@/server/auth/session";
import { messages } from "@/server/http/messages";
import { errorResponse, ok, readBody, requestMeta } from "@/server/rbac/api-error";
import { rolesService } from "@/server/rbac/roles-service";

/*
 * GET    /api/roles/[roleId] — one role.
 * PATCH  /api/roles/[roleId] — rename / describe a custom role { name?, description?, revision }.
 * DELETE /api/roles/[roleId] — soft-delete a custom role nobody holds { revision }.
 */
type Ctx = { params: Promise<{ roleId: string }> };

export async function GET(request: NextRequest, ctx: Ctx) {
  try {
    const { roleId } = await ctx.params;
    await requireAnyPermission(request, ["AD-ROL:view", "AD-USR:view"]);
    return ok(await rolesService().getRole(roleId), "Role fetched");
  } catch (error) {
    return errorResponse(error, "role read", messages.errors.loadFailed);
  }
}

export async function PATCH(request: NextRequest, ctx: Ctx) {
  try {
    const { roleId } = await ctx.params;
    const session = await requirePermission(request, "AD-ROL", "edit");
    const body = await readBody(request);
    const role = await rolesService().updateRole(session, requestMeta(request), roleId, body);
    return ok(role, "Role updated");
  } catch (error) {
    return errorResponse(error, "role update", messages.errors.updateFailed);
  }
}

export async function DELETE(request: NextRequest, ctx: Ctx) {
  try {
    const { roleId } = await ctx.params;
    const session = await requirePermission(request, "AD-ROL", "delete");
    const body = await readBody(request);
    const result = await rolesService().deleteRole(session, requestMeta(request), roleId, body);
    return ok(result, "Role deleted");
  } catch (error) {
    return errorResponse(error, "role delete", messages.errors.deleteFailed);
  }
}
