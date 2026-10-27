/**
 * FFR v1.0 (blueprint §9.4): every input declares a kind. One rule per kind:
 * typing filter, length cap, input mode, submit normalisation and zod schema.
 * Client inputs and form schemas import from here; the server normaliser will too.
 *
 * Applies to new writes only; stored values are never rewritten.
 */
import { z } from "zod";

export type FieldKind =
  | "name"
  | "code"
  | "text"
  | "notes"
  | "email"
  | "phone"
  | "pincode"
  | "integer"
  | "amount"
  | "percent"
  | "year"
  | "date"
  | "datetime"
  | "pan"
  | "gstin"
  | "ifsc"
  | "url"
  | "aadhaar"
  | "account-number"
  | "upi"
  | "password"
  /** native month input, value "YYYY-MM" */
  | "month"
  /** native time input, value "HH:mm" */
  | "time"
  | "select"
  /** value is string[] (antd Select mode="multiple") */
  | "multiselect"
  /** value is string[] of uploaded file URLs */
  | "files";

/** Kinds whose form value is a string[] instead of a string */
export const arrayKinds: ReadonlySet<FieldKind> = new Set(["multiselect", "files"]);

type KindRule = {
  /** native input type; never "number" for codes or identifiers */
  type: "text" | "email" | "date" | "datetime-local" | "month" | "time" | "url" | "tel" | "password";
  inputMode?: "text" | "numeric" | "decimal" | "email" | "tel" | "url";
  maxLength?: number;
  /** applied on every keystroke */
  filter?: (value: string) => string;
  /** applied once, at submit */
  normalise?: (value: string) => string;
  /** format check for a non-empty value */
  pattern?: { regex: RegExp; message: string };
};

const digits = (value: string) => value.replace(/\D/g, "");
const decimal = (value: string) => value.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1");
const collapse = (value: string) => value.replace(/\s+/g, " ").trim();

export const kinds: Record<FieldKind, KindRule> = {
  name: { type: "text", maxLength: 120, normalise: collapse },
  code: { type: "text", maxLength: 30, filter: (v) => v.replace(/[^\w-]/g, ""), normalise: (v) => v.trim().toUpperCase() },
  text: { type: "text", maxLength: 250, normalise: collapse },
  notes: { type: "text", maxLength: 10000 },
  email: {
    type: "email",
    inputMode: "email",
    maxLength: 254,
    normalise: (v) => v.trim().toLowerCase(),
    pattern: { regex: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: "Enter a valid email" },
  },
  phone: {
    type: "tel",
    inputMode: "tel",
    maxLength: 10,
    filter: digits,
    pattern: { regex: /^\d{10}$/, message: "Enter a 10-digit number" },
  },
  pincode: {
    type: "text",
    inputMode: "numeric",
    maxLength: 6,
    filter: digits,
    pattern: { regex: /^\d{6}$/, message: "Enter a 6-digit pincode" },
  },
  integer: { type: "text", inputMode: "numeric", maxLength: 9, filter: digits },
  amount: { type: "text", inputMode: "decimal", maxLength: 12, filter: decimal },
  percent: { type: "text", inputMode: "decimal", maxLength: 6, filter: decimal },
  year: { type: "text", inputMode: "numeric", maxLength: 4, filter: digits },
  date: { type: "date", pattern: { regex: /^\d{4}-\d{2}-\d{2}$/, message: "Enter a valid date" } },
  /** stored as the raw "YYYY-MM-DDTHH:mm" string, like the legacy datetime-local inputs */
  datetime: { type: "datetime-local", pattern: { regex: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/, message: "Enter a valid date and time" } },
  pan: {
    type: "text",
    maxLength: 10,
    filter: (v) => v.replace(/[^a-z0-9]/gi, "").toUpperCase(),
    pattern: { regex: /^[A-Z]{5}\d{4}[A-Z]$/, message: "Enter a valid PAN" },
  },
  gstin: {
    type: "text",
    maxLength: 15,
    filter: (v) => v.replace(/[^a-z0-9]/gi, "").toUpperCase(),
    pattern: { regex: /^\d{2}[A-Z0-9]{13}$/, message: "Enter a valid GSTIN" },
  },
  ifsc: {
    type: "text",
    maxLength: 11,
    filter: (v) => v.replace(/[^a-z0-9]/gi, "").toUpperCase(),
    pattern: { regex: /^[A-Z]{4}0[A-Z0-9]{6}$/, message: "Enter a valid IFSC" },
  },
  url: { type: "url", inputMode: "url", maxLength: 2048, normalise: (v) => v.trim() },
  aadhaar: {
    type: "text",
    inputMode: "numeric",
    maxLength: 12,
    filter: digits,
    pattern: { regex: /^\d{12}$/, message: "Enter a 12-digit Aadhaar number" },
  },
  "account-number": {
    type: "text",
    inputMode: "numeric",
    maxLength: 18,
    filter: digits,
    pattern: { regex: /^\d{9,18}$/, message: "Enter a valid account number" },
  },
  upi: {
    type: "text",
    maxLength: 60,
    filter: (v) => v.replace(/\s/g, ""),
    normalise: (v) => v.trim().toLowerCase(),
    pattern: { regex: /^[\w.-]{2,}@[a-z]{2,}$/i, message: "Enter a valid UPI ID" },
  },
  /** never trimmed or normalised */
  password: { type: "password", maxLength: 128 },
  month: { type: "month", pattern: { regex: /^\d{4}-\d{2}$/, message: "Enter a valid month" } },
  time: { type: "time" },
  select: { type: "text" },
  multiselect: { type: "text" },
  files: { type: "text" },
};

/** zod schema for one field: required message carried from the legacy form (ICPR). */
export function fieldSchema(kind: FieldKind, required: boolean, requiredMessage = "Required") {
  if (arrayKinds.has(kind)) {
    const list = z.array(z.string());
    return required ? list.min(1, requiredMessage) : list;
  }
  const rule = kinds[kind];
  let schema = z.string();
  if (required) schema = schema.trim().min(1, requiredMessage);
  /*
   * The cap carries the kind's own message where it has one. Zod checks max
   * before the refine, so an 11-digit phone number used to be reported as
   * "Too big: expected string to have <=10 characters" rather than
   * "Enter a 10-digit number" — the right field, in the wrong words.
   */
  if (rule.maxLength) schema = schema.max(rule.maxLength, rule.pattern?.message);
  if (!rule.pattern) return schema;
  const { regex, message } = rule.pattern;
  return schema.refine((value) => value === "" || regex.test(rule.normalise ? rule.normalise(value) : value), message);
}

export function normaliseValue(kind: FieldKind, value: string): string;
export function normaliseValue(kind: FieldKind, value: string | string[]): string | string[];
export function normaliseValue(kind: FieldKind, value: string | string[]) {
  if (Array.isArray(value)) return value;
  const rule = kinds[kind];
  return rule.normalise ? rule.normalise(value) : value;
}
