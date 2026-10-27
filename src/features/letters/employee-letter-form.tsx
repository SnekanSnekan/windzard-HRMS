"use client";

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
  roleChoices,
  titleChoices,
  useLetterForm,
  submitFromReview,
  validateStep,
  useUserDetails,
  userField,
} from "./form-parts";
import { refId, refName, type EmployeeLetter } from "./lib";

/* Labels and options verbatim from EmployeeLetterForm.js */
const fields = {
  user: { ...userField("user", "User"), required: true },
  letterType: {
    name: "letterType",
    label: "LETTER TYPE ",
    kind: "select",
    required: true,
    placeholder: "SELECT",
    choices: [
      { value: "nil", label: "SELECT" },
      { value: "Offer", label: " Offer Letter" },
      { value: "Relieving", label: " Relieving Letter " },
    ],
  },
  // ledger #50: required only for a Relieving letter (it used to block Offer letters too)
  relievedDate: { name: "relievedDate", label: "Relieved Date", kind: "date", span: 3 },
  // what the offer letter prints; left blank it falls back to the employee's
  // Earning Per Month total, which is what the letter used to do on its own
  salary: {
    name: "salary",
    label: "Monthly Salary",
    kind: "amount",
    span: 3,
    hint: "Leave blank to use the employee's Earning Per Month total",
  },
  reason: { name: "reason", label: " Remarks", kind: "notes", span: 3 },
  signedBy: userField("signedBy", "Signed By"),
} satisfies Record<string, FieldConfig>;

const editable = (values: FormValues): FieldConfig[] => [
  fields.user,
  fields.letterType,
  { ...fields.relievedDate, required: values.letterType === "Relieving" },
  fields.salary,
  fields.reason,
  fields.signedBy,
];

type Props = {
  record: EmployeeLetter | null;
  submitting: boolean;
  onSubmit: (body: Record<string, unknown>) => Promise<unknown>;
  onCancel: () => void;
};

const STEPS: StepDef[] = [
  { id: "employee", title: "Employee" },
  { id: "letter", title: "Letter details" },
  { id: "review", title: "Review & submit" },
];
const STEP_FIELDS = [["user", "letterType"], ["relievedDate", "salary", "reason", "signedBy"]];

export function EmployeeLetterForm({ record, submitting, onSubmit, onCancel }: Props) {
  const stepper = useStepper(STEPS.length);

  const form = useLetterForm(
    {
      user: refId(record?.user),
      letterType: record?.letterType ?? "",
      relievedDate: toDateInput(record?.relievedDate),
      salary: String(record?.salary ?? ""),
      reason: record?.reason ?? "",
      signedBy: refId(record?.signedBy),
    },
    editable,
    (values) => {
      const user = details(String(values.user));
      // request body as the legacy form posted it: the antd fields (read-only user copies included) + the picked ids
      return onSubmit({
        letterType: values.letterType,
        titles: user?.titles,
        firstName: user?.firstName,
        lastName: user?.lastName,
        email: user?.email,
        mobileNumber: user?.mobileNumber,
        workLocation: refName(user?.workLocation) || undefined,
        role: user?.role,
        userCode: user?.userCode,
        joinedDate: user?.joinedDate,
        salary: values.salary,
        reason: values.reason,
        user: refOrUndefined(values.user),
        relievedDate: dateOrNull(values.relievedDate),
        signedBy: refOrUndefined(values.signedBy),
      });
    }
  );

  const values = useStore(form.store, (state) => state.values);
  // only the picked employee is fetched, not the whole users list
  const { details, isLoading: userLoading, isError: userError } = useUserDetails(record?.user, String(values.user ?? ""));
  const user = details(String(values.user));
  const relievedRequired = values.letterType === "Relieving";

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
            <p className="text-[13px] text-ink-2 sm:col-span-12">Date</p>
            <LetterField form={form} field={fields.user} />
            <LetterField form={form} field={fields.letterType} />

            <UserDetailsStatus loading={userLoading} error={userError} />
            <MirrorSelect name="titles" label="Title" value={user?.titles ?? ""} options={titleChoices} />
            <MirrorInput name="firstName" label="First Name" value={user?.firstName ?? ""} />
            <MirrorInput name="lastName" label="Last Name" value={user?.lastName ?? ""} />
            <MirrorInput name="email" label="Email" value={user?.email ?? ""} />
            <MirrorInput name="mobileNumber" label="Mobile" value={user?.mobileNumber ?? ""} />
            <MirrorInput name="workLocation" label="Location" value={refName(user?.workLocation)} />
            <MirrorSelect name="role" label="Role" value={user?.role ?? ""} options={roleChoices} />
            <MirrorInput name="userCode" label="User Code" value={user?.userCode ?? ""} />
            <MirrorInput name="joinedDate" label="Start Date" kind="date" value={toDateInput(user?.joinedDate)} />
          </>
        )}

        {stepper.index === 1 && (
          <>
            <LetterField form={form} field={{ ...fields.relievedDate, required: relievedRequired }} />
            <LetterField form={form} field={fields.salary} />
            <LetterField form={form} field={fields.reason} />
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
              title: "Employee",
              step: 0,
              items: [
                reviewField(fields.user),
                reviewField(fields.letterType),
                { label: "Name", value: [user?.firstName, user?.lastName].filter(Boolean).join(" ") },
                { label: "Email", value: user?.email ?? "" },
                { label: "User Code", value: user?.userCode ?? "" },
              ],
            },
            {
              title: "Letter details",
              step: 1,
              items: [reviewField(fields.relievedDate), reviewField(fields.salary), reviewField(fields.reason), reviewField(fields.signedBy)],
            },
          ]}
        />
      )}
    </StepperForm>
  );
}
