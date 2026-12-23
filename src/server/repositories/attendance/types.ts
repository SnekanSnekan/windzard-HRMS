import type { Window } from "@/server/db/cutover";

/*
 * The store-neutral description of "which attendance rows". The service builds
 * one of these from the session and the query string; each repository turns it
 * into its own query (a Mongo filter, a Drizzle WHERE). Nothing here is a Mongo
 * or SQL construct, which is what lets the hybrid repository send one request
 * to two databases.
 */
export type AttendanceCriteria = {
  /** Visibility: one user, or null/undefined for everyone (AT-ATT:view). */
  userId?: string | null;
  /** The email / user-code boxes, resolved to user ids. Intersected with `userId`. */
  userIn?: string[];
  /** Bounds `createdAt` — today / this month / the from–to range. The partition key. */
  created?: Window;
  /** The Month box: bounds the `date` field. */
  date?: Window;
  /** The Status box: case-insensitive "starts with". */
  statusPrefix?: string;
  /** The search box: case-insensitive "contains" on the row's text, or one of these users. */
  search?: { term: string; userIds: string[] };
  /** A filter that is on but cannot match (e.g. a Month box holding garbage). */
  matchNothing?: boolean;
};

/** Columns a list may be ordered by; `createdAt` is the default. */
export type AttendanceSortField =
  | "createdAt"
  | "date"
  | "officeIn"
  | "officeOut"
  | "totalWorkingHours"
  | "ipAddress"
  | "status";

export type AttendanceSort = { field: AttendanceSortField; direction: 1 | -1 };

export type ListOptions = {
  sort?: AttendanceSort | null;
  /** Rows to skip; only with `limit`. */
  offset?: number;
  /** Omitted = the whole list (the dashboard and profile tab still ask for that). */
  limit?: number;
  /** Populate `user` with these fields (Mongoose `.populate("user", fields)`). */
  populateUser?: string;
};

/**
 * A row as the API returns it. Mongo-only mode returns Mongoose documents as
 * before; hybrid mode returns plain objects carrying `source`.
 */
export type AttendanceRecord = {
  _id: unknown;
  user?: any;
  officeIn?: any;
  officeOut?: any;
  lunchIn?: any;
  lunchOut?: any;
  breakIn?: any;
  breakOut?: any;
  breaks?: any;
  status?: any;
  [field: string]: any;
};

export interface AttendanceRepo {
  list(criteria: AttendanceCriteria, options?: ListOptions): Promise<AttendanceRecord[]>;
  count(criteria: AttendanceCriteria): Promise<number>;
  /** Unpopulated: `user` is the owner's id. */
  findById(id: string): Promise<AttendanceRecord | null>;
  /**
   * Office In: opens `userId`'s day unless a row already exists in `today`.
   * `created: false` means it already existed (the route answers 409).
   */
  openDay(
    userId: string,
    stamp: string,
    extra: Record<string, unknown>,
    today: Required<Window>
  ): Promise<{ record: AttendanceRecord; created: boolean }>;
  /**
   * Applies `patch` to the row only while every field in `guard` still holds
   * the given value. Null when no row matched.
   */
  update(id: string, guard: Record<string, unknown>, patch: Record<string, unknown>): Promise<AttendanceRecord | null>;
  /** Marks days opened before `before` and never closed as auto-closed. Returns how many. */
  closeStaleSessions(userId: string, before: Date, set: Record<string, unknown>): Promise<number>;
  delete(id: string): Promise<void>;
}
