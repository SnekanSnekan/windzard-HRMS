"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";

import type { FieldKind } from "@/fields/kinds";
import { useResourceDoc, useResourceList } from "@/features/resources/use-resource";
import { ReviewList, StepperFooter, StepperNav, useStepper, type StepDef } from "@/ui/stepper";
import { FieldShell, Select, TextInput, type SelectOption } from "@/ui/form-controls";
import { refId, toMonthInput } from "./format";
import type { Payslip, PayslipUser } from "./types";

/*
 * "Create Payslip" / "Update Payslip" (legacy PayslipForm.js). Labels, option
 * texts and section headings are carried byte-for-byte (ICPR). The profile and
 * salary fields are read-only copies of the picked user; eight fields are typed
 * by hand. The salary maths is kept exactly (ledger #11, needs HR sign-off to fix):
 *   total earnings = HRA + basic + conveyance + telephone + other allowance + stipend,
 *     where create reads HRA from `user.user.hra` (always 0) and edit reads `user.hra`,
 *     and telephone is read from `user.telephone` (always 0; the field is telephoneAllowance)
 *   total deductions = loss of pay + ESI + PF + TDS + other deductions
 *   net earnings = total earnings − total deductions
 * The earnings parts are posted but the Payslip schema drops them (ledger #12, kept).
 */

type FieldDef = { name: string; label: string; kind: FieldKind; choices?: SelectOption[] };

const titleChoices: SelectOption[] = [
  { value: "null", label: "Select One" },
  { value: "mr", label: " Mr" },
  { value: "mrs", label: " Mrs" },
  { value: "miss", label: " Miss" },
  { value: "ms", label: " Ms" },
];
const roleChoices: SelectOption[] = [
  { value: "null", label: "Select One" },
  { value: "owner", label: " Owner" },
  { value: "manager", label: " Manager" },
  { value: "employee", label: " Employee" },
];
const shiftChoices: SelectOption[] = [
  { value: "null", label: "Select One" },
  { value: "day", label: " Day" },
  { value: "night", label: " Night" },
];

/** Basic details (read-only, from the picked user) */
const basicFields: FieldDef[] = [
  { name: "titles", label: "Title", kind: "select", choices: titleChoices },
  { name: "firstName", label: "First Name", kind: "name" },
  { name: "lastName", label: "Last Name", kind: "name" },
  { name: "email", label: "Email", kind: "email" },
  { name: "mobileNumber", label: "Mobile", kind: "phone" },
  { name: "altMobileNumber", label: "Alternate Mobile", kind: "phone" },
  { name: "location", label: "Location", kind: "text" },
  { name: "role", label: "Designation", kind: "select", choices: roleChoices },
  { name: "joinedDate", label: "Joined Date", kind: "text" },
  { name: "relievedDate", label: "Relieved Date ", kind: "text" },
  { name: "relievedReason", label: "Relieved Reason", kind: "text" },
  { name: "shift", label: "Shift", kind: "select", choices: shiftChoices },
];

/** "Bank And Professional Details :-" (read-only) */
const bankFields: FieldDef[] = [
  { name: "bankName", label: "Bank name", kind: "name" },
  { name: "accountHolderName", label: "Acount Holder Name", kind: "name" },
  { name: "accountNumber", label: "Account Number", kind: "account-number" },
  { name: "ifscCode", label: "IFSC Code", kind: "ifsc" },
  { name: "esiNumber", label: "ESI Number", kind: "code" },
  { name: "pfNumber", label: "PF Number", kind: "code" },
  { name: "aadhar", label: "AAdhar Number", kind: "aadhaar" },
  { name: "panNumber", label: "PAN Number", kind: "pan" },
  { name: "esiPercentage", label: "ESI Percentage", kind: "percent" },
  { name: "pfPercentage", label: "PF Percentage", kind: "percent" },
  { name: "tdsPercentage", label: "TDS Percentage", kind: "percent" },
  { name: "lopPerDay", label: "LOP Per Day", kind: "amount" },
];

/** "Other Details :-": the salary parts are read-only, the rest are typed */
const otherFields: Array<FieldDef & { editable?: boolean }> = [
  { name: "lossOfPayDays", label: "Loss Of Pay Days", kind: "integer", editable: true },
  { name: "basicSalary", label: "Basics", kind: "amount" },
  { name: "hra", label: "HRA", kind: "amount" },
  { name: "conveyance", label: "Conveyance", kind: "amount" },
  { name: "telephoneAllowance", label: "Telephone", kind: "amount" },
  { name: "otherAllowance", label: "Other Allowance", kind: "amount" },
  { name: "stipend", label: "Stipend", kind: "amount" },
  { name: "lossOfPay", label: "Loss Of Pay", kind: "amount", editable: true },
  { name: "pf", label: "PF Calculation", kind: "amount", editable: true },
  { name: "esi", label: "ESI Calculation", kind: "amount", editable: true },
  { name: "tds", label: "TDS Calculation", kind: "amount", editable: true },
  { name: "otherDeductions", label: "Other Deductions ", kind: "amount", editable: true },
];

const allFields = [...basicFields, ...bankFields, ...otherFields];
type Values = Record<string, string>;
type Amount = number | string | null | undefined;

const asText = (value: unknown) => (value == null || typeof value === "object" ? "" : String(value));

/** Legacy initialValues: the payslip's own fields, then the populated user's fields on top. */
function initialValues(record: Payslip | null): Values {
  const user = (record?.user ?? {}) as Record<string, unknown>;
  const own = new Set(["lossOfPayDays", "lossOfPay", "pf", "esi", "tds", "otherDeductions"]);
  return Object.fromEntries(
    allFields.map((field) => [field.name, asText(own.has(field.name) ? record?.[field.name] : user[field.name])])
  );
}

/** PayslipForm.js:157 (create) and PaySlipEditForm.js:116 (edit), verbatim maths. */
function totalEarningsOf(user: PayslipUser | undefined, mode: "create" | "edit") {
  const u = user as (Record<string, unknown> & { user?: Record<string, unknown> }) | undefined;
  const hra = mode === "create" ? u?.user?.hra : u?.hra;
  return (
    (Number(hra) || 0) +
    (Number(u?.basicSalary) || 0) +
    (Number(u?.conveyance) || 0) +
    (Number(u?.telephone) || 0) +
    (Number(u?.otherAllowance) || 0) +
    (Number(u?.stipend) || 0)
  );
}

/** PayslipForm.js:185, verbatim (an empty box counts as 0). */
const totalDeductionsOf = (v: Values) =>
  +Number(v.lossOfPay) + Number(v.esi) + Number(v.pf) + Number(v.tds) + Number(v.otherDeductions);

type PayslipFormProps = {
  record: Payslip | null;
  submitting: boolean;
  onSubmit: (body: Record<string, unknown>) => Promise<unknown>;
  onCancel: () => void;
};

const STEPS: StepDef[] = [
  { id: "employee", title: "Employee" },
  { id: "bank", title: "Bank & professional" },
  { id: "pay", title: "Salary & deductions" },
  { id: "review", title: "Review & submit" },
];

export function PayslipForm({ record, submitting, onSubmit, onCancel }: PayslipFormProps) {
  const stepper = useStepper(STEPS.length);
  const mode = record ? "edit" : "create";
  /*
   * The dropdown needs every user, but only two of their fields; the picked
   * employee's full record (designation, PAN, bank, salary parts) is then
   * fetched on its own. This used to pull every column of every user.
   */
  const { data: users = [], isLoading: usersLoading } = useResourceList<PayslipUser>(
    "/api/users/allusers?fields=_id,email"
  );

  const [values, setValues] = useState<Values>(() => initialValues(record));
  const [payslipDate, setPayslipDate] = useState(() => toMonthInput(record?.payslipDateAndTime));
  const [selectedUser, setSelectedUser] = useState(() => refId(record?.user));
  const [totalEarnings, setTotalEarnings] = useState<Amount>(() => (record ? record.totalEarnings : 0));
  const [totalDeductions, setTotalDeductions] = useState<Amount>(() => record?.totalDeductions);
  const [netEarnings, setNetEarnings] = useState<Amount>(() => record?.netEarnings);
  const [dateError, setDateError] = useState<string>();
  const [userError, setUserError] = useState<string>();

  const userOptions = users.map((user) => ({ value: user._id, label: user.email ?? "" }));

  const { data: picked, isLoading: pickedLoading, isError: pickedError } = useResourceDoc<PayslipUser>(
    "/api/users",
    selectedUser || undefined
  );

  /*
   * The picked employee's details arrive from the API, so the fields are filled
   * when they land instead of inside the click. It runs once per pick, or
   * anything typed afterwards would be overwritten on the next render.
   */
  const filledFor = useRef<string>(refId(record?.user));
  useEffect(() => {
    if (!selectedUser || !picked || filledFor.current === selectedUser) return;
    filledFor.current = selectedUser;
    // like form.setFieldsValue(user): only the keys the user has are replaced
    setValues((current) => {
      const next = { ...current };
      for (const field of allFields) if (picked[field.name] !== undefined) next[field.name] = asText(picked[field.name]);
      return next;
    });
    const earnings = totalEarningsOf(picked, mode);
    setTotalEarnings(earnings);
    // net follows the new earnings once deductions exist (legacy left it stale)
    setNetEarnings((current) =>
      totalDeductions != null && totalDeductions !== "" ? earnings - Number(totalDeductions) : current
    );
    // `mode` and `totalDeductions` are read, not watched: refilling on a deduction edit would undo it
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedUser, picked]);

  const pickUser = (userId: string) => setSelectedUser(userId);

  const change = (name: string, value: string) => {
    const next = { ...values, [name]: value };
    setValues(next);
    const deductions = totalDeductionsOf(next);
    setTotalDeductions(deductions);
    setNetEarnings(Number(totalEarnings) - deductions);
  };

  /** The month and the user are the only inputs that must be filled; both live on the first step */
  const checkEmployee = () => {
    if (!payslipDate) setDateError("Required");
    if (!selectedUser) setUserError("Select a user");
    const ok = Boolean(payslipDate && selectedUser);
    if (!ok) toast.error("Please fix the highlighted fields");
    return ok;
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    // Enter or Next moves on; only the review step submits
    if (!stepper.isLast) {
      if (stepper.index === 0 && !checkEmployee()) return;
      return stepper.next();
    }
    if (!checkEmployee()) return stepper.go(0);
    await onSubmit({
      ...values,
      ...(record ? { _id: record._id } : {}),
      user: selectedUser || undefined,
      payslipDateAndTime: payslipDate,
      totalEarnings,
      totalDeductions,
      netEarnings,
    });
  };

  const renderField = (field: FieldDef & { editable?: boolean }) => {
    const id = `payslip-${field.name}`;
    return (
      <FieldShell key={field.name} id={id} label={field.label} className="sm:col-span-6 lg:col-span-3">
        {field.choices ? (
          <Select id={id} value={values[field.name]} onValueChange={() => undefined} options={field.choices} placeholder="" disabled />
        ) : (
          <TextInput
            id={id}
            kind={field.kind}
            value={values[field.name]}
            onValueChange={(value) => change(field.name, value)}
            disabled={!field.editable}
          />
        )}
      </FieldShell>
    );
  };

  const total = (id: string, label: string, value: Amount) => (
    <FieldShell id={id} label={label} className="sm:col-span-6 lg:col-span-3">
      <TextInput id={id} kind="amount" value={value == null ? "" : String(value)} onValueChange={() => undefined} disabled />
    </FieldShell>
  );

  const heading = (text: string) => (
    <h4 className="border-b border-line pb-2 text-[13px] font-semibold text-ink sm:col-span-12">{text}</h4>
  );

  const text = (name: string) => values[name] ?? "";
  const labelOf = (field: FieldDef) => field.choices?.find((choice) => choice.value === text(field.name))?.label ?? text(field.name);
  const reviewItems = (fields: FieldDef[]) => fields.map((field) => ({ label: field.label, value: labelOf(field).trim() }));

  return (
    
<form
  noValidate
  onSubmit={submit}
  className="grid w-full min-w-0 grid-cols-1 items-start gap-6 lg:grid-cols-[250px_minmax(0,1fr)]"
>

      
<StepperNav
  steps={STEPS}
  stepper={stepper}
  className="!w-full min-w-0 lg:sticky lg:top-6"
/>

       <div className="flex min-w-0 flex-col gap-5 rounded-2xl border border-line bg-surface p-4 sm:p-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
        {stepper.index === 0 && (
          <>
            <FieldShell
              id="payslipDate"
              label="Date"
              required
              error={dateError}
              hint={`Selected Date : ${payslipDate}`}
              className="sm:col-span-6"
            >
              <TextInput
                id="payslipDate"
                kind="month"
                name="payslipDate"
                value={payslipDate}
                onValueChange={(value) => {
                  setPayslipDate(value);
                  setDateError(undefined);
                }}
                invalid={Boolean(dateError)}
              />
            </FieldShell>
            <FieldShell
              id="payslip-user"
              label="User"
              required
              error={userError ?? (pickedError ? "Could not load this employee's details." : undefined)}
              className="sm:col-span-6"
            >
              <Select
                id="payslip-user"
                value={selectedUser}
                onValueChange={(value) => {
                  setUserError(undefined);
                  pickUser(value);
                }}
                invalid={Boolean(userError)}
                options={userOptions}
                placeholder={usersLoading ? "Loading…" : pickedLoading ? "Loading employee…" : "Select a User"}
              />
            </FieldShell>

            {basicFields.map(renderField)}
          </>
        )}

        {stepper.index === 1 && (
          <>
            {heading("Bank And Professional Details :-")}
            {bankFields.map(renderField)}
          </>
        )}

        {stepper.index === 2 && (
          <>
            {heading("Other Details :-")}
            {otherFields.map(renderField)}
            {total("payslip-totalEarnings", "Total Earnings", totalEarnings)}
            {total("payslip-totalDeductions", "Total Deductions", totalDeductions)}
            {total("payslip-netEarnings", "Net Earnings", netEarnings)}
          </>
        )}

        {stepper.isLast && (
          <div className="sm:col-span-12">
            <ReviewList
              onEdit={stepper.go}
              groups={[
                {
                  title: "Employee",
                  step: 0,
                  items: [
                    { label: "Date", value: payslipDate },
                    { label: "User", value: userOptions.find((option) => option.value === selectedUser)?.label ?? "" },
                    ...reviewItems(basicFields),
                  ],
                },
                { title: "Bank and professional details", step: 1, items: reviewItems(bankFields) },
                {
                  title: "Salary and deductions",
                  step: 2,
                  items: [
                    ...reviewItems(otherFields),
                    { label: "Total Earnings", value: totalEarnings == null ? "" : String(totalEarnings) },
                    { label: "Total Deductions", value: totalDeductions == null ? "" : String(totalDeductions) },
                    { label: "Net Earnings", value: netEarnings == null ? "" : String(netEarnings) },
                  ],
                },
              ]}
            />
          </div>
        )}
      </div>
      <StepperFooter
        stepper={stepper}
        onCancel={onCancel}
        submitting={submitting}
        className="mt-auto "
      />
     </div>
      {/* Legacy "Submit" and "Cancel"; Cancel closes instead of reloading (ledger #40) */}
      
    </form>
  );
}
