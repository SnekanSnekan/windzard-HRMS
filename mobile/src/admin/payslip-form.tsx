import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { api } from '../api/client';
import { createPayslip, payslipKeys, updatePayslip, type Payslip } from '../api/payslips';
import { ScreenFrame } from '../components/screen-frame';
import { FORM_RECORD, formRecordLoading } from '../lib/query';
import { Button, ErrorBox, Skeleton, TextField, useToast } from '../ui/components';
import { DatePickerSheet, DateInput, monthLabel } from '../ui/date-picker-sheet';
import { FormHeading, ReadOnlyField, SelectField, numberError, refId, useUserOptions, type Option } from './form-parts';

// "Create Payslip" / "Update Payslip" (web src/features/payslips/payslip-form.tsx). Same fields,
// labels, option texts and section headings; the web's four steps are one scrolling form here.
// Picking a user fills every box from GET /api/users/[id]; each stays editable. The salary maths
// is the web's, kept exactly (its ledger #11):
//   total earnings = HRA + basic + conveyance + telephone + other allowance + stipend,
//     create reads HRA from `user.user.hra` and edit from `user.hra`; telephone from `user.telephone`
//   total deductions = loss of pay + ESI + PF + TDS + other deductions
//   net earnings = total earnings − total deductions

type Kind = 'text' | 'number';
type FieldDef = { name: string; label: string; kind?: Kind; choices?: Option[] };

const titleChoices: Option[] = [
  { value: 'null', label: 'Select One' },
  { value: 'mr', label: ' Mr' },
  { value: 'mrs', label: ' Mrs' },
  { value: 'miss', label: ' Miss' },
  { value: 'ms', label: ' Ms' },
];
const roleChoices: Option[] = [
  { value: 'null', label: 'Select One' },
  { value: 'owner', label: ' Owner' },
  { value: 'manager', label: ' Manager' },
  { value: 'employee', label: ' Employee' },
];
const shiftChoices: Option[] = [
  { value: 'null', label: 'Select One' },
  { value: 'day', label: ' Day' },
  { value: 'night', label: ' Night' },
];

const basicFields: FieldDef[] = [
  { name: 'titles', label: 'Title', choices: titleChoices },
  { name: 'firstName', label: 'First Name' },
  { name: 'lastName', label: 'Last Name' },
  { name: 'email', label: 'Email' },
  { name: 'mobileNumber', label: 'Mobile' },
  { name: 'altMobileNumber', label: 'Alternate Mobile' },
  { name: 'location', label: 'Location' },
  { name: 'role', label: 'Designation', choices: roleChoices },
  { name: 'joinedDate', label: 'Joined Date' },
  { name: 'relievedDate', label: 'Relieved Date ' },
  { name: 'relievedReason', label: 'Relieved Reason' },
  { name: 'shift', label: 'Shift', choices: shiftChoices },
];
const bankFields: FieldDef[] = [
  { name: 'bankName', label: 'Bank name' },
  { name: 'accountHolderName', label: 'Acount Holder Name' },
  { name: 'accountNumber', label: 'Account Number' },
  { name: 'ifscCode', label: 'IFSC Code' },
  { name: 'esiNumber', label: 'ESI Number' },
  { name: 'pfNumber', label: 'PF Number' },
  { name: 'aadhar', label: 'AAdhar Number' },
  { name: 'panNumber', label: 'PAN Number' },
  { name: 'esiPercentage', label: 'ESI Percentage', kind: 'number' },
  { name: 'pfPercentage', label: 'PF Percentage', kind: 'number' },
  { name: 'tdsPercentage', label: 'TDS Percentage', kind: 'number' },
  { name: 'lopPerDay', label: 'LOP Per Day', kind: 'number' },
];
const otherFields: FieldDef[] = [
  { name: 'lossOfPayDays', label: 'Loss Of Pay Days', kind: 'number' },
  { name: 'basicSalary', label: 'Basics', kind: 'number' },
  { name: 'hra', label: 'HRA', kind: 'number' },
  { name: 'conveyance', label: 'Conveyance', kind: 'number' },
  { name: 'telephoneAllowance', label: 'Telephone', kind: 'number' },
  { name: 'otherAllowance', label: 'Other Allowance', kind: 'number' },
  { name: 'stipend', label: 'Stipend', kind: 'number' },
  { name: 'lossOfPay', label: 'Loss Of Pay', kind: 'number' },
  { name: 'pf', label: 'PF Calculation', kind: 'number' },
  { name: 'esi', label: 'ESI Calculation', kind: 'number' },
  { name: 'tds', label: 'TDS Calculation', kind: 'number' },
  { name: 'otherDeductions', label: 'Other Deductions ', kind: 'number' },
];
const allFields = [...basicFields, ...bankFields, ...otherFields];
const NUMERIC_FIELDS = allFields.filter((f) => f.kind === 'number').map((f) => f.name);

type Values = Record<string, string>;
type Amount = number | string | null | undefined;
type PickedUser = Record<string, unknown> & { user?: Record<string, unknown> };

const asText = (v: unknown) => (v == null || typeof v === 'object' ? '' : String(v));

function initialValues(record: Payslip | null): Values {
  const user = (record?.user && typeof record.user === 'object' ? record.user : {}) as Record<string, unknown>;
  const stored = (record ?? {}) as Record<string, unknown>;
  return Object.fromEntries(
    allFields.map((f) => {
      const own = stored[f.name];
      return [f.name, asText(own === undefined || own === null || own === '' ? user[f.name] : own)];
    }),
  );
}

function totalEarningsOf(u: PickedUser | undefined, mode: 'create' | 'edit') {
  const hra = mode === 'create' ? u?.user?.hra : u?.hra;
  return (
    (Number(hra) || 0) +
    (Number(u?.basicSalary) || 0) +
    (Number(u?.conveyance) || 0) +
    (Number(u?.telephone) || 0) +
    (Number(u?.otherAllowance) || 0) +
    (Number(u?.stipend) || 0)
  );
}

const totalDeductionsOf = (v: Values) => +Number(v.lossOfPay) + Number(v.esi) + Number(v.pf) + Number(v.tds) + Number(v.otherDeductions);

export function PayslipEditor({ id }: { id?: string }) {
  const router = useRouter();
  const toast = useToast();
  const qc = useQueryClient();
  const edit = Boolean(id);
  const loaded = useQuery({
    queryKey: payslipKeys.one(id ?? ''),
    queryFn: async () => (await api.get<Payslip>(`/api/payslips/${encodeURIComponent(id ?? '')}`)).data,
    enabled: edit,
    ...FORM_RECORD,
  });

  return (
    <ScreenFrame title={edit ? 'Update Payslip' : 'Create Payslip'} subtitle="Payslips">
      {edit && formRecordLoading(loaded) ? (
        <Skeleton height={240} label="Loading payslip" />
      ) : edit && (loaded.isError || !loaded.data) ? (
        <ErrorBox message={loaded.error?.message ?? 'Payslip not found.'} onRetry={() => void loaded.refetch()} />
      ) : (
        <PayslipForm
          key={loaded.data?._id ?? 'new'}
          record={edit ? (loaded.data ?? null) : null}
          onSaved={(message) => {
            toast(message ?? (edit ? 'Payslip updated' : 'Payslip created'));
            void qc.invalidateQueries({ queryKey: payslipKeys.all });
            router.back();
          }}
        />
      )}
    </ScreenFrame>
  );
}

function PayslipForm({ record, onSaved }: { record: Payslip | null; onSaved: (message?: string) => void }) {
  const toast = useToast();
  const mode = record ? 'edit' : 'create';
  const users = useUserOptions();
  const [values, setValues] = useState<Values>(() => initialValues(record));
  const [initial] = useState<Values>(() => initialValues(record));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [payslipDate, setPayslipDate] = useState(() => (record?.payslipDateAndTime ? record.payslipDateAndTime.slice(0, 7) : ''));
  const [monthOpen, setMonthOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState(() => refId(record?.user));
  const [totalEarnings, setTotalEarnings] = useState<Amount>(() => (record ? record.totalEarnings : 0));
  const [totalDeductions, setTotalDeductions] = useState<Amount>(() => record?.totalDeductions);
  const [netEarnings, setNetEarnings] = useState<Amount>(() => record?.netEarnings);

  const picked = useQuery({
    queryKey: ['admin', 'user', selectedUser],
    queryFn: async () => (await api.get<PickedUser>(`/api/users/${encodeURIComponent(selectedUser)}`)).data,
    enabled: Boolean(selectedUser),
  });

  // fill the boxes once per pick, as the web does, so later typing is never overwritten
  const filledFor = useRef<string>(refId(record?.user));
  useEffect(() => {
    const u = picked.data;
    if (!selectedUser || !u || filledFor.current === selectedUser) return;
    filledFor.current = selectedUser;
    setValues((cur) => {
      const next = { ...cur };
      for (const f of allFields) if (u[f.name] !== undefined) next[f.name] = asText(u[f.name]);
      return next;
    });
    const earnings = totalEarningsOf(u, mode);
    setTotalEarnings(earnings);
    setNetEarnings((cur) => (totalDeductions != null && totalDeductions !== '' ? earnings - Number(totalDeductions) : cur));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedUser, picked.data]);

  const change = (name: string, value: string) => {
    setErrors((cur) => (cur[name] ? { ...cur, [name]: '' } : cur));
    const next = { ...values, [name]: value };
    setValues(next);
    const d = totalDeductionsOf(next);
    setTotalDeductions(d);
    setNetEarnings(Number(totalEarnings) - d);
  };

  const save = useMutation({
    mutationFn: (body: Record<string, unknown>) => (record ? updatePayslip(record._id, body) : createPayslip(body)),
    onSuccess: (message) => onSaved(message),
    onError: (e: Error) => toast(e.message, 'danger'),
  });

  function submit() {
    const found: Record<string, string> = {};
    if (!payslipDate) found.payslipDate = 'Required';
    if (!selectedUser) found.user = 'Select a user';
    for (const name of NUMERIC_FIELDS) {
      const m = numberError(values[name] ?? '', initial[name] ?? '');
      if (m) found[name] = m;
    }
    setErrors(found);
    if (Object.keys(found).length) {
      toast('Please fix the highlighted fields', 'danger');
      return;
    }
    save.mutate({
      ...values,
      user: selectedUser || undefined,
      payslipDateAndTime: payslipDate,
      totalEarnings,
      totalDeductions,
      netEarnings,
    });
  }

  const field = (f: FieldDef) =>
    f.choices ? (
      <SelectField key={f.name} label={f.label} value={values[f.name] ?? ''} options={f.choices} placeholder="" onChange={(v) => change(f.name, v)} />
    ) : (
      <TextField
        key={f.name}
        label={f.label.trim()}
        value={values[f.name] ?? ''}
        onChangeText={(v) => change(f.name, v)}
        error={errors[f.name] || undefined}
        {...(f.kind === 'number' ? { keyboardType: 'decimal-pad' as const } : {})}
      />
    );

  const text = (v: Amount) => (v == null ? '' : String(v));

  return (
    <View style={{ gap: 14 }}>
      <DateInput
        label="Date"
        required
        value={payslipDate ? monthLabel(payslipDate) : ''}
        placeholder="Select month"
        error={errors.payslipDate}
        onPress={() => setMonthOpen(true)}
      />
      <SelectField
        label="User"
        required
        value={selectedUser}
        options={users.options}
        placeholder={users.loading ? 'Loading…' : picked.isFetching ? 'Loading employee…' : 'Select a User'}
        error={errors.user ?? (picked.isError ? "Could not load this employee's details." : undefined)}
        onChange={(v) => {
          setErrors((cur) => ({ ...cur, user: '' }));
          setSelectedUser(v);
        }}
      />
      {basicFields.map(field)}

      <FormHeading>Bank And Professional Details :-</FormHeading>
      {bankFields.map(field)}

      <FormHeading>Other Details :-</FormHeading>
      {otherFields.map(field)}
      <ReadOnlyField label="Total Earnings" value={text(totalEarnings)} />
      <ReadOnlyField label="Total Deductions" value={text(totalDeductions)} />
      <ReadOnlyField label="Net Earnings" value={text(netEarnings)} />

      <Button label={record ? 'Update Payslip' : 'Create Payslip'} busy={save.isPending} onPress={submit} />

      <DatePickerSheet
        open={monthOpen}
        title="Payslip month"
        mode="month"
        value={payslipDate}
        onPick={(v) => {
          setPayslipDate(v);
          setErrors((cur) => ({ ...cur, payslipDate: '' }));
          setMonthOpen(false);
        }}
        onClose={() => setMonthOpen(false)}
      />
    </View>
  );
}
