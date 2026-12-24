import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { api } from '../api/client';
import { createLetter, getLetter, letterKeys, updateLetter, type EmployeeLetter } from '../api/letters';
import { ScreenFrame } from '../components/screen-frame';
import { FORM_RECORD, formRecordLoading } from '../lib/query';
import { DetailRow } from '../components/ui';
import { Button, Card, ErrorBox, Skeleton, TextField, useToast } from '../ui/components';
import { DatePickerSheet, DateInput, dayLabel } from '../ui/date-picker-sheet';
import { FormHeading, SelectField, refId, useUserOptions, type Option } from './form-parts';

// "Create Employee Letter" / "Update Employee Letter" (web src/features/letters/employee-letter-form.tsx).
// Labels and options verbatim; Relieved Date is required only for a Relieving letter (web ledger
// #50). The request body is the web's: the picked employee's details copied in, plus the ids.

const LETTER_TYPES: Option[] = [
  { value: 'nil', label: 'SELECT' },
  { value: 'Offer', label: ' Offer Letter' },
  { value: 'Relieving', label: ' Relieving Letter ' },
];

type PickedUser = {
  _id: string;
  titles?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  mobileNumber?: string;
  workLocation?: { name?: string } | string | null;
  role?: string;
  userCode?: string;
  joinedDate?: string;
};

const nameOf = (v: PickedUser['workLocation']) => (v && typeof v === 'object' ? (v.name ?? '') : '');
const dateInput = (v?: string | null) => (v ? v.slice(0, 10) : '');

export function LetterEditor({ id }: { id?: string }) {
  const router = useRouter();
  const toast = useToast();
  const qc = useQueryClient();
  const loaded = useQuery({ queryKey: letterKeys.one(id ?? ''), queryFn: () => getLetter(id ?? ''), enabled: Boolean(id), ...FORM_RECORD });

  return (
    <ScreenFrame title={id ? 'Update Employee Letter' : 'Create Employee Letter'} subtitle="Employee Letters">
      {id && formRecordLoading(loaded) ? (
        <Skeleton height={240} label="Loading employee letter" />
      ) : id && (loaded.isError || !loaded.data) ? (
        <ErrorBox message="Employee letter not found or unable to load it." onRetry={() => void loaded.refetch()} />
      ) : (
        <LetterForm
          key={loaded.data?._id ?? 'new'}
          record={id ? (loaded.data ?? null) : null}
          onSaved={(message) => {
            toast(message ?? (id ? 'Letter updated' : 'Letter created'));
            void qc.invalidateQueries({ queryKey: ['employee-letters'] });
            router.back();
          }}
        />
      )}
    </ScreenFrame>
  );
}

function LetterForm({ record, onSaved }: { record: EmployeeLetter | null; onSaved: (message?: string) => void }) {
  const toast = useToast();
  const users = useUserOptions();
  const [user, setUser] = useState(refId(record?.user));
  const [letterType, setLetterType] = useState(record?.letterType ?? '');
  const [relievedDate, setRelievedDate] = useState(dateInput(record?.relievedDate));
  const [salary, setSalary] = useState(String(record?.salary ?? ''));
  const [reason, setReason] = useState(record?.reason ?? '');
  const [signedBy, setSignedBy] = useState(refId(record?.signedBy));
  const [dateOpen, setDateOpen] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const relievedRequired = letterType === 'Relieving';

  const picked = useQuery({
    queryKey: ['admin', 'user', user],
    queryFn: async () => (await api.get<PickedUser>(`/api/users/${encodeURIComponent(user)}`)).data,
    enabled: Boolean(user),
  });
  const recordUser = record?.user && typeof record.user === 'object' && refId(record.user) === user ? (record.user as PickedUser) : null;
  const u: PickedUser | null = picked.data ?? recordUser;

  const save = useMutation({
    mutationFn: (body: Record<string, unknown>) => (record ? updateLetter(record._id, body) : createLetter(body)),
    onSuccess: (message) => onSaved(message),
    onError: (e: Error) => toast(e.message, 'danger'),
  });

  function submit() {
    const found: Record<string, string> = {};
    if (!user) found.user = 'Required';
    if (!letterType || letterType === 'nil') found.letterType = 'Required';
    if (relievedRequired && !relievedDate) found.relievedDate = 'Required';
    setErrors(found);
    if (Object.keys(found).length) {
      toast('Please fix the highlighted fields', 'danger');
      return;
    }
    save.mutate({
      letterType,
      titles: u?.titles,
      firstName: u?.firstName,
      lastName: u?.lastName,
      email: u?.email,
      mobileNumber: u?.mobileNumber,
      workLocation: nameOf(u?.workLocation) || undefined,
      role: u?.role,
      userCode: u?.userCode,
      joinedDate: u?.joinedDate,
      salary,
      reason,
      user: user || undefined,
      relievedDate: relievedDate || null,
      signedBy: signedBy || undefined,
    });
  }

  return (
    <View style={{ gap: 14 }}>
      <SelectField
        label="User"
        required
        value={user}
        options={users.options}
        placeholder={users.loading ? 'Loading…' : 'Select a User'}
        error={errors.user}
        onChange={(v) => {
          setUser(v);
          setErrors((c) => ({ ...c, user: '' }));
        }}
      />
      <SelectField
        label="LETTER TYPE "
        required
        value={letterType}
        options={LETTER_TYPES}
        placeholder="SELECT"
        error={errors.letterType}
        onChange={(v) => {
          setLetterType(v);
          setErrors((c) => ({ ...c, letterType: '' }));
        }}
      />
      {user ? (
        <Card>
          {picked.isFetching && !u ? <Skeleton height={60} label="Loading employee" /> : null}
          {picked.isError ? <ErrorBox message="Could not load this employee's details." /> : null}
          <DetailRow label="First Name" value={u?.firstName || '—'} />
          <DetailRow label="Last Name" value={u?.lastName || '—'} />
          <DetailRow label="Email" value={u?.email || '—'} />
          <DetailRow label="Mobile" value={u?.mobileNumber || '—'} />
          <DetailRow label="Location" value={nameOf(u?.workLocation) || '—'} />
          <DetailRow label="User Code" value={u?.userCode || '—'} />
          <DetailRow label="Start Date" value={dateInput(u?.joinedDate) || '—'} />
        </Card>
      ) : null}

      <FormHeading>Letter details</FormHeading>
      <DateInput
        label="Relieved Date"
        required={relievedRequired}
        value={relievedDate ? dayLabel(relievedDate) : ''}
        placeholder="Select date"
        error={errors.relievedDate}
        onPress={() => setDateOpen(true)}
      />
      <TextField
        label="Monthly Salary"
        value={salary}
        onChangeText={setSalary}
        keyboardType="decimal-pad"
        hint="Leave blank to use the employee's Earning Per Month total"
      />
      <TextField label="Remarks" value={reason} onChangeText={setReason} multiline />
      <SelectField label="Signed By" value={signedBy} options={users.options} placeholder="Select a User" onChange={setSignedBy} />

      <Button label={record ? 'Update Employee Letter' : 'Create Employee Letter'} busy={save.isPending} onPress={submit} />

      <DatePickerSheet
        open={dateOpen}
        title="Relieved Date"
        value={relievedDate}
        onPick={(v) => {
          setRelievedDate(v);
          setErrors((c) => ({ ...c, relievedDate: '' }));
          setDateOpen(false);
        }}
        onClose={() => setDateOpen(false)}
      />
    </View>
  );
}
