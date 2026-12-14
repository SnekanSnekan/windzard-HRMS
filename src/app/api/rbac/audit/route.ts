import type { NextRequest } from "next/server";

import { requirePermission } from "@/server/auth/session";
import { messages } from "@/server/http/messages";
import { errorResponse, fromViolation, ok } from "@/server/rbac/api-error";
import { listAudit, parseAuditQuery } from "@/server/rbac/audit";
import { isViolation } from "@/server/rbac/rules";

/*
 * GET /api/rbac/audit — the RBAC audit trail, newest first (rule R15).
 *
 *   ?from&to (ISO dates) &actorId &entityType (role|role_permissions|user_roles)
 *   &roleId &userId &page (1) &limit (25, max 100)
 *
 *   → { data: [...], total, page, limit, message }
 */
export async function GET(request: NextRequest) {
  try {
    await requirePermission(request, "AD-AUD", "view");
    const query = parseAuditQuery(request.nextUrl.searchParams);
    if (isViolation(query)) throw fromViolation(query);
    const { data, total, page, limit } = await listAudit(query);
    return ok(data, "Audit log fetched", { extra: { total, page, limit } });
  } catch (error) {
    return errorResponse(error, "rbac audit", messages.errors.loadFailed);
  }
}
