"use client";

import { useStore } from "@tanstack/react-form";

import { toDateInput } from "@/lib/dates";
import type { FieldConfig, FormValues } from "@/features/resources/types";
import { Button } from "@/ui/button";
import {
  LetterField,
  MirrorInput,
  MirrorSelect,
  dateOrNull,
  refOrUndefined,
  roleChoices,
  titleChoices,
  useLetterForm,
  useUserDetails,
  userField,
} from "./form-parts";
import { refId, refName, type EmployeeLetter } from "./lib";

/* Labels and options verbatim from EmployeeLetterForm.js */
const fields = {
  user: userField("user", "User"),
  letterType: {
    name: "letterType",
    label: "LETTER TYPE ",
    kind: "select",
    placeholder: "SELECT",
    choices: [
      { value: "nil", label: "SELECT" },
      { value: "Offer", label: " Offer Letter" },
      { value: "Relieving", label: " Relieving Letter " },
    ],
  },
  // ledger #50: required only for a Relieving letter (it used to block Offer letters too)
  relievedDate: { name: "relievedDate", label: "Relieved Date", kind: "date", span: 3 },
  reason: { name: "reason", label: " Remarks", kind: "notes", span: 3 },
  signedBy: userField("signedBy", "Signed By"),
} satisfies Record<string, FieldConfig>;

const editable = (values: FormValues): FieldConfig[] => [
  fields.user,
  fields.letterType,
  { ...fields.relievedDate, required: values.letterType === "Relieving" },
  fields.reason,
  fields.signedBy,
];

type Props = {
  record: EmployeeLetter | null;
  submitting: boolean;
  onSubmit: (body: Record<string, unknown>) => Promise<unknown>;
  onCancel: () => void;
};

export function EmployeeLetterForm({ record, submitting, onSubmit, onCancel }: Props) {
  const { details } = useUserDetails(record?.user);

  const form = useLetterForm(
    {
      user: refId(record?.user),
      letterType: record?.letterType ?? "",
      relievedDate: toDateInput(record?.relievedDate),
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
        reason: values.reason,
        user: refOrUndefined(values.user),
        relievedDate: dateOrNull(values.relievedDate),
        signedBy: refOrUndefined(values.signedBy),
      });
    }
  );

  const values = useStore(form.store, (state) => state.values);
  const user = details(String(values.user));
  const relievedRequired = values.letterType === "Relieving";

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
        <p className="text-[13px] text-ink-2 sm:col-span-12">Date</p>
        <LetterField form={form} field={fields.user} />
        <LetterField form={form} field={fields.letterType} />

        <MirrorSelect name="titles" label="Title" value={user?.titles ?? ""} options={titleChoices} />
        <MirrorInput name="firstName" label="First Name" value={user?.firstName ?? ""} />
        <MirrorInput name="lastName" label="Last Name" value={user?.lastName ?? ""} />
        <MirrorInput name="email" label="Email" value={user?.email ?? ""} />
        <MirrorInput name="mobileNumber" label="Mobile" value={user?.mobileNumber ?? ""} />
        <MirrorInput name="workLocation" label="Location" value={refName(user?.workLocation)} />
        <MirrorSelect name="role" label="Role" value={user?.role ?? ""} options={roleChoices} />
        <MirrorInput name="userCode" label="User Code" value={user?.userCode ?? ""} />
        <MirrorInput name="joinedDate" label="Start Date" kind="date" value={toDateInput(user?.joinedDate)} />
        <LetterField form={form} field={{ ...fields.relievedDate, required: relievedRequired }} />
        <LetterField form={form} field={fields.reason} />

        <LetterField form={form} field={fields.signedBy} />
      </div>

      {/* Legacy "Submit" / "Cancel"; Cancel closes instead of reloading (ledger #40) */}
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" loading={submitting}>
          Submit
        </Button>
      </div>
    </form>
  );
}
