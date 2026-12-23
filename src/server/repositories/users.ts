import User from "@/models/User";

/*
 * Users still live in MongoDB (plan phase 4 moves them). A Postgres row only
 * carries `user_id`, so this loads the people for a page of rows in ONE query
 * and returns them keyed by id — the same objects Mongoose's
 * `.populate("user", fields)` would have put on each row.
 *
 * A missing user maps to null, as populate does for a dangling ref.
 */
export async function usersById(ids: string[], fields: string): Promise<Map<string, Record<string, unknown>>> {
  const unique = [...new Set(ids.filter(Boolean))];
  if (!unique.length) return new Map();
  const users = await User.find({ _id: { $in: unique } }).select(fields);
  return new Map(users.map((user: any) => [String(user._id), typeof user.toJSON === "function" ? user.toJSON() : user]));
}
