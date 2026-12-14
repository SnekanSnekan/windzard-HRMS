import type { NextRequest } from "next/server";

import { requirePermission } from "@/server/auth/session";
import { messages } from "@/server/http/messages";
import { errorResponse, ok, readBody, requestMeta } from "@/server/rbac/api-error";
import { rolesService } from "@/server/rbac/roles-service";

/*
 * PUT /api/roles/[roleId]/permissions — replace a custom role's matrix.
 *   { revision, grants: { module: actions[] }, reason? }
 */
type Ctx = { params: Promise<{ roleId: string }> };

export async function PUT(request: NextRequest, ctx: Ctx) {
  try {
    const { roleId } = await ctx.params;
    const session = await requirePermission(request, "AD-ROL", "edit");
    const body = await readBody(request);
    const role = await rolesService().replacePermissions(session, requestMeta(request), roleId, body);
    return ok(role, "Permissions saved");
  } catch (error) {
    return errorResponse(error, "role permissions", messages.errors.updateFailed);
  }
}
