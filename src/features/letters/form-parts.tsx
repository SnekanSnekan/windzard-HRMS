"use client";

import { useForm } from "@tanstack/react-form";
import { toast } from "sonner";
import { z } from "zod";

import { cn } from "@/lib/cn";
import { arrayKinds, fieldSchema, normaliseValue } from "@/fields/kinds";
import { FieldControl } from "@/features/resources/resource-form";
import type { FieldConfig, FormValue, FormValues } from "@/features/resources/types";
import { useResourceDoc } from "@/features/resources/use-resource";
import { FieldShell, Select, TextInput, type SelectOption } from "@/ui/form-controls";
import { refId, type LetterUser } from "./lib";

/*
 * The letter forms are more than config CRUD: picking a User fills read-only
 * copies of that user's details (legacy `form.setFieldsValue(user)`), and the
 * Relieved Date rule depends on the letter type. So they are custom forms built
 * from the kit's FieldControl / FieldShell on TanStack Form + zod.
 */

const spans = { 3: "sm:col-span-3", 4: "sm:col-span-4", 6: "sm:col-span-6", 8: "sm:col-span-8", 12: "sm:col-span-12" };
export const spanClass = (span: FieldConfig["span"]) => cn("sm:col-span-12", spans[span ?? 12]);

const emptyValue = (field: FieldConfig): FormValue => (arrayKinds.has(field.kind) ? [] : "");

/** zod check of the given fields; returns TanStack Form field errors */
function validate(fields: FieldConfig[], values: FormValues) {
  const schema = z.object(
    Object.fromEntries(fields.map((field) => [field.name, fieldSchema(field.kind, Boolean(field.required), field.requiredMessage)]))
  );
  const result = schema.safeParse(values);
  if (result.success) return undefined;
  return { fields: Object.fromEntries(result.error.issues.map((issue) => [String(issue.path[0]), issue.message])) };
}

/**
 * @param fields the editable fields, given the current values (rules may depend on them)
 * @param onSubmit receives the values normalised once, at submit (FFR)
 */
export function useLetterForm(
  initialValues: FormValues,
  fields: (values: FormValues) => FieldConfig[],
  onSubmit: (values: FormValues) => Promise<unknown>
) {
  return useForm({
    defaultValues: initialValues,
    validators: { onSubmit: ({ value }) => validate(fields(value), value) },
    onSubmitInvalid: () => {
      toast.error("Please fix the highlighted fields");
    },
    onSubmit: async ({ value }) => {
      const normalised: FormValues = { ...value };
      for (const field of fields(value)) normalised[field.name] = normaliseValue(field.kind, value[field.name] ?? emptyValue(field));
      await onSubmit(normalised);
    },
  });
}

export type LetterForm = ReturnType<typeof useLetterForm>;

/**
 * Next on a stepped letter form: run the form's zod validator, then keep only the
 * current step's errors (fields on later steps are validated when their step is reached).
 */
export async function validateStep(form: LetterForm, stepFields: string[]) {
  await form.validate("submit");
  let ok = true;
  for (const name of Object.keys(form.state.fieldMeta)) {
    const errors = (form.getFieldMeta(name as never)?.errors ?? []).filter(Boolean);
    if (stepFields.includes(name)) {
      if (errors.length) ok = false;
    } else if (errors.length) {
      form.setFieldMeta(name as never, (meta) => ({ ...meta, errorMap: { ...meta.errorMap, onSubmit: undefined } }));
    }
  }
  if (!ok) toast.error("Please fix the highlighted fields");
  return ok;
}

/**
 * Submit from the review step.
 *
 * `form.handleSubmit()` on its own validates and toasts, but leaves the stepper
 * where it is — and the review step shows no inputs, so the message has nowhere
 * to appear. Choosing "Completion Letter" on step 2 and leaving the Completion
 * Date on step 1 blank therefore produced a toast and nothing else: no red
 * field, no way to see which box was wrong.
 *
 * So the step is changed FIRST and the errors painted after, because a field
 * that is not mounted cannot show an outline.
 */
export async function submitFromReview(
  form: LetterForm,
  fields: (values: FormValues) => FieldConfig[],
  stepFields: string[][],
  go: (step: number) => void
) {
  const values = form.state.values;
  const failed = validate(fields(values), values);
  if (!failed) {
    await form.handleSubmit();
    return;
  }

  const wrong = Object.keys(failed.fields);
  const step = stepFields.findIndex((group) => group.some((name) => wrong.includes(name)));
  if (step >= 0) go(step);
  // now that the step is on screen, mark its fields
  await form.validate("submit");
  toast.error("Please fix the highlighted fields");
}

function errorText(errors: unknown[]) {
  const first = errors.find(Boolean);
  if (!first) return undefined;
  return typeof first === "string" ? first : (first as { message?: string }).message;
}

/** One editable field of a letter form */
export function LetterField({
  form,
  field: config,
  onPicked,
}: {
  form: LetterForm;
  field: FieldConfig;
  /** side effect after the value changes (e.g. copy the picked user's details) */
  onPicked?: (value: string) => void;
}) {
  return (
    <form.Field name={config.name}>
      {(field) => {
        const error = errorText(field.state.meta.errors);
        return (
          <FieldShell
            id={`field-${config.name}`}
            label={config.label}
            required={config.required}
            error={error}
            hint={config.hint}
            className={spanClass(config.span)}
          >
            <FieldControl
              field={config}
              value={field.state.value ?? emptyValue(config)}
              onChange={(value) => {
                field.handleChange(value);
                if (typeof value === "string") onPicked?.(value);
              }}
              onBlur={field.handleBlur}
              invalid={Boolean(error)}
            />
          </FieldShell>
        );
      }}
    </form.Field>
  );
}

/**
 * Read-only copy of one detail of the picked user (legacy disabled Input).
 *
 * `error` exists because some of these copies are not merely informative: a
 * letter that prints the employee's Joined Date cannot be issued without one,
 * and the only place to say so is the box the date would have been in. The
 * input stays disabled — the fix is on the employee's profile, not here.
 */
export function MirrorInput({
  name,
  label,
  value,
  kind = "text",
  error,
}: {
  name: string;
  label: string;
  value: string;
  kind?: "text" | "date";
  error?: string;
}) {
  return (
    <FieldShell id={`mirror-${name}`} label={label} error={error} className={spanClass(3)}>
      <TextInput id={`mirror-${name}`} kind={kind} value={value} onValueChange={() => undefined} invalid={Boolean(error)} disabled />
    </FieldShell>
  );
}

/** Read-only select copy (legacy disabled Select: Title, Role) */
export function MirrorSelect({ name, label, value, options }: { name: string; label: string; value: string; options: SelectOption[] }) {
  return (
    <FieldShell id={`mirror-${name}`} label={label} className={spanClass(3)}>
      <Select id={`mirror-${name}`} value={value} onValueChange={() => undefined} options={options} placeholder="" disabled />
    </FieldShell>
  );
}

/* ---------- verbatim option lists ---------- */

export const titleChoices: SelectOption[] = [
  { value: "null", label: "Select One" },
  { value: "mr", label: " Mr" },
  { value: "mrs", label: " Mrs" },
  { value: "miss", label: " Miss" },
  { value: "ms", label: " Ms" },
];

export const roleChoices: SelectOption[] = [
  { value: "null", label: "Select One" },
  { value: "owner", label: " Owner" },
  { value: "manager", label: " Manager" },
  { value: "employee", label: " Employee" },
];

/** User / Signed By pickers: GET /api/users/allusers, label = email */
export const userField = (name: string, label: string): FieldConfig => ({
  name,
  label,
  kind: "select",
  placeholder: "Select a User",
  options: { endpoint: "/api/users/allusers", value: (doc) => doc._id, label: (doc) => String(doc.email ?? ""), fields: ["_id", "email", "firstName", "lastName"] },
});

/**
 * The details shown for the picked user: the fetched record over the one the
 * letter already carries.
 *
 * It reads `GET /api/users/{id}` for that one person. It used to download the
 * whole users list and scan it, which cost every column of every user to show
 * one. The API returns exactly the same fields either way.
 *
 * `selectedId` is what the form's user picker currently holds; nothing is
 * fetched until something is picked.
 */
/** One line under the employee picker while the picked person is loading, or if it failed. */
export function UserDetailsStatus({ loading, error }: { loading?: boolean; error?: boolean }) {
  if (!loading && !error) return null;
  return (
    <p role="status" className="text-xs text-muted sm:col-span-12">
      {error ? "Could not load this employee's details." : "Loading employee details…"}
    </p>
  );
}

export function useUserDetails(recordUser: LetterUser | null | undefined, selectedId: string) {
  const { data: fetched, isLoading, isError } = useResourceDoc<LetterUser>("/api/users", selectedId || undefined);

  const findUser = (id: string) => (id && id === selectedId ? (fetched ?? undefined) : undefined);
  const details = (id: string): LetterUser | null => {
    const loaded = findUser(id);
    const own = id && recordUser && id === refId(recordUser) ? recordUser : null;
    return loaded || own ? ({ ...own, ...loaded } as LetterUser) : null;
  };
  return { findUser, details, isLoading: Boolean(selectedId) && isLoading, isError };
}

/** Empty strings become "not sent" (refs) or null (dates), never a value Mongoose cannot cast */
export const refOrUndefined = (value: FormValue | undefined) => (typeof value === "string" && value ? value : undefined);
export const dateOrNull = (value: FormValue | undefined) => (typeof value === "string" && value ? value : null);
