"use client";

import { useEffect, useRef } from "react";
import { useStore } from "@tanstack/react-form";

import { toDateInput } from "@/lib/dates";
import type { FieldConfig, FormValues } from "@/features/resources/types";
import { ReviewList, useStepper, type StepDef } from "@/ui/stepper";
import { FormGrid, FormSection, StepperForm } from "@/ui/stepper-form";
import { ReviewValue } from "@/features/resources/review-value";
import {
  LetterField,
  MirrorInput,
  MirrorSelect,
  UserDetailsStatus,
  dateOrNull,
  refOrUndefined,
  titleChoices,
  useLetterForm,
  validateStep,
  submitFromReview,
  useUserDetails,
  userField,
} from "./form-parts";
import { refId, type Internship } from "./lib";

/*
 * InternshipForm.js (create) and InternshipEditForm.js (edit) as one form.
 * Labels and options verbatim; the two legacy files differ only in the stray
 * "Date" line (create only) and the "Ternate Souls" option label.
 */
const workingFor = (mode: "create" | "edit"): FieldConfig => ({
  name: "workingFor",
  label: "WORKING FOR",
  kind: "select",
  span: 3,
  placeholder: "Select One",
  choices: [
    { value: "null", label: "Select One" },
    { value: "Windzard Technologies Private Limited", label: " Windzard Technologies Private Limited" },
    { value: "Windzard Ecommerce Private Limited", label: " Windzard Ecommerce Private Limited" },
    { value: "Ternate Souls", label: mode === "create" ? " Ternate Souls " : " Ternate Souls" },
  ],
});

const fields = {
  user: { ...userField("user", "User"), required: true },
  completionDate: { name: "completionDate", label: "Completion Date", kind: "date", span: 3 },
  remarks: { name: "remarks", label: "Remarks", kind: "notes", span: 3 },
  department: {
    name: "department",
    label: "Department",
    kind: "select",
    span: 3,
    placeholder: "Select Department",
    options: { endpoint: "/api/departments", value: (doc) => doc._id, label: (doc) => String(doc.name ?? "") },
  },
  institutionName: { name: "institutionName", label: " Institution name", kind: "text", span: 3 },
  // what the joining letter prints; left blank it falls back to the user's
  // Earning Per Month total, which is what the letter used to do on its own
  stipend: {
    name: "stipend",
    label: "Monthly Stipend",
    kind: "amount",
    span: 3,
    hint: "Leave blank to use the intern's Earning Per Month total",
  },
  // was <Input type="number">; a roll number is a code (FFR)
  registerNumber: { name: "registerNumber", label: " Register Number", kind: "code", span: 3 },
  internshipLetterType: {
    name: "internshipLetterType",
    label: "LETTER TYPE ",
    kind: "select",
    required: true,
    placeholder: "SELECT",
    choices: [
      { value: "nil", label: "SELECT" },
      { value: "joining", label: " Joining Letter" },
      { value: "completion", label: " Completion  Letter " },
    ],
  },
  signedBy: userField("signedBy", "Signed By"),
} satisfies Record<string, FieldConfig>;

type Props = {
  record: Internship | null;
  submitting: boolean;
  onSubmit: (body: Record<string, unknown>) => Promise<unknown>;
  onCancel: () => void;
};

const STEPS: StepDef[] = [
  { id: "intern", title: "Intern details" },
  { id: "other", title: "Other details" },
  { id: "review", title: "Review & submit" },
];

export function InternshipForm({ record, submitting, onSubmit, onCancel }: Props) {
  const mode = record ? "edit" : "create";
  const stepper = useStepper(STEPS.length);

  /*
   * A completion letter prints "… from {joinedDate} to {completionDate}", so
   * the date is required as soon as that letter type is chosen — the same rule
   * the Relieved Date has on the employee letter form (ledger #50), and the
   * same rule the API enforces (internshipSchema).
   *
   * Letter Type is on step 2 and Completion Date on step 1, so the submit
   * handler below sends the person back to the field rather than leaving them
   * on the review step with a toast.
   */
  const completionDate = (values: FormValues): FieldConfig => ({
    ...fields.completionDate,
    required: values.internshipLetterType === "completion",
  });

  const editable = (values: FormValues): FieldConfig[] => [
    fields.user,
    completionDate(values),
    fields.remarks,
    workingFor(mode),
    fields.department,
    fields.institutionName,
    fields.registerNumber,
    fields.stipend,
    fields.internshipLetterType,
    fields.signedBy,
  ];

  const form = useLetterForm(
    {
      user: refId(record?.user),
      completionDate: toDateInput(record?.completionDate),
      remarks: record?.remarks ?? "",
      workingFor: record?.workingFor ?? "",
      department: refId(record?.department),
      stipend: String(record?.stipend ?? ""),
      institutionName: record?.institutionName ?? "",
      registerNumber: record?.registerNumber ?? "",
      internshipLetterType: record?.internshipLetterType ?? "",
      signedBy: refId(record?.signedBy),
    },
    editable,
    (values) => {
      const user = details(String(values.user));
      // request body as the legacy form posted it: the antd fields (read-only user copies included) + the picked ids
      return onSubmit({
        titles: user?.titles,
        firstName: user?.firstName,
        lastName: user?.lastName,
        email: user?.email,
        mobileNumber: user?.mobileNumber,
        remarks: values.remarks,
        workingFor: values.workingFor,
        institutionName: values.institutionName,
        registerNumber: values.registerNumber,
        stipend: values.stipend,
        internshipLetterType: values.internshipLetterType,
        user: refOrUndefined(values.user),
        signedBy: refOrUndefined(values.signedBy),
        completionDate: dateOrNull(values.completionDate),
        department: refOrUndefined(values.department),
      });
    }
  );

  const userId = useStore(form.store, (state) => String(state.values.user ?? ""));
  // only the picked employee is fetched, not the whole users list
  const { findUser, details, isLoading: userLoading, isError: userError } = useUserDetails(record?.user, userId);
  const user = details(userId);

  /*
   * legacy `form.setFieldsValue(user)` also copied the user's own WORKING FOR.
   * The details now arrive from the API, so the copy happens when they land
   * rather than inside the click, and only once per pick — otherwise it would
   * overwrite whatever was typed afterwards.
   */
  const copiedFor = useRef<string>("");
  const picked = findUser(userId);
  useEffect(() => {
    if (!userId || copiedFor.current === userId || !picked) return;
    copiedFor.current = userId;
    if (picked.workingFor) form.setFieldValue("workingFor", picked.workingFor);
    // `form` is stable for the life of the component
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, picked]);

  // the picker only records the choice; the copy above follows
  const copyUserDetails = () => {};

  const values = useStore(form.store, (state) => state.values);
  const STEP_FIELDS = [
    ["user", "completionDate", "remarks"],
    ["workingFor", "department", "institutionName", "registerNumber", "stipend", "internshipLetterType", "signedBy"],
  ];
  const next = async () => {
    if (await validateStep(form, STEP_FIELDS[stepper.index])) stepper.next();
  };
  const reviewField = (config: FieldConfig) => ({ label: config.label, value: <ReviewValue field={config} value={values[config.name]} /> });

  return (
    <StepperForm
      steps={STEPS}
      stepper={stepper}
      onCancel={onCancel}
      submitting={submitting}
      onSubmit={(event) => {
        event.preventDefault();
        // Enter or Next moves on; only the review step submits
        if (stepper.isLast) void submitFromReview(form, editable, STEP_FIELDS, stepper.go);
        else void next();
      }}
    >
      {!stepper.isLast && (
        <FormSection id="letter-step">
          <FormGrid>
        {stepper.index === 0 && (
          <>
            {mode === "create" && <p className="text-[13px] text-ink-2 sm:col-span-12">Date</p>}
            <LetterField form={form} field={fields.user} onPicked={copyUserDetails} />

            <UserDetailsStatus loading={userLoading} error={userError} />
            <MirrorSelect name="titles" label="Title" value={user?.titles ?? ""} options={titleChoices} />
            <MirrorInput name="firstName" label="First Name" value={user?.firstName ?? ""} />
            <MirrorInput name="lastName" label="Last Name" value={user?.lastName ?? ""} />
            <MirrorInput name="email" label="Email" value={user?.email ?? ""} />
            <MirrorInput name="mobileNumber" label="Mobile" value={user?.mobileNumber ?? ""} />
            <MirrorInput name="joinedDate" label="Joined Date " kind="date" value={toDateInput(user?.joinedDate)} />
            <LetterField form={form} field={completionDate(values)} />
            <LetterField form={form} field={fields.remarks} />
          </>
        )}

        {stepper.index === 1 && (
          <>
            <div className="flex items-center gap-3 pt-2 sm:col-span-12">
              <h4 className="text-[13px] font-semibold text-ink">Other Details:- </h4>
              <span className="h-px flex-1 bg-line" aria-hidden="true" />
            </div>
            <LetterField form={form} field={workingFor(mode)} />
            <LetterField form={form} field={fields.department} />
            <LetterField form={form} field={fields.institutionName} />
            <LetterField form={form} field={fields.registerNumber} />
            <LetterField form={form} field={fields.stipend} />

            <LetterField form={form} field={fields.internshipLetterType} />
            <LetterField form={form} field={fields.signedBy} />
          </>
        )}
          </FormGrid>
        </FormSection>
      )}
      {stepper.isLast && (
        <ReviewList
          onEdit={stepper.go}
          groups={[
            {
              title: "Intern details",
              step: 0,
              items: [
                reviewField(fields.user),
                { label: "Name", value: [user?.firstName, user?.lastName].filter(Boolean).join(" ") },
                { label: "Email", value: user?.email ?? "" },
                reviewField(fields.completionDate),
                reviewField(fields.remarks),
              ],
            },
            {
              title: "Other details",
              step: 1,
              items: [
                reviewField(workingFor(mode)),
                reviewField(fields.department),
                reviewField(fields.institutionName),
                reviewField(fields.registerNumber),
                reviewField(fields.stipend),
                reviewField(fields.internshipLetterType),
                reviewField(fields.signedBy),
              ],
            },
          ]}
        />
      )}
    </StepperForm>
  );
}
