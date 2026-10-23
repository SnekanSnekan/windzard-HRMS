import { z } from "zod";

import { objectId } from "@/features/master-data/schemas";
import { legacyNumber } from "@/lib/zod-legacy";

/*
 * Notice and Event write validation, shared by the API routes.
 *
 * Every optional field stays optional on purpose. An absent key is left
 * untouched by findByIdAndUpdate, so an edit that does not mention `files`
 * keeps the stored attachments instead of clearing them (ledger #34, the
 * "data loss on edit" item).
 */

/** Mongo keeps "" for a cleared reference; drop those rather than failing. */
const refList = z
  .array(z.union([objectId, z.literal("")]))
  .optional()
  .transform((value) => (value ? value.filter(Boolean) : undefined));

/** Uploaded file URLs. */
const fileList = z.array(z.string().trim().max(2048)).optional();

const base = {
  name: z.string({ error: "Name is required" }).trim().min(1, "Name is required").max(200),
  description: z.string().trim().max(1000).optional(),
  reason: z.string().trim().max(5000).optional(),
  departments: refList,
  clients: refList,
  files: fileList,
};

export const noticeSchema = z.object(base);

export const eventSchema = z.object({
  ...base,
  /** a date-time string, as the legacy datetime-local input sends it */
  /* §7.2: a number on a String path is cast with String(n), as Mongoose did */
  eventDate: legacyNumber(z.string().trim().max(64).optional()),
});

export type NoticeInput = z.infer<typeof noticeSchema>;
export type EventInput = z.infer<typeof eventSchema>;
