import type { NextRequest } from "next/server";

import { ACTIONS, ACTION_LABELS, MODULE_GROUPS, MODULES } from "@/lib/rbac/catalogue";
import { requireAnyPermission } from "@/server/auth/session";
import { messages } from "@/server/http/messages";
import { errorResponse, ok } from "@/server/rbac/api-error";

/*
 * GET /api/rbac/catalogue — the modules and actions the roles editor draws its
 * grid from (src/lib/rbac/catalogue.ts). Code, not data: nothing is read from
 * the database.
 */
export async function GET(request: NextRequest) {
  try {
    await requireAnyPermission(request, ["AD-ROL:view", "AD-USR:view"]);
    return ok(
      {
        actions: ACTIONS.map((key) => ({ key, label: ACTION_LABELS[key] })),
        groups: MODULE_GROUPS,
        modules: MODULES.map((m) => ({
          key: m.key,
          group: m.group,
          name: m.name,
          description: m.description,
          actions: [...m.actions],
          sensitive: m.sensitive,
          selfService: "selfService" in m ? Boolean(m.selfService) : false,
        })),
      },
      "Catalogue fetched"
    );
  } catch (error) {
    return errorResponse(error, "rbac catalogue", messages.errors.loadFailed);
  }
}
