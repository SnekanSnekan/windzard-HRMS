import { arrayKinds } from "@/fields/kinds";
import { toDateInput } from "@/lib/dates";
import type { FormValue, FormValues } from "@/features/resources/types";
import type { Doc } from "@/features/resources/use-resource";
import { allFields, educationRepeater, experienceRepeater, type Repeater } from "./fields";
import { generateUserCode } from "./user-code";

type Ref = { _id: string; name?: string; firstName?: string; lastName?: string; email?: string } | string | null;

/** GET /api/users/allusers row (password excluded by the route; refs populated) */
export type UserDoc = Doc & {
  userCode?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  mobileNumber?: string;
  userType?: string;
  activeStatus?: string;
  joinedDate?: string;
  dob?: string;
  department?: Ref;
  designation?: Ref;
  workLocation?: Ref;
  signedBy?: Ref;
  photo?: string[];
  education?: Array<Record<string, unknown>>;
  exEmployement?: Array<Record<string, unknown>>;
  empExpDetails?: string;
};

export type RepeaterRow = { key: string; values: Record<string, string> };

let rowCounter = 0;
export const newRowKey = () => `row-${++rowCounter}`;

/**
 * A populated reference → its _id; anything else → its string form.
 *
 * Exported because /profile needs the same reduction: its own work fields
 * arrive unpopulated from /api/users/currentuser but populated on other paths,
 * and a second copy of this rule is how the two would drift.
 */
export const refId = (raw: unknown): string =>
  raw && typeof raw === "object" && "_id" in raw ? String((raw as { _id: unknown })._id) : raw == null ? "" : String(raw);

export const emptyRow = (repeater: Repeater): RepeaterRow => ({
  key: newRowKey(),
  values: Object.fromEntries(repeater.fields.map((field) => [field.name, ""])),
});

const toRows = (repeater: Repeater, raw: unknown): RepeaterRow[] =>
  Array.isArray(raw)
    ? raw.map((item: Record<string, unknown>) => ({
        key: newRowKey(),
        values: Object.fromEntries(repeater.fields.map((field) => [field.name, item?.[field.name] == null ? "" : String(item[field.name])])),
      }))
    : [];

export type UserFormState = {
  values: FormValues;
  photo: string[];
  education: RepeaterRow[];
  exEmployement: RepeaterRow[];
};

/** Record → form state. The password is never pre-filled (the API never returns it). */
export function toFormState(record: UserDoc | null): UserFormState {
  const values = Object.fromEntries(
    allFields.map((field): [string, FormValue] => {
      const raw = record?.[field.name];
      if (arrayKinds.has(field.kind)) return [field.name, Array.isArray(raw) ? raw.map(refId) : []];
      if (field.kind === "date") return [field.name, toDateInput(typeof raw === "string" ? raw : null)];
      if (field.name === "password") return [field.name, ""];
      /*
       * A new user arrives with a code already in the box.
       *
       * The create route generates one when the field is blank, so the code
       * existed either way — it was just invisible until the record had been
       * saved. Showing it means the admin sees what the person's code will be
       * and can replace it with the company's own scheme before saving.
       *
       * Only on create: an existing record's code is its own, and generating
       * over it would quietly reassign it.
       */
      if (field.name === "userCode" && !record) return [field.name, generateUserCode()];
      return [field.name, refId(raw)];
    })
  );
  return {
    values,
    // ledger #34: the stored photo is kept unless the user removes it
    photo: Array.isArray(record?.photo) ? record.photo.filter((url): url is string => typeof url === "string") : [],
    education: toRows(educationRepeater, record?.education),
    exEmployement: toRows(experienceRepeater, record?.exEmployement),
  };
}
