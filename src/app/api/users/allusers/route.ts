import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { connectDB } from "@/config/dbConfig";
import User from "@/models/User";
// Registers the schemas `populate` resolves by name. Imported for the side
// effect only: TypeScript drops an import whose binding is never read, which
// left Mongoose throwing MissingSchemaError on a cold server.
import "@/models/Department";
import "@/models/Designation";
import "@/models/City";
import "@/models/State";
import { HttpError, requireAnyPermission } from "@/server/auth/session";
import { errorBody } from "@/server/http/error-body";
import { messages } from "@/server/http/messages";
import { projection } from "@/server/crud/resource-route";
import {
  parseUserListQuery,
  userListFilter,
  userFieldProjection,
  userListSelect,
  userListSkip,
  userListSort,
} from "@/server/services/users";

const POPULATE = [
  ["department", "name"],
  ["designation", "name"],
  ["workLocation", "name"],
  ["signedBy", "firstName lastName email"],
];

/**
 * Every user, with search / department / status filters, sorting and paging
 * done in MongoDB.
 *
 * Paging is opt-in: without `page` or `limit` the whole list comes back, which
 * is what the ten user pickers around the app rely on. With either parameter
 * the envelope also carries `total`, `page` and `limit`.
 */
export async function GET(request: NextRequest) {
  try {
    await connectDB();
    // the directory (HR-DIR) or the full records (HR-EMP); fields follow userListSelect
    const session = await requireAnyPermission(request, ["HR-DIR:view", "HR-EMP:view"]);

    const { query, paged } = parseUserListQuery(request.nextUrl.searchParams);
    const filter = userListFilter(query);

    // `?fields=` keeps an option picker from downloading every column, narrowed
    // to what this session is allowed to read
    const fields = userFieldProjection(projection(request.nextUrl.searchParams.get("fields")), session);
    let find = User.find(filter).select(fields ?? userListSelect(session)).sort(userListSort(query));
    if (!fields) for (const [path, fieldList] of POPULATE) find = find.populate(path, fieldList);
    if (paged) find = find.skip(userListSkip(query)).limit(query.limit);

    // the count is the filtered total, so the pager knows how many pages there are
    const [allUsers, total] = await Promise.all([
      find.exec(),
      paged ? User.countDocuments(filter) : null,
    ]);

    return NextResponse.json(
      {
        data: allUsers,
        message: messages.users.listOk,
        ...(paged ? { total, page: query.page, limit: query.limit } : {}),
      },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof HttpError) return NextResponse.json(errorBody(error, { withData: true }), { status: error.status });
    console.error("users list failed:", error);
    return NextResponse.json({ data: null, message: messages.errors.userList }, { status: 500 });
  }
}
