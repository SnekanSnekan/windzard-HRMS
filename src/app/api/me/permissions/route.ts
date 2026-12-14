import { NextResponse, type NextRequest } from "next/server";

import { HttpError, requireUser } from "@/server/auth/session";
import { rolesAt } from "@/server/rbac/resolver";
import { messages } from "@/server/http/messages";

/*
 * GET /api/me/permissions (RBAC blueprint §10, §12).
 *
 * What the browser uses for navigation, route and button gating:
 *   { data: { version, superAdmin, grants: { "LV-REQ": ["view", …] }, roles: [{ _id, key, name }] } }
 *
 * The browser refetches it whenever a response's X-Permissions-Version header
 * is newer than `version`. The server never trusts this copy: every API route
 * re-checks with requirePermission().
 */
export async function GET(request: NextRequest) {
  try {
    const session = await requireUser(request);
    const { version, superAdmin, grants, roleIds } = session.access;
    const roles = await rolesAt(version);
    return NextResponse.json(
      {
        data: {
          version,
          superAdmin,
          grants,
          roles: roleIds.map((id) => {
            const role = roles.byId.get(id);
            return { _id: id, key: role?.key ?? (id.startsWith("system:") ? id.slice(7) : null), name: role?.name ?? id };
          }),
        },
        message: "Permissions fetched",
      },
      { headers: { "X-Permissions-Version": String(version), "Cache-Control": "no-store" } }
    );
  } catch (error) {
    if (error instanceof HttpError) return NextResponse.json({ message: error.message }, { status: error.status });
    console.error("me/permissions failed:", error);
    return NextResponse.json({ message: messages.errors.loadFailed }, { status: 500 });
  }
}
