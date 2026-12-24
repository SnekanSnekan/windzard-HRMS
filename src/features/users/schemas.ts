import { z } from "zod";

import { arrayKinds, fieldSchema, kinds, type FieldKind } from "@/fields/kinds";
import { passwordSchema } from "@/features/auth/schemas";
import { listQuerySchema, parseSort } from "@/features/resources/list-query";
import { allFields } from "./fields";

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

/* an empty string passes too: "not set" */
const OBJECT_ID = /^(|[a-f0-9]{24})$/i;
const DAY = /^(|\d{4}-\d{2}-\d{2})$/;

export const userListQuerySchema = listQuerySchema.extend({
  /** department _id */
  dept: z.string().trim().max(64).catch("").default(""),
  status: z.union([z.enum(USER_STATUSES), z.literal("")]).catch("").default(""),
  /* the Users page's Filters drawer; a malformed value is ignored, not an error */
  /** designation, work location and role _ids */
  designation: z.string().trim().regex(OBJECT_ID).catch("").default(""),
  location: z.string().trim().regex(OBJECT_ID).catch("").default(""),
  role: z.string().trim().regex(OBJECT_ID).catch("").default(""),
  /** the stored choice values of the user form's selects */
  jobType: z.string().trim().max(64).catch("").default(""),
  shift: z.string().trim().max(64).catch("").default(""),
  workingFor: z.string().trim().max(64).catch("").default(""),
  /** Joined Date between these days (yyyy-MM-dd, both inclusive) */
  joinedFrom: z.string().trim().regex(DAY).catch("").default(""),
  joinedTo: z.string().trim().regex(DAY).catch("").default(""),
});

export type UserListQuery = z.infer<typeof userListQuerySchema>;

export const parseUserSort = (sort: string) => parseSort(sort, USER_SORT_FIELDS);

/* ------------------------------------------------------------------ *
 * User write validation (POST / PUT /api/users/register)
 * ------------------------------------------------------------------ */

/**
 * The user form's rules, on the server.
 *
 * `/api/users/register` validated nothing on the admin branch: it spread the
 * request body straight into `User.create` / `findByIdAndUpdate`. The browser
 * enforced the FFR formats, the model enforces none (no `match` anywhere, and
 * `findByIdAndUpdate` does not run validators at all), so an email, a mobile
 * number, a PAN or an IFSC code that never passed through the form was stored
 * exactly as sent. §7: the browser is never the only check.
 *
 * Built FROM the form's own field configs, so the two cannot drift.
 *
 * Deliberately narrow, because this route is also every existing record's only
 * way back out:
 *
 *   - the shape is LOOSE. The admin branch has always written whatever the body
 *     carried, and the fields this schema does not name (isActive, role,
 *     company, branch, …) keep reaching the model untouched. Closing that is a
 *     mass-assignment question, not a validation one, and the privileged fields
 *     — userType, isAdmin — are already pinned by the route itself.
 *   - nothing is made required. POST keeps the route's own email/password
 *     check; PUT is a partial update, exactly as before.
 *   - only the IDENTITY formats are checked (email, phone, PAN, Aadhaar, IFSC,
 *     UPI, account number, pincode). Dates and money are left as strings on
 *     purpose: a stored date arrives as an ISO instant rather than yyyy-MM-dd
 *     (user-form's buildPayload returns it verbatim), and the amount fields
 *     hold legacy values like "12,000" that the form itself still accepts.
 *     Checking either here would reject the edit of a record that saves today.
 */

/** Kinds whose format rule is safe to apply to a value that may be legacy. */
const FORMAT_KINDS = new Set<FieldKind>([
  "email",
  "phone",
  "pan",
  "gstin",
  "ifsc",
  "aadhaar",
  "account-number",
  "upi",
  "pincode",
  "url",
]);

/** A length cap only: the value is kept as sent, whatever shape it is in. */
const lenient = (kind: FieldKind) => {
  if (arrayKinds.has(kind)) return z.array(z.string().trim().max(2048));
  const dateish = kind === "date" || kind === "datetime" || kind === "month" || kind === "time";
  return z.string().max(dateish ? 64 : (kinds[kind].maxLength ?? 1000));
};

/** One rule per form field: the FFR format where it is safe, a cap otherwise. */
const formFieldRules = Object.fromEntries(
  allFields.map((field) => [
    field.name,
    (FORMAT_KINDS.has(field.kind) ? fieldSchema(field.kind, false) : lenient(field.kind)).optional(),
  ])
);

/** "" and null both mean "not set"; an absent key stays absent. */
const refField = z.union([z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid id"), z.literal(""), z.null()]).optional();

/** One education / previous-employment row: the repeater's own string fields. */
const repeaterRows = z.array(z.record(z.string(), z.string().trim().max(250))).max(50).optional();

export const userWriteSchema = z.looseObject({
  ...formFieldRules,
  /* references: a bad id used to reach Mongoose and come back as a CastError,
     which the route reported as 500. It is a bad request. */
  department: refField,
  designation: refField,
  workLocation: refField,
  signedBy: refField,
  /* the repeaters and the photo, which are not plain form fields */
  education: repeaterRows,
  exEmployement: repeaterRows,
  /*
   * An ARRAY of urls, because that is what both sides already use.
   *
   * The model declares `photo: [{ type: String }]`, the form state holds
   * `string[]` and `buildPayload` sends it unconditionally — so every create
   * and every update posted `photo: []` (or one url) into a rule that asked
   * for a single string, and the whole request came back
   * "Invalid input: expected string, received array". The last step of the user
   * form could not be submitted at all.
   *
   * The cap is deliberately loose rather than 1. PhotoField keeps a single
   * photo, but `toFormState` returns every url a stored record holds, so a
   * legacy row with more than one would otherwise become unsaveable — the
   * value is read back and posted again on any edit.
   */
  photo: z.array(z.string().trim().max(2048)).max(10).optional(),
  /*
   * The same password rules the public /register and the change-password
   * screen already enforce. An admin creating or resetting an account was the
   * one path that accepted a single character.
   *
   * Only a password that is actually SENT is checked: user-form omits the
   * field entirely unless it was typed, so an unrelated edit is unaffected.
   */
  password: z.union([z.literal(""), passwordSchema]).optional(),
  /** the one self-service field that is not on the form (profile screen) */
  address: z.string().max(250, "Address must be 250 characters or fewer").optional(),
});

export type UserWriteInput = z.infer<typeof userWriteSchema>;
