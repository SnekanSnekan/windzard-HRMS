"use client";

import { useRef, useState, type ReactNode } from "react";
import { MinusCircle, Plus } from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/cn";
import { dateError } from "@/fields/date-rules";
import { toDateInput } from "@/lib/dates";
import { fieldSchema, normaliseValue } from "@/fields/kinds";
import { isObjectId } from "@/server/http/object-id";
import { passwordSchema } from "@/features/auth/schemas";
import { FieldControl } from "@/features/resources/resource-form";
import { ReviewValue } from "@/features/resources/review-value";
import type { FieldConfig, FormValue } from "@/features/resources/types";
import { Button } from "@/ui/button";
import { FieldShell, TextInput } from "@/ui/form-controls";
import { ReviewList, useStepper, type ReviewGroup, type StepDef } from "@/ui/stepper";
import { FormSection as Section, StepperForm } from "@/ui/stepper-form";
import { educationRepeater, empExpField, experienceRepeater, sections, allFields, type Repeater } from "./fields";
import { PhotoField } from "./photo-field";
import { isEnforcedField } from "./required-fields";
import { emptyRow, toFormState, type RepeaterRow, type UserDoc, type UserFormState } from "./user-model";
import { ageFrom } from "./age";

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
    <FieldShell id={`field-${id}`} label={field.label} required={required} error={error} hint={field.hint} className={cn("col-span-1", spans[field.span ?? 12])}>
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
  /**
   * Fields the caller may not see (left out) or may not change (shown
   * disabled). Neither is validated or sent — see ./user-access.ts.
   */
  hiddenFields?: ReadonlySet<string>;
  lockedFields?: ReadonlySet<string>;
  /** shown under Basic details (Add User: the role picker) */
  basicExtra?: ReactNode;
  /** an extra group on the review step, after Basic details */
  reviewExtra?: ReviewGroup;
};

const NONE: ReadonlySet<string> = new Set();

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
export function UserForm({
  record,
  onSubmit,
  onCancel,
  submitting = false,
  hiddenFields = NONE,
  lockedFields = NONE,
  basicExtra,
  reviewExtra,
}: UserFormProps) {
  const isEdit = Boolean(record);
  /** Only the fields the caller may see, with the ones they may not change disabled. */
  const visible = (fields: FieldConfig[]) =>
    fields.filter((field) => !hiddenFields.has(field.name)).map((field) => (lockedFields.has(field.name) ? { ...field, disabled: true } : field));
  /** Fields that are neither validated nor sent. */
  const skipped = (name: string) => hiddenFields.has(name) || lockedFields.has(name);
  const sectionShown = (id: string) => {
    const section = sections.find((item) => item.id === id);
    return !section || section.fields.some((field) => !hiddenFields.has(field.name));
  };
  // a step whose every section is hidden (Salary & bank without HR-PAY:view) is left out
  const [steps] = useState(() => STEPS.filter((step) => step.id === "review" || step.sections.some(sectionShown)));
  const stepIndex = (sectionId: string) => steps.findIndex((step) => step.sections.includes(sectionId));
  const stepper = useStepper(steps.length);
  const [initial] = useState<UserFormState>(() => {
    const state = toFormState(record);
    /*
     * A new employee joins today unless the admin says otherwise, so Add
     * starts with today's date rather than an empty required field. Only on
     * Add: an existing record's Joined Date is whatever is stored, and a
     * blank one there is a fact about that record, not something to fill in.
     *
     * Deliberately NOT in `toFormState`, which the read-only details page also
     * uses — a user with no Joined Date must not be shown as having joined
     * today.
     */
    if (!record && !state.values.joinedDate) state.values.joinedDate = toDateInput(new Date());
    return state;
  });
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
    // Date Of Birth fills Age (still editable); an incomplete date leaves Age as it is
    const age = name === "dob" ? ageFrom(String(value)) : "";
    setState((current) => ({ ...current, values: { ...current.values, [name]: value, ...(age ? { age } : {}) } }));
    clearError(name);
    if (age) clearError("age");
  };

  const setRows = (repeater: Repeater, update: (rows: RepeaterRow[]) => RepeaterRow[]) =>
    setState((current) => ({ ...current, [repeater.name]: update(current[repeater.name]) }));

  const setRowValue = (repeater: Repeater, row: RepeaterRow, field: string, value: string) => {
    setRows(repeater, (rows) => rows.map((item) => (item.key === row.key ? { ...item, values: { ...item.values, [field]: value } } : item)));
    clearError(rowErrorKey(repeater, row, field));
  };

  /**
   * Add validates every required field, exactly as before.
   *
   * Edit only requires a field that arrived with a value, or that has one now.
   * Legacy records predate most of the Personal Details fields, so demanding
   * what was already blank would block every unrelated edit — a phone-number
   * fix would first have to invent a date of birth, a PAN and an Aadhaar.
   *
   * This is the contract `buildPayload` already uses below: a field blank now
   * and blank on load is not sent either, so nothing is written and nothing is
   * lost. Two things still hold — a value that IS entered is format-checked
   * (fieldSchema only skips its pattern for an empty string), and clearing a
   * field that arrived with a value still fails, so existing data cannot be
   * blanked by accident.
   *
   * Password keeps its own rule: required on create, optional on edit, and
   * only sent when typed (legacy PUT contract).
   */
  const isBlank = (value: FormValue | undefined) =>
    Array.isArray(value) ? value.length === 0 : String(value ?? "").trim() === "";

  /*
   * `field.required` draws the asterisk; this decides whether it blocks.
   *
   * They used to be the same flag, so every marked box had to be filled before
   * a user could be created. The legacy form marked 49 and enforced 16 — the
   * bare antd `required` prop validates nothing — so ./required-fields.ts
   * holds the list that actually means it (blueprint ledger #49).
   */
  const isRequired = (field: FieldConfig) => {
    if (!field.required || skipped(field.name)) return false;
    if (!isEnforcedField(field.name)) return false;
    if (!isEdit) return true;
    if (field.name === "password") return false;
    return !isBlank(initial.values[field.name]) || !isBlank(state.values[field.name]);
  };

  const validate = () => {
    const found: Record<string, string> = {};
    for (const field of allFields) {
      if (skipped(field.name)) continue;
      /*
       * Password: the same strength rules the public sign-up and the
       * change-password screen use. This form checked only that a character
       * was there, so an admin could set "a" as an employee's password — the
       * one account-creation path in the app without the rules. The API
       * enforces the identical schema (src/features/users/schemas.ts).
       *
       * On edit a blank box still means "leave the password alone", so only a
       * password that was actually typed is checked.
       */
      if (field.kind === "password") {
        const typed = String(state.values[field.name] ?? "");
        if (!typed && !isRequired(field)) continue;
        const checked = passwordSchema.safeParse(typed);
        if (!checked.success) found[field.name] = checked.error.issues[0]?.message ?? "Required";
        continue;
      }
      const result = fieldSchema(field.kind, isRequired(field), field.requiredMessage).safeParse(state.values[field.name]);
      if (!result.success) found[field.name] = result.error.issues[0]?.message ?? "Required";
      // Date of Birth and Joined Date are historical: past dates stay valid, only impossible ones are rejected
      else if (field.kind === "date") {
        const message = dateError(undefined, String(state.values[field.name] ?? ""), state.values);
        if (message) found[field.name] = message;
      }

      /*
       * A picker's value is a document id, and the API says so: Work Location,
       * Department, Designation and Digitally Signed By all go through
       * `refField`, which accepts 24 hex characters, "" or null and nothing
       * else.
       *
       * Checked here so the refusal lands ON the box. Without it the form
       * accepted any text in those four, and the API answered 400 "Invalid id"
       * — a message attached to no field, which is what a person sees if a
       * list fails to load and the box keeps something that is not an option.
       *
       * Keyed on `options` because that is exactly what makes a field an
       * API-backed picker; all four read `doc._id` as their value, and no
       * other field on this form has one. Blank is left to the required check
       * above, so an untouched optional picker is not reported twice.
       */
      if (field.options && !found[field.name] && !isBlank(state.values[field.name])) {
        if (!isObjectId(state.values[field.name])) found[field.name] = "Select an option from the list";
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
      if (skipped(field.name)) continue;
      const value = normaliseValue(field.kind, state.values[field.name]);
      const before = initial.values[field.name];
      // Untouched empty inputs were never sent by antd (they stay undefined); a value cleared on edit is sent as "".
      if (value === "" && (field.name === "password" || !before)) continue;
      /*
       * A date input can only carry a calendar day, so a stored instant loses
       * its time on the way in: 2025-01-14T18:30:00Z reads as "2025-01-15" in
       * IST, and sending that back rewrote the record to 2025-01-15T00:00:00Z.
       * The day was right but every save shifted the instant. A date the user
       * did not touch is therefore returned exactly as it arrived; one they did
       * change is sent as the day they picked, as before.
       */
      if (field.kind === "date" && value === before) {
        const stored = record?.[field.name];
        if (typeof stored === "string" && stored !== "") {
          body[field.name] = stored;
          continue;
        }
      }
      body[field.name] = value;
    }
    body.photo = state.photo;
    body.education = rowsPayload(educationRepeater);
    // Rows only exist while "experienced" is chosen; otherwise the stored history is left as it is
    if (experienced) body.exEmployement = rowsPayload(experienceRepeater);
    return body;
  };

  /** Field and repeater-row error keys that belong to a step's sections */
  const stepOwns = (index: number, key: string) => {
    const ids = steps[index].sections;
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
      const firstBad = steps.findIndex((_, index) => Object.keys(found).some((key) => stepOwns(index, key)));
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
      items: visible(fields).map((field) => ({ label: field.label, value: <ReviewValue field={field} value={state.values[field.name]} /> })),
    });
    const rows = (repeater: Repeater) =>
      state[repeater.name].flatMap((row, index) =>
        repeater.fields.map((field) => ({ label: `${field.label} ${index + 1}`, value: row.values[field.name] ?? "" }))
      );
    const sec = (id: string) => sections.find((section) => section.id === id)!;
    return [
      group("Basic details", stepIndex("basic"), sec("basic").fields),
      ...(reviewExtra ? [{ ...reviewExtra, step: stepIndex("basic") }] : []),
      group("Personal details", stepIndex("personal"), sec("personal").fields),
      { title: "Education", step: stepIndex("education"), items: rows(educationRepeater) },
      { title: "Employment experience", step: stepIndex("experience"), items: [...[empExpField].map((field) => ({ label: field.label, value: <ReviewValue field={field} value={state.values[field.name]} /> })), ...(experienced ? rows(experienceRepeater) : [])] },
      group("Salary details", stepIndex("salary"), sec("salary").fields),
      group("Bank details", stepIndex("bank"), sec("bank").fields),
      group("Earnings per month", stepIndex("earnings"), sec("earnings").fields),
      group("Document checklist", stepIndex("checklist"), sec("checklist").fields),
    ].filter((item) => (item.step ?? -1) >= 0 && item.items.length > 0);
  };

  const renderFields = (fields: FieldConfig[]) => (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
      {visible(fields).map((field) => (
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

  const stepId = steps[stepper.index].id;
  const show = (id: string) => steps[stepper.index].sections.includes(id) && sectionShown(id);

  return (
    <StepperForm
      id={USER_FORM_ID}
      formRef={formRef}
      steps={steps}
      stepper={stepper}
      onCancel={onCancel}
      submitting={submitting}
      onSubmit={(event) => {
        event.preventDefault();
        // Enter or Next moves on; only the review step submits
        if (stepper.isLast) void submit();
        else next();
      }}
    >
        {show("photo") && (
          <Section id="photo" heading="Upload Your Passport Size Photo :-">
            <PhotoField id="field-photo" value={state.photo} onValueChange={(photo) => setState((current) => ({ ...current, photo }))} ownerId={record?._id ? String(record._id) : undefined} />
          </Section>
        )}

        {show("basic") && sectionBlock("basic")}
        {steps[stepper.index].sections.includes("basic") && basicExtra}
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
    </StepperForm>
  );
}
