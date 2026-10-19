import { z } from "zod";

import { listQuerySchema, parseSort } from "@/features/resources/list-query";

/*
 * Users list contract, shared by the page's nuqs URL state and
 * GET /api/users/allusers. It is the shared list query plus the two filters
 * only this screen has.
 */

/** Table column id → the document field it sorts on. Anything else is ignored. */
export const USER_SORT_FIELDS = {
  userCode: "userCode",
  user: "firstName",
  mobileNumber: "mobileNumber",
  email: "email",
  department: "department",
  userType: "userType",
  joinedDate: "joinedDate",
  activeStatus: "activeStatus",
} as const;

/** Fields the search box looks in. */
export const USER_SEARCH_FIELDS = ["userCode", "firstName", "lastName", "email", "mobileNumber"] as const;

export const USER_STATUSES = ["active", "inactive"] as const;

export const userListQuerySchema = listQuerySchema.extend({
  /** department _id */
  dept: z.string().trim().max(64).catch("").default(""),
  status: z.union([z.enum(USER_STATUSES), z.literal("")]).catch("").default(""),
});

export type UserListQuery = z.infer<typeof userListQuerySchema>;

export const parseUserSort = (sort: string) => parseSort(sort, USER_SORT_FIELDS);
