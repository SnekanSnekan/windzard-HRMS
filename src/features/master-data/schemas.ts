import { z } from "zod";
import { legacyNumber } from "@/lib/zod-legacy";

/*
 * Master-data write validation, shared by the API routes (and available to the
 * forms). These screens all have the same shape — a short record with a name —
 * so one schema per resource is enough.
 *
 * Fields the legacy forms leave empty are optional, because the stored data is
 * full of blanks and this must not start rejecting records that already save
 * today (FFR applies to new writes, not to tightening existing ones).
 */

/*
 * `error` covers the value being absent or not a string at all. Without it a
 * body that simply left the id out was answered with Zod's own wording —
 * "Invalid input: expected string, received undefined" — which is the raw
 * shape of the parser leaking to the caller. Every other message this API
 * returns names the problem, and the by-id routes already answer
 * "An id is required" for the same mistake in a path segment
 * (messages.errors.missingId).
 */
export const objectId = z.string({ error: "An id is required" }).regex(/^[0-9a-fA-F]{24}$/, "Invalid id");

/**
 * Mongo stores "" for a cleared reference; treat it as "not set".
 *
 * An ABSENT key must stay absent: findByIdAndUpdate ignores keys that are not
 * there, but would happily write an explicit null. Turning `undefined` into
 * `null` here would silently clear a reference on every partial update.
 */
const refField = z
  .union([objectId, z.literal(""), z.null()])
  .optional()
  .transform((value) => (value === undefined ? undefined : value || null));

/* `error` names the field when the key is missing entirely, instead of Zod's
   "expected string, received undefined". */
/* §7.2: a number on a String path is cast with String(n), as Mongoose did */
const name = (label: string, max = 120) =>
  legacyNumber(z.string({ error: `${label} is required` }).trim().min(1, `${label} is required`).max(max));
const text = (max = 500) => legacyNumber(z.string().trim().max(max).optional());

/*
 * Formats the forms already enforce, now enforced here too (§7: the browser is
 * never the only check). An optional field still accepts "" — that is how the
 * form clears one — but a value that IS given has to be the right shape.
 *
 * These are the same rules as the FFR kinds the inputs use (src/fields/kinds),
 * so a value the form would refuse is refused here and a value it accepts is
 * accepted here. Deliberately NOT applied to the money and date fields: those
 * hold legacy values in shapes the forms still accept unchanged.
 */
const formatted = (max: number, regex: RegExp, message: string) =>
  legacyNumber(
    z
      .string()
      .trim()
      .max(max)
      .refine((value) => value === "" || regex.test(value), message)
      .optional()
  );

export const stateSchema = z.object({ name: name("State name") });

export const citySchema = z.object({ name: name("City name"), state: refField });

export const departmentSchema = z.object({
  name: name("Department name"),
  description: text(),
  /* the form marks Dept Code required and refuses to submit without it */
  deptCode: name("Dept Code", 32),
});

export const designationSchema = z.object({
  name: name("Designation name"),
  slug: z.string().trim().max(120).optional(),
  description: text(),
});

export const experienceSchema = z.object({ name: name("Experience name"), description: text() });

export const statusSchema = z.object({
  name: name("Status name"),
  /*
   * D-17-residual-a: the slug may be left out.
   *
   * The legacy POST derived it from the name itself
   * (`reqBody.slug = reqBody?.name.replace(/\s+/g, "-").trim().toLowerCase()`,
   * old src/app/api/status/route.js:28) and so accepted a body carrying only a
   * name. This schema required it, which made the API demand a value that
   * `statusWrite.create` overwrites a moment later from the same name.
   *
   * Only the "must be present" rule is dropped. A slug that IS sent is still
   * validated exactly as before — `""` and `"   "` are still refused with
   * "Slug is required" — so PUT, which already validates a partial of this
   * schema, is unaffected. The backend stays authoritative on create either way.
   */
  slug: name("Slug").optional(),
  /** stored as the department NAME here, not a reference (legacy shape) */
  department: legacyNumber(z.string().trim().max(120).optional()),
  description: text(),
});

export const saleStatusSchema = z.object({
  name: name("Status name"),
  /* deliberately still required here: /api/sales-tasks/status keeps the slug the
     form sends (its legacy create never generated one), so there is nothing to
     fall back to. Its 400 is unchanged. */
  slug: name("Slug"),
  description: text(),
});

export const clientSchema = z.object({
  clientName: name("Company name"),
  clientIndustry: z.string().trim().max(120).optional(),
  address1: text(250),
  address2: text(250),
  pincode: formatted(16, /^\d{6}$/, "Enter a 6-digit pincode"),
  mobile: formatted(20, /^\d{10}$/, "Enter a 10-digit number"),
  email: formatted(254, /^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Enter a valid email"),
  state: refField,
  city: refField,
});

export const holidaySchema = z.object({
  /** a date string, as the legacy form sends it */
  date: name("Date", 32),
  /*
   * Optional, like the form: only Date is marked required there and the legacy
   * screen saved a holiday without a reason. Requiring it here would reject
   * something the UI offers.
   */
  reason: text(250),
  /* the form marks Created By required */
  user: z.string({ error: "Created By is required" }).regex(/^[0-9a-fA-F]{24}$/, "Created By is required"),
});
