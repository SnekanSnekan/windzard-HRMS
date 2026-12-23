import { TZDate } from "@date-fns/tz";
import { format } from "date-fns";
import { and, eq, gte, inArray, isNull, lt, or, sql, type SQL } from "drizzle-orm";

import { newId } from "@/server/db/ids";
import { pg } from "@/server/db/postgres";
import { attendance, type AttendanceRow } from "@/server/db/schema";
import { usersById } from "@/server/repositories/users";

import type { AttendanceCriteria, AttendanceRecord, AttendanceRepo, AttendanceSortField, ListOptions } from "./types";

/*
 * The current store: attendance rows created on/after DB_CUTOVER_AT.
 *
 * Every read returns the SAME JSON shape the Mongo documents serialise to
 * (`_id`, camelCase fields, `user` populated or an id), plus
 * `source: "current"`, so the client cannot tell the stores apart.
 */

const TIME_ZONE = process.env.APP_TIME_ZONE || "Asia/Kolkata";

/** The IST calendar day of an instant: the value of `work_day`. */
export const workDayOf = (instant: string | Date) => format(TZDate.tz(TIME_ZONE, new Date(instant)), "yyyy-MM-dd");

/* ---------- criteria → WHERE ---------- */

/** Escapes LIKE's own wildcards, so user input is matched literally (ledger #16). */
const likeLiteral = (value: string) => value.replace(/[\\%_]/g, "\\$&");

const SEARCH_COLUMNS = [
  attendance.officeIn,
  attendance.officeOut,
  attendance.lunchIn,
  attendance.lunchOut,
  attendance.breakIn,
  attendance.breakOut,
  attendance.totalWorkingHours,
  attendance.ipAddress,
  attendance.status,
];

export function criteriaToSql(criteria: AttendanceCriteria): SQL | undefined {
  const conditions: (SQL | undefined)[] = [];

  if (criteria.matchNothing) conditions.push(sql`false`);
  if (criteria.userId) conditions.push(eq(attendance.userId, criteria.userId));
  if (criteria.userIn) {
    conditions.push(criteria.userIn.length ? inArray(attendance.userId, criteria.userIn) : sql`false`);
  }
  if (criteria.created?.from) conditions.push(gte(attendance.createdAt, criteria.created.from));
  if (criteria.created?.to) conditions.push(lt(attendance.createdAt, criteria.created.to));
  if (criteria.date?.from) conditions.push(gte(attendance.date, criteria.date.from));
  if (criteria.date?.to) conditions.push(lt(attendance.date, criteria.date.to));
  if (criteria.statusPrefix) {
    conditions.push(sql`${attendance.status} ilike ${likeLiteral(criteria.statusPrefix) + "%"}`);
  }
  if (criteria.search) {
    const pattern = `%${likeLiteral(criteria.search.term)}%`;
    conditions.push(
      or(
        ...SEARCH_COLUMNS.map((column) => sql`${column} ilike ${pattern}`),
        // the archived breaks (Mongo: "breaks.breakIn" / "breaks.breakOut")
        sql`exists (select 1 from jsonb_array_elements(${attendance.breaks}) as b
                    where b->>'breakIn' ilike ${pattern} or b->>'breakOut' ilike ${pattern})`,
        ...(criteria.search.userIds.length ? [inArray(attendance.userId, criteria.search.userIds)] : [])
      )
    );
  }
  return and(...conditions);
}

/* ---------- sort ---------- */

const SORT_COLUMNS = {
  createdAt: attendance.createdAt,
  date: attendance.date,
  officeIn: attendance.officeIn,
  officeOut: attendance.officeOut,
  totalWorkingHours: attendance.totalWorkingHours,
  ipAddress: attendance.ipAddress,
  status: attendance.status,
} satisfies Record<AttendanceSortField, unknown>;

const TIME_COLUMNS = new Set<AttendanceSortField>(["createdAt", "date"]);

/**
 * Ordered the way MongoDB orders, so rows from both stores can be merged:
 * strings byte-wise (`COLLATE "C"`), nulls smallest (first ascending, last
 * descending), and `id` as the tie-breaker so pages are stable.
 */
function orderBy(sort: ListOptions["sort"]): SQL[] {
  const field = sort?.field ?? "createdAt";
  const direction = sort?.direction ?? -1;
  const column = SORT_COLUMNS[field];
  const value = TIME_COLUMNS.has(field) ? sql`${column}` : sql`${column} collate "C"`;
  return direction === 1
    ? [sql`${value} asc nulls first`, sql`${attendance.id} asc`]
    : [sql`${value} desc nulls last`, sql`${attendance.id} desc`];
}

/* ---------- row ↔ API ---------- */

/** A Postgres row as the API returns it. `user` is an id unless `users` holds it. */
export function toRecord(row: AttendanceRow, users?: Map<string, unknown>): AttendanceRecord {
  return {
    _id: row.id,
    user: users ? (users.get(row.userId) ?? null) : row.userId,
    date: row.date,
    officeIn: row.officeIn,
    officeOut: row.officeOut,
    lunchIn: row.lunchIn,
    lunchOut: row.lunchOut,
    breakIn: row.breakIn,
    breakOut: row.breakOut,
    breaks: row.breaks ?? [],
    buttonDisabledOfficeIn: row.buttonDisabledOfficeIn,
    buttonDisabledLunchIn: row.buttonDisabledLunchIn,
    buttonDisabledLunchOut: row.buttonDisabledLunchOut,
    buttonDisabledBreakIn: row.buttonDisabledBreakIn,
    buttonDisabledBreakOut: row.buttonDisabledBreakOut,
    buttonDisabledOfficeOut: row.buttonDisabledOfficeOut,
    totalWorkingHours: row.totalWorkingHours,
    ipAddress: row.ipAddress,
    status: row.status,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    source: "current",
  };
}

/** Fields a write may set: the schema's, like Mongoose's strict mode. Unknown keys are dropped. */
const WRITABLE = [
  "date",
  "officeIn",
  "officeOut",
  "lunchIn",
  "lunchOut",
  "breakIn",
  "breakOut",
  "breaks",
  "buttonDisabledOfficeIn",
  "buttonDisabledLunchIn",
  "buttonDisabledLunchOut",
  "buttonDisabledBreakIn",
  "buttonDisabledBreakOut",
  "buttonDisabledOfficeOut",
  "totalWorkingHours",
  "ipAddress",
  "status",
] as const;

function writable(values: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const key of WRITABLE) {
    if (!(key in values)) continue;
    const value = values[key];
    out[key] = key === "date" && typeof value === "string" ? new Date(value) : value;
  }
  return out as Partial<typeof attendance.$inferInsert>;
}

/* ---------- the repository ---------- */

export const pgAttendanceRepo: AttendanceRepo = {
  async list(criteria, options = {}) {
    let query = pg()
      .select()
      .from(attendance)
      .where(criteriaToSql(criteria))
      .orderBy(...orderBy(options.sort))
      .$dynamic();
    if (options.limit !== undefined) query = query.limit(options.limit).offset(options.offset ?? 0);
    const rows = await query;

    if (!options.populateUser) return rows.map((row) => toRecord(row));
    const users = await usersById(rows.map((row) => row.userId), options.populateUser);
    return rows.map((row) => toRecord(row, users));
  },

  async count(criteria) {
    const [row] = await pg()
      .select({ count: sql<number>`count(*)::int` })
      .from(attendance)
      .where(criteriaToSql(criteria));
    return row?.count ?? 0;
  },

  async findById(id) {
    const [row] = await pg().select().from(attendance).where(eq(attendance.id, id)).limit(1);
    return row ? toRecord(row) : null;
  },

  /*
   * The unique (user_id, work_day) index makes this race-free: of two
   * simultaneous Office Ins exactly one inserts, the other gets no row back
   * and reads the winner's.
   */
  async openDay(userId, stamp, extra) {
    const workDay = workDayOf(stamp);
    const [inserted] = await pg()
      .insert(attendance)
      .values({ ...writable(extra), id: newId(), userId, workDay, createdAt: new Date(stamp) })
      .onConflictDoNothing({ target: [attendance.userId, attendance.workDay] })
      .returning();
    if (inserted) return { record: toRecord(inserted), created: true };

    const [existing] = await pg()
      .select()
      .from(attendance)
      .where(and(eq(attendance.userId, userId), eq(attendance.workDay, workDay)))
      .limit(1);
    return { record: toRecord(existing), created: false };
  },

  async update(id, guard, patch) {
    const conditions: SQL[] = [eq(attendance.id, id)];
    for (const [key, value] of Object.entries(guard)) {
      const column = (attendance as any)[key];
      if (!column) continue;
      conditions.push(value === null || value === undefined ? isNull(column) : eq(column, value));
    }
    const values = writable(patch);
    if (!Object.keys(values).length) return pgAttendanceRepo.findById(id);

    const [row] = await pg()
      .update(attendance)
      .set(values)
      .where(and(...conditions))
      .returning();
    return row ? toRecord(row) : null;
  },

  async closeStaleSessions(userId, before, set) {
    const rows = await pg()
      .update(attendance)
      .set(writable(set))
      .where(
        and(
          eq(attendance.userId, userId),
          lt(attendance.createdAt, before),
          sql`coalesce(${attendance.officeIn}, '') <> ''`,
          sql`coalesce(${attendance.officeOut}, '') = ''`
        )
      )
      .returning({ id: attendance.id });
    return rows.length;
  },

  async delete(id) {
    await pg().delete(attendance).where(eq(attendance.id, id));
  },
};
