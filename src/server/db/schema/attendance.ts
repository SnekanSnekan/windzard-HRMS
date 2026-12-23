import { sql } from "drizzle-orm";
import { boolean, char, date, index, jsonb, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

/*
 * Attendance rows created on/after DB_CUTOVER_AT. Mirrors src/models/Attendance.ts.
 *
 * Shape rules from the data-layer blueprint:
 *  - ids are char(24) ObjectId hex, app-generated (src/server/db/ids.ts);
 *  - `user_id` has NO foreign key yet: users still live in MongoDB, and legacy
 *    data holds dangling refs (H8). Add it when users move (plan phase 4);
 *  - punch times and status stay TEXT, no enums (H5: mixed formats and case);
 *  - timestamps are timestamptz(3), the precision of a BSON Date.
 */
const ts = (name: string) => timestamp(name, { withTimezone: true, precision: 3 });

export const attendance = pgTable(
  "attendance",
  {
    id: char("id", { length: 24 }).primaryKey(),
    userId: char("user_id", { length: 24 }).notNull(),
    /** Calendar day of the Office In in APP_TIME_ZONE; backs the one-row-per-day rule. */
    workDay: date("work_day", { mode: "string" }).notNull(),
    date: ts("date"),
    officeIn: text("office_in"),
    officeOut: text("office_out"),
    lunchIn: text("lunch_in"),
    lunchOut: text("lunch_out"),
    breakIn: text("break_in"),
    breakOut: text("break_out"),
    /** Earlier finished breaks; breakIn/breakOut hold the latest one. */
    breaks: jsonb("breaks")
      .$type<{ breakIn: string; breakOut: string }[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
    buttonDisabledOfficeIn: boolean("button_disabled_office_in").notNull().default(true),
    buttonDisabledLunchIn: boolean("button_disabled_lunch_in").notNull().default(false),
    buttonDisabledLunchOut: boolean("button_disabled_lunch_out").notNull().default(false),
    buttonDisabledBreakIn: boolean("button_disabled_break_in").notNull().default(false),
    buttonDisabledBreakOut: boolean("button_disabled_break_out").notNull().default(false),
    buttonDisabledOfficeOut: boolean("button_disabled_office_out").notNull().default(false),
    totalWorkingHours: text("total_working_hours"),
    ipAddress: text("ip_address"),
    status: text("status").default("Absent"),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at")
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    // one user within a date window, newest first (attendanceFilter / the register)
    index("attendance_user_created_idx").on(t.userId, t.createdAt.desc()),
    // the All Attendance list across everyone
    index("attendance_created_idx").on(t.createdAt.desc()),
    // two quick Office In clicks cannot both insert — the race the Mongo route can only narrow
    uniqueIndex("attendance_user_day_uq").on(t.userId, t.workDay),
  ]
)
  /*
   * Row Level Security ON with no policies: on Supabase every `public` table is
   * also served by the Data API to anyone holding the public anon key. This
   * shuts that door. The app connects as the table owner, which RLS does not
   * restrict, so the app itself is unaffected.
   */
  .enableRLS();

export type AttendanceRow = typeof attendance.$inferSelect;
export type AttendanceInsert = typeof attendance.$inferInsert;
