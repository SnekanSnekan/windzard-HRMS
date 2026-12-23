import Attendance from "@/models/Attendance";
// Registers the schema `populate("user")` resolves by name (MissingSchemaError on a cold server otherwise).
import "@/models/User";

import { criteriaToMongo, sortToMongo } from "./mongo-filter";
import type { AttendanceCriteria, AttendanceRecord, AttendanceRepo, ListOptions } from "./types";

/*
 * The legacy store. Makes exactly the Mongoose calls the attendance routes made
 * before the repository layer existed, so Mongo-only mode is unchanged —
 * same queries, same documents, same JSON.
 */
export const mongoAttendanceRepo: AttendanceRepo = {
  async list(criteria: AttendanceCriteria, options: ListOptions = {}) {
    let find = Attendance.find(criteriaToMongo(criteria));
    if (options.populateUser) find = find.populate("user", options.populateUser);
    find = find.sort(sortToMongo(options.sort));
    if (options.limit !== undefined) find = find.skip(options.offset ?? 0).limit(options.limit);
    return (await find.exec()) as AttendanceRecord[];
  },

  count(criteria) {
    return Attendance.countDocuments(criteriaToMongo(criteria));
  },

  findById(id) {
    return Attendance.findById(id);
  },

  /*
   * One atomic write: the day opens only if this user has no record in today's
   * window yet, so two quick clicks cannot both insert.
   */
  async openDay(userId, stamp, extra, today) {
    const result = await Attendance.findOneAndUpdate(
      { user: userId, createdAt: { $gte: today.from, $lt: today.to } },
      { $setOnInsert: { ...extra, user: userId, createdAt: new Date(stamp) } },
      { new: true, upsert: true, rawResult: true }
    );
    return { record: result.value ?? result, created: Boolean(result?.lastErrorObject?.upserted) };
  },

  update(id, guard, patch) {
    return Attendance.findOneAndUpdate({ _id: id, ...guard }, patch, { new: true });
  },

  async closeStaleSessions(userId, before, set) {
    const result = await Attendance.updateMany(
      {
        user: userId,
        createdAt: { $lt: before },
        officeIn: { $nin: [null, ""] },
        $or: [{ officeOut: null }, { officeOut: "" }, { officeOut: { $exists: false } }],
      },
      { $set: set }
    );
    return result.modifiedCount ?? 0;
  },

  async delete(id) {
    await Attendance.findByIdAndDelete(id);
  },
};
