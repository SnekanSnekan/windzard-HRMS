"use client";

import { useRef, useState, type ReactNode } from "react";
import { MinusCircle, Plus } from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/cn";
import { dateError } from "@/fields/date-rules";
import { fieldSchema, normaliseValue } from "@/fields/kinds";
import { FieldControl } from "@/features/resources/resource-form";
import { ReviewValue } from "@/features/resources/review-value";
import type { FieldConfig, FormValue } from "@/features/resources/types";
import { Button } from "@/ui/button";
import { FieldShell, TextInput } from "@/ui/form-controls";
import { ReviewList, StepperFooter, StepperNav, useStepper, type ReviewGroup, type StepDef } from "@/ui/stepper";
import { educationRepeater, empExpField, experienceRepeater, sections, allFields, type Repeater } from "./fields";
import { PhotoField } from "./photo-field";
import { emptyRow, toFormState, type RepeaterRow, type UserDoc, type UserFormState } from "./user-model";

const spans = {
  3: "sm:col-span-6 lg:col-span-3",
  4: "sm:col-span-6 lg:col-span-4",
  6: "sm:col-span-6",
  8: "sm:col-span-8",
  12: "sm:col-span-12",
};

/** Stored values outside the fixed options (e.g. the model default titles "mr") stay visible, as antd showed them. */
function withStoredValue(field: FieldConfig, value: FormValue): FieldConfig {
  if (!field.choices) return field;
  const present = new Set(field.choices.map((choice) => choice.value));
  const extra = (Array.isArray(value) ? value : value ? [value] : []).filter((item) => !present.has(item));
  return extra.length ? { ...field, choices: [...field.choices, ...extra.map((item) => ({ value: item, label: item }))] } : field;
}

function Section({ id, heading, children }: { id: string; heading: string; children: ReactNode }) {
  return (
    <section aria-labelledby={`${id}-heading`} className="flex flex-col gap-4 rounded-2xl bg-canvas/60 p-4 ring-1 ring-line sm:p-5">
      <h3 id={`${id}-heading`} className="text-[13px] font-semibold uppercase tracking-wide text-ink-2">
        {heading}
      </h3>
      {children}
    </section>
  );
}

type FieldProps = {
  field: FieldConfig;
  id: string;
  value: FormValue;
  error?: string;
  required?: boolean;
  onChange: (value: FormValue) => void;
};

function Field({ field, id, value, error, required = field.required, onChange }: FieldProps) {
  return (
    <FieldShell id={`field-${id}`} label={field.label} required={required} error={error} className={cn("col-span-1", spans[field.span ?? 12])}>
      {field.kind === "password" ? (
        // new-password: stops the browser auto-filling a saved login into the edit form (which would reset the password)
        <TextInput
          id={`field-${id}`}
          kind="password"
          value={value as string}
          onValueChange={onChange}
          placeholder={field.placeholder}
          autoComplete="new-password"
          invalid={Boolean(error)}
        />
      ) : (
        <FieldControl field={withStoredValue({ ...field, name: id }, value)} value={value} onChange={onChange} onBlur={() => undefined} invalid={Boolean(error)} />
      )}
    </FieldShell>
  );
}

const rowErrorKey = (repeater: Repeater, row: RepeaterRow, field: string) => `${repeater.name}.${row.key}.${field}`;

type UserFormProps = {
  record: UserDoc | null;
  onSubmit: (body: Record<string, unknown>) => Promise<unknown>;
  /** Back, Next, Submit and Cancel live in the form's own stepper footer */
  onCancel: () => void;
  submitting?: boolean;
};

/** The form's steps, in the legacy section order; the last one reviews everything before submitting. */
const STEPS: (StepDef & { sections: string[] })[] = [
  { id: "basic", title: "Basic details", sections: ["photo", "basic"] },
  { id: "personal", title: "Personal", sections: ["personal"] },
  { id: "history", title: "Education & work", sections: ["education", "experience"] },
  { id: "pay", title: "Salary & bank", sections: ["salary", "bank"] },
  { id: "documents", title: "Earnings & documents", sections: ["earnings", "checklist"] },
  { id: "review", title: "Review & submit", sections: [] },
];

export const USER_FORM_ID = "user-form";

/**
 * One user form for create and edit (ledger #49). Sections follow the legacy
 * order: photo, basic, personal, education, experience, salary, bank, earnings,
 * checklist + signer.
 */
export function UserForm({ record, onSubmit, onCancel, submitting = false }: UserFormProps) {
  const isEdit = Boolean(record);
  const stepper = useStepper(STEPS.length);
  const [initial] = useState<UserFormState>(() => toFormState(record));
  const [state, setState] = useState<UserFormState>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const formRef = useRef<HTMLFormElement>(null);

  const experienced = state.values.empExpDetails === "experienced";

  const clearError = (key: string) =>
    setErrors((current) => {
      if (!(key in current)) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });

  const setValue = (name: string, value: FormValue) => {
    setState((current) => ({ ...current, values: { ...current.values, [name]: value } }));
    clearError(name);
  };

  const setRows = (repeater: Repeater, update: (rows: RepeaterRow[]) => RepeaterRow[]) =>
    setState((current) => ({ ...current, [repeater.name]: update(current[repeater.name]) }));

  const setRowValue = (repeater: Repeater, row: RepeaterRow, field: string, value: string) => {
    setRows(repeater, (rows) => rows.map((item) => (item.key === row.key ? { ...item, values: { ...item.values, [field]: value } } : item)));
    clearError(rowErrorKey(repeater, row, field));
  };

  /** Password: required on create; on edit it is optional and only sent when typed (legacy PUT contract). */
  const isRequired = (field: FieldConfig) => Boolean(field.required) && !(isEdit && field.name === "password");

  const validate = () => {
    const found: Record<string, string> = {};
    for (const field of allFields) {
      const result = fieldSchema(field.kind, isRequired(field), field.requiredMessage).safeParse(state.values[field.name]);
      if (!result.success) found[field.name] = result.error.issues[0]?.message ?? "Required";
      // Date of Birth and Joined Date are historical: past dates stay valid, only impossible ones are rejected
      else if (field.kind === "date") {
        const message = dateError(undefined, String(state.values[field.name] ?? ""), state.values);
        if (message) found[field.name] = message;
      }
    }
    const repeaters = experienced ? [educationRepeater, experienceRepeater] : [educationRepeater];
    for (const repeater of repeaters) {
      for (const row of state[repeater.name]) {
        for (const field of repeater.fields) {
          const result = fieldSchema(field.kind, true, field.requiredMessage).safeParse(row.values[field.name] ?? "");
          if (!result.success) found[rowErrorKey(repeater, row, field.name)] = result.error.issues[0]?.message ?? field.requiredMessage;
        }
      }
    }
    return found;
  };

  const rowsPayload = (repeater: Repeater) =>
    state[repeater.name].map((row) =>
      Object.fromEntries(repeater.fields.map((field) => [field.name, normaliseValue(field.kind, row.values[field.name] ?? "")]))
    );

  const buildPayload = () => {
    const body: Record<string, unknown> = {};
    for (const field of allFields) {
      const value = normaliseValue(field.kind, state.values[field.name]);
      const before = initial.values[field.name];
      // Untouched empty inputs were never sent by antd (they stay undefined); a value cleared on edit is sent as "".
      if (value === "" && (field.name === "password" || !before)) continue;
      body[field.name] = value;
    }
    body.photo = state.photo;
    body.education = rowsPayload(educationRepeater);
    // Rows only exist while "experienced" is chosen; otherwise the stored history is left as it is
    if (experienced) body.exEmployement = rowsPayload(experienceRepeater);
    return body;
  };

  /** Field and repeater-row error keys that belong to a step's sections */
  const stepOwns = (stepIndex: number, key: string) => {
    const ids = STEPS[stepIndex].sections;
    const names = new Set<string>();
    for (const id of ids) {
      sections.find((section) => section.id === id)?.fields.forEach((field) => names.add(field.name));
      if (id === "experience") names.add(empExpField.name);
    }
    if (names.has(key)) return true;
    if (ids.includes("education") && key.startsWith(`${educationRepeater.name}.`)) return true;
    return ids.includes("experience") && key.startsWith(`${experienceRepeater.name}.`);
  };

  const focusFirstError = () =>
    requestAnimationFrame(() => {
      const first = formRef.current?.querySelector<HTMLElement>("[aria-invalid=true]");
      first?.scrollIntoView({ block: "center", behavior: "smooth" });
      first?.focus({ preventScroll: true });
    });

  /** Next: only the current step's fields must be valid before moving on */
  const next = () => {
    const found = validate();
    const mine = Object.fromEntries(Object.entries(found).filter(([key]) => stepOwns(stepper.index, key)));
    setErrors((current) => ({ ...Object.fromEntries(Object.entries(current).filter(([key]) => !stepOwns(stepper.index, key))), ...mine }));
    if (Object.keys(mine).length > 0) {
      toast.error("Please fix the highlighted fields");
      focusFirstError();
      return;
    }
    stepper.next();
  };

  const submit = async () => {
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) {
      toast.error("Please fix the highlighted fields");
      // go back to the first step that has a problem
      const firstBad = STEPS.findIndex((_, index) => Object.keys(found).some((key) => stepOwns(index, key)));
      if (firstBad >= 0) stepper.go(firstBad);
      focusFirstError();
      return;
    }
    await onSubmit(buildPayload()).catch(() => undefined);
  };

  const reviewGroups = (): ReviewGroup[] => {
    const group = (title: string, step: number, fields: FieldConfig[]): ReviewGroup => ({
      title,
      step,
      items: fields.map((field) => ({ label: field.label, value: <ReviewValue field={field} value={state.values[field.name]} /> })),
    });
    const rows = (repeater: Repeater) =>
      state[repeater.name].flatMap((row, index) =>
        repeater.fields.map((field) => ({ label: `${field.label} ${index + 1}`, value: row.values[field.name] ?? "" }))
      );
    const sec = (id: string) => sections.find((section) => section.id === id)!;
    return [
      group("Basic details", 0, sec("basic").fields),
      group("Personal details", 1, sec("personal").fields),
      { title: "Education", step: 2, items: rows(educationRepeater) },
      { title: "Employment experience", step: 2, items: [...[empExpField].map((field) => ({ label: field.label, value: <ReviewValue field={field} value={state.values[field.name]} /> })), ...(experienced ? rows(experienceRepeater) : [])] },
      group("Salary details", 3, sec("salary").fields),
      group("Bank details", 3, sec("bank").fields),
      group("Earnings per month", 4, sec("earnings").fields),
      group("Document checklist", 4, sec("checklist").fields),
    ];
  };

  const renderFields = (fields: FieldConfig[]) => (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
      {fields.map((field) => (
        <Field
          key={field.name}
          field={field}
          id={field.name}
          value={state.values[field.name]}
          error={errors[field.name]}
          required={isRequired(field)}
          onChange={(value) => setValue(field.name, value)}
        />
      ))}
    </div>
  );

  const renderRepeater = (repeater: Repeater) => (
    <div className="flex flex-col gap-3">
      {state[repeater.name].map((row, index) => (
        <div key={row.key} className="relative rounded-2xl bg-surface p-4 pr-12 ring-1 ring-line">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
            {repeater.fields.map((field) => {
              const id = `${repeater.name}-${index}-${field.name}`;
              return (
                <Field
                  key={field.name}
                  field={field}
                  id={id}
                  value={row.values[field.name] ?? ""}
                  error={errors[rowErrorKey(repeater, row, field.name)]}
                  onChange={(value) => setRowValue(repeater, row, field.name, String(value))}
                />
              );
            })}
          </div>
          <button
            type="button"
            aria-label="Remove"
            title="Remove"
            onClick={() => setRows(repeater, (rows) => rows.filter((item) => item.key !== row.key))}
            className="absolute right-3 top-3 flex size-8 items-center justify-center rounded-full text-muted hover:bg-brand-50 hover:text-brand"
          >
            <MinusCircle size={16} />
          </button>
        </div>
      ))}
      <Button
        variant="ghost"
        onClick={() => setRows(repeater, (rows) => [...rows, emptyRow(repeater)])}
        className="w-full rounded-xl border border-dashed border-subtle hover:border-brand"
      >
        <Plus size={15} />
        Add Details
      </Button>
    </div>
  );

  const byId = (id: string) => sections.find((section) => section.id === id)!;
  const sectionBlock = (id: string) => {
    const section = byId(id);
    return (
      <Section key={id} id={id} heading={section.heading}>
        {renderFields(section.fields)}
      </Section>
    );
  };

  const stepId = STEPS[stepper.index].id;
  const show = (id: string) => STEPS[stepper.index].sections.includes(id);

  return (
    <form
      id={USER_FORM_ID}
      ref={formRef}
      noValidate
      autoComplete="off"
      onSubmit={(event) => {
        event.preventDefault();
        // Enter or Next moves on; only the review step submits
        if (stepper.isLast) void submit();
        else next();
      }}
      className="grid  grid-cols-1 items-start gap-6 lg:grid-cols-[250px_minmax(0,1fr)]"
    >
      <StepperNav steps={STEPS} stepper={stepper} />

      <div className="flex min-w-0 flex-col gap-4">
        {show("photo") && (
          <Section id="photo" heading="Upload Your Passport Size Photo :-">
            <PhotoField id="field-photo" value={state.photo} onValueChange={(photo) => setState((current) => ({ ...current, photo }))} />
          </Section>
        )}

        {show("basic") && sectionBlock("basic")}
        {show("personal") && sectionBlock("personal")}

        {show("education") && (
          <Section id="education" heading="Education Details:- ">
            {renderRepeater(educationRepeater)}
          </Section>
        )}

        {show("experience") && (
          <Section id="experience" heading=" EMPLOYEMENT  EXPERIENCE DETAILS:-">
            {renderFields([empExpField])}
            {experienced && renderRepeater(experienceRepeater)}
          </Section>
        )}

        {show("salary") && sectionBlock("salary")}
        {show("bank") && sectionBlock("bank")}
        {show("earnings") && sectionBlock("earnings")}
        {show("checklist") && sectionBlock("checklist")}

        {stepId === "review" && <ReviewList groups={reviewGroups()} onEdit={stepper.go} />}
        <StepperFooter
        stepper={stepper}
        onCancel={onCancel}
        submitting={submitting}
        className="mt-auto"
      />
      </div>
    </form>
  );
}
