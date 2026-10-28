"use client";

import type { ReactNode } from "react";

import type { FieldConfig, FormValue } from "./types";
import { useFieldOptions } from "./resource-form";

/**
 * A field's value as the Review step shows it: option labels instead of ids,
 * passwords masked.
 *
 * `empty` is what an unset field renders as. It defaults to nothing, which is
 * what the Review step wants — a half-filled form should not be a column of
 * dashes. A read-only record page passes "-" instead, so that every field is
 * accounted for rather than silently missing.
 */
export function ReviewValue({
  field,
  value,
  empty = null,
}: {
  field: FieldConfig;
  value: FormValue | undefined;
  empty?: ReactNode;
}) {
  const { options } = useFieldOptions(field);
  if (value === undefined || value === "" || (Array.isArray(value) && value.length === 0)) return <>{empty}</>;
  if (field.kind === "password") return <>••••••••</>;
  const labelOf = (item: string) => options.find((option) => option.value === item)?.label ?? item;
  if (Array.isArray(value)) return <>{field.kind === "files" ? `${value.length} file${value.length === 1 ? "" : "s"}` : value.map(labelOf).join(", ")}</>;
  return <>{field.kind === "select" ? labelOf(value).trim() : value}</>;
}
