"use client";

import { useMemo, type ReactNode } from "react";
import { useForm, useStore } from "@tanstack/react-form";
import { toast } from "sonner";
import { z } from "zod";

import { cn } from "@/lib/cn";
import { dateError, dateMin } from "@/fields/date-rules";
import { arrayKinds, fieldSchema, normaliseValue } from "@/fields/kinds";
import { Button } from "@/ui/button";
import { FieldShell, FileField, MultiSelect, Select, TextArea, TextInput, type SelectOption } from "@/ui/form-controls";
import type { FieldConfig, FormValue, FormValues, Session } from "./types";
import { useResourceList, type Doc } from "./use-resource";
import { useSession } from "./use-session";
import { QuickAddSelect } from "@/features/master-data/quick-add";

const spans = { 3: "sm:col-span-3", 4: "sm:col-span-4", 6: "sm:col-span-6", 8: "sm:col-span-8", 12: "sm:col-span-12" };

function errorText(errors: unknown[]) {
  const first = errors.find(Boolean);
  if (!first) return undefined;
  return typeof first === "string" ? first : (first as { message?: string }).message;
}

/** Options for a select field: fixed `choices`, or read from an API list. */
export function useFieldOptions(field: FieldConfig): { options: SelectOption[]; isLoading: boolean } {
  const source = field.options;
  const endpoint = source
    ? source.fields
      ? `${source.endpoint}?fields=${source.fields.join(",")}`
      : source.endpoint
    : "";
  const { data = [], isLoading } = useResourceList(endpoint, Boolean(source));
  const options = useMemo(() => {
    if (!source) return field.choices ?? [];
    return data.filter((doc) => source.filter?.(doc) ?? true).map((doc) => ({ value: source.value(doc), label: source.label(doc) }));
  }, [data, source, field.choices]);
  return { options, isLoading: Boolean(source) && isLoading };
}

type ControlProps = {
  field: FieldConfig;
  /** element id (default `field-<name>`) */
  id?: string;
  value: FormValue;
  onChange: (value: FormValue) => void;
  onBlur: () => void;
  invalid: boolean;
  /** earliest date the picker allows (date and datetime fields) */
  min?: string;
};

/** One input for one field config, by kind. Usable outside ResourceForm too. */
export function FieldControl({ field, id = `field-${field.name}`, value, onChange, onBlur, invalid, min }: ControlProps) {
  const { options, isLoading } = useFieldOptions(field);
  const placeholder = isLoading ? "Loading…" : field.placeholder;

  switch (field.kind) {
    case "select":
      if (field.quickAdd) {
        return <QuickAddSelect kind={field.quickAdd} pickValue={field.options && ((doc) => field.options!.value(doc as Doc))} id={id} value={value as string} onValueChange={onChange} options={options} placeholder={placeholder} invalid={invalid} disabled={field.disabled} />;
      }
      return <Select id={id} value={value as string} onValueChange={onChange} options={options} placeholder={placeholder} invalid={invalid} disabled={field.disabled} />;
    case "multiselect":
      return <MultiSelect id={id} value={value as string[]} onValueChange={onChange} options={options} placeholder={placeholder} invalid={invalid} disabled={field.disabled} />;
    case "files":
      return <FileField id={id} value={value as string[]} onValueChange={onChange} prompt={field.prompt} multiple={!field.single} invalid={invalid} module={field.module} />;
    default:
      return field.multiline ? (
        <TextArea id={id} value={value as string} onValueChange={onChange} onBlur={onBlur} placeholder={field.placeholder} rows={field.rows} invalid={invalid} disabled={field.disabled} />
      ) : (
        <TextInput id={id} kind={field.kind} value={value as string} onValueChange={onChange} onBlur={onBlur} placeholder={field.placeholder} invalid={invalid} disabled={field.disabled} min={min} />
      );
  }
}

const emptyValue = (field: FieldConfig): FormValue => (arrayKinds.has(field.kind) ? [] : "");

type ResourceFormProps = {
  fields: FieldConfig[];
  initialValues: FormValues;
  submitting: boolean;
  onSubmit: (values: FormValues) => Promise<unknown>;
  onCancel: () => void;
  /** verbatim submit label (default "Submit") */
  submitLabel?: string;
  /** start of the fields' element ids: a form opened over another one needs its own */
  idPrefix?: string;
  /** extra content under the fields (read-only details, totals) */
  children?: ReactNode;
};

/**
 * Form built from field configs: TanStack Form + zod rules from the FFR kinds.
 * Values are normalised once, at submit (blueprint §9.4). Hidden fields are
 * neither validated nor sent.
 */
export function ResourceForm({ fields, initialValues, submitting, onSubmit, onCancel, submitLabel = "Submit", idPrefix = "field", children }: ResourceFormProps) {
  const session = useSession();

  const form = useForm({
    defaultValues: Object.fromEntries(fields.map((field) => [field.name, initialValues[field.name] ?? emptyValue(field)])) as FormValues,
    validators: {
      onSubmit: ({ value }) => {
        const visible = fields.filter((field) => !field.hidden?.(value, session));
        const schema = z.object(
          Object.fromEntries(visible.map((field) => [field.name, fieldSchema(field.kind, Boolean(field.required), field.requiredMessage)]))
        );
        const result = schema.safeParse(value);
        const errors: Record<string, string> = result.success
          ? {}
          : Object.fromEntries(result.error.issues.map((issue) => [String(issue.path[0]), issue.message]));
        // date rules: no past dates, end after start, typed values included
        for (const field of visible) {
          if ((field.kind !== "date" && field.kind !== "datetime") || errors[field.name]) continue;
          const message = dateError(field.dateRule, String(value[field.name] ?? ""), value, String(initialValues[field.name] ?? ""));
          if (message) errors[field.name] = message;
        }
        return Object.keys(errors).length ? { fields: errors } : undefined;
      },
    },
    onSubmitInvalid: () => {
      toast.error("Please fix the highlighted fields");
    },
    onSubmit: async ({ value }) => {
      const visible = fields.filter((field) => !field.hidden?.(value, session));
      const normalised = Object.fromEntries(
        visible.map((field) => [field.name, normaliseValue(field.kind, value[field.name] ?? emptyValue(field))])
      );
      await onSubmit(normalised);
    },
  });

  const values = useStore(form.store, (state) => state.values);

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
      className="flex flex-col gap-6"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
        {fields.map((config) =>
          config.hidden?.(values, session) ? null : (
            <form.Field key={config.name} name={config.name}>
              {(field) => {
                const isDate = config.kind === "date" || config.kind === "datetime";
                // dates are checked as they are typed or picked, not only on submit
                const liveDate = isDate
                  ? dateError(config.dateRule, String(field.state.value ?? ""), values, String(initialValues[config.name] ?? ""))
                  : undefined;
                const error = errorText(field.state.meta.errors) ?? liveDate;
                return (
                  <FieldShell
                    id={`${idPrefix}-${config.name}`}
                    label={config.label}
                    required={config.required}
                    error={error}
                    hint={config.hint}
                    className={cn("sm:col-span-12", spans[config.span ?? 12])}
                  >
                    <FieldControl
                      field={config}
                      id={`${idPrefix}-${config.name}`}
                      value={field.state.value ?? emptyValue(config)}
                      onChange={field.handleChange}
                      onBlur={field.handleBlur}
                      invalid={Boolean(error)}
                      min={isDate ? dateMin(config.dateRule, config.kind as "date" | "datetime", values) : undefined}
                    />
                  </FieldShell>
                );
              }}
            </form.Field>
          )
        )}
      </div>

      {children}

      {/* Legacy button labels: "Submit" and "Cancel"; Cancel now closes instead of reloading (ledger #40) */}
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" loading={submitting}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}

export type { Session };
