"use client";

import type { FieldConfig, FormValue } from "./types";
import { useFieldOptions } from "./resource-form";

/** A field's value as the Review step shows it: option labels instead of ids, passwords masked. */
export function ReviewValue({ field, value }: { field: FieldConfig; value: FormValue | undefined }) {
  const { options } = useFieldOptions(field);
  if (value === undefined || value === "" || (Array.isArray(value) && value.length === 0)) return null;
  if (field.kind === "password") return <>••••••••</>;
  const labelOf = (item: string) => options.find((option) => option.value === item)?.label ?? item;
  if (Array.isArray(value)) return <>{field.kind === "files" ? `${value.length} file${value.length === 1 ? "" : "s"}` : value.map(labelOf).join(", ")}</>;
  return <>{field.kind === "select" ? labelOf(value).trim() : value}</>;
}
