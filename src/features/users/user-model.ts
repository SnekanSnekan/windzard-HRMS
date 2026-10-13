import { arrayKinds } from "@/fields/kinds";
import { toDateInput } from "@/lib/dates";
import type { FormValue, FormValues } from "@/features/resources/types";
import type { Doc } from "@/features/resources/use-resource";
import { allFields, educationRepeater, experienceRepeater, type Repeater } from "./fields";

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

/** A populated reference → its _id; anything else → its string form. */
const refId = (raw: unknown): string =>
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
