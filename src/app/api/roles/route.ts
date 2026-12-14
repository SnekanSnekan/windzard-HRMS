import type { NextRequest } from "next/server";

import { requireAnyPermission, requirePermission } from "@/server/auth/session";
import { messages } from "@/server/http/messages";
import { errorResponse, ok, readBody, requestMeta } from "@/server/rbac/api-error";
import { rolesService } from "@/server/rbac/roles-service";

/*
 * GET  /api/roles — every live role, system roles first, then by name.
 * POST /api/roles — create a custom role, optionally copying another's grants.
 * Rules: src/server/rbac/rules.ts; writes: src/server/rbac/roles-service.ts.
 */
export async function GET(request: NextRequest) {
  try {
    await requireAnyPermission(request, ["AD-ROL:view", "AD-USR:view"]);
    return ok(await rolesService().listRoles(), "Roles fetched");
  } catch (error) {
    return errorResponse(error, "roles list", messages.errors.loadFailed);
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requirePermission(request, "AD-ROL", "create");
    const body = await readBody(request);
    const role = await rolesService().createRole(session, requestMeta(request), body);
    return ok(role, "Role created", { status: 201 });
  } catch (error) {
    return errorResponse(error, "role create", messages.errors.createFailed);
  }
}
