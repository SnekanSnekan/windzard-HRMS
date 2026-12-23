import { Types } from "mongoose";

/*
 * Postgres rows are keyed by 24-hex ObjectId strings, not UUIDs (blueprint D5,
 * data-layer H13): session ids, URLs, `isObjectId()` and the UI all assume that
 * shape, and a Mongo `user` ref and a Postgres `user_id` stay the same string,
 * so no id-mapping table is needed when users move over.
 */
export const newId = () => new Types.ObjectId().toHexString();
