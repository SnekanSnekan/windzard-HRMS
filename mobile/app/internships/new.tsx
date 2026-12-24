import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Text } from 'react-native';
import { api } from '../../src/api/client';
import {
  createInternship,
  getInternship,
  internshipKeys,
  LETTER_TYPES,
  updateInternship,
  WORKING_FOR,
  type InternshipInput,
  type InternUser,
} from '../../src/api/internships';
import { DetailRow } from '../../src/components/ui';
import { ScreenFrame } from '../../src/components/screen-frame';
import { canAny } from '../../src/lib/can';
import { formatDate } from '../../src/lib/format';
import { useAccess } from '../../src/lib/session';
import { idOf, toDay } from '../../src/sales/common';
import { SelectField, useOptions } from '../../src/sales/select-field';
import { useColors } from '../../src/theme/theme';
import { type } from '../../src/theme/type';
import { Button, Card, EmptyState, ErrorBox, Skeleton, TextField, useToast } from '../../src/ui/components';
import { DateInput, DatePickerSheet, dayLabel } from '../../src/ui/date-picker-sheet';
import { SectionTitle } from '../../src/components/ui';

// Add / Edit Internship — the web's internship form (src/features/letters/internship-form.tsx),
// its three steps on one screen: User *, Completion Date (required for a completion letter),
// Remarks, WORKING FOR *, Department, Institution name, Register Number, Monthly Stipend,
// LETTER TYPE *, Signed By. The body is the web's, with the picked user's details copied in.
// `?id=` edits.

const JOINED_DATE_MISSING = 'This employee has no Joined Date. Add it on their profile — the letter prints it.';

type Errors = Partial<Record<'user' | 'workingFor' | 'internshipLetterType' | 'completionDate', string>>;
type UserRow = { _id: string; email?: string; firstName?: string; lastName?: string };

const EMPTY = {
  user: '',
  completionDate: '',
  remarks: '',
  workingFor: '',
  department: '',
  institutionName: '',
  registerNumber: '',
  stipend: '',
  internshipLetterType: '',
  signedBy: '',
};

export default function InternshipFormScreen() {
  const c = useColors();
  const router = useRouter();
  const toast = useToast();
  const qc = useQueryClient();
  const access = useAccess();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const editing = Boolean(id);

  const existing = useQuery({ queryKey: internshipKeys.one(id ?? ''), queryFn: () => getInternship(id ?? ''), enabled: editing });
  const users = useOptions<UserRow>('/api/users/allusers', (u) => ({
    id: u._id,
    label: u.email ?? '',
    sub: `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim(),
  }));
  const departments = useOptions<{ _id: string; name?: string }>('/api/departments', (d) => ({ id: d._id, label: d.name ?? '' }));

  const [f, setF] = useState(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [picking, setPicking] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const r = existing.data;
    if (!r || loaded) return;
    setLoaded(true);
    setF({
      user: idOf(r.user),
      completionDate: toDay(r.completionDate),
      remarks: r.remarks ?? '',
      // "null" is what the old "Select One" option stored: not chosen
      workingFor: r.workingFor && r.workingFor !== 'null' ? r.workingFor : '',
      department: idOf(r.department),
      institutionName: r.institutionName ?? '',
      registerNumber: r.registerNumber ?? '',
      stipend: String(r.stipend ?? ''),
      internshipLetterType: r.internshipLetterType === 'nil' ? '' : (r.internshipLetterType ?? ''),
      signedBy: idOf(r.signedBy),
    });
  }, [existing.data, loaded]);

  // only the picked employee is fetched, as on the web
  const picked = useQuery({
    queryKey: ['users', 'one', f.user],
    queryFn: async () => (await api.get<InternUser>(`/api/users/${f.user}`)).data ?? null,
    enabled: Boolean(f.user),
  });
  const user = f.user ? picked.data : null;

  // the web copies the picked user's own WORKING FOR once per pick
  const copiedFor = useRef('');
  useEffect(() => {
    if (!f.user || !user || copiedFor.current === f.user) return;
    const first = copiedFor.current === '' && editing; // keep the stored value when an edit loads
    copiedFor.current = f.user;
    if (!first && user.workingFor && (WORKING_FOR as readonly string[]).includes(user.workingFor)) {
      setF((x) => ({ ...x, workingFor: user.workingFor ?? '' }));
    }
  }, [f.user, user, editing]);

  const joinedMissing = Boolean(f.user) && picked.isSuccess && !user?.joinedDate;

  const set = (k: keyof typeof EMPTY) => (v: string) => {
    setF((x) => ({ ...x, [k]: v }));
    if (k in errors) setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const save = useMutation({
    mutationFn: () => {
      // the request body as the web posts it: the user's details copied in, plus the picked ids
      const body: InternshipInput = {
        titles: user?.titles,
        firstName: user?.firstName,
        lastName: user?.lastName,
        email: user?.email,
        mobileNumber: user?.mobileNumber,
        remarks: f.remarks,
        workingFor: f.workingFor,
        institutionName: f.institutionName,
        registerNumber: f.registerNumber,
        stipend: f.stipend,
        internshipLetterType: f.internshipLetterType,
        user: f.user || undefined,
        signedBy: f.signedBy || undefined,
        completionDate: f.completionDate || null,
        department: f.department || undefined,
      };
      return editing ? updateInternship(id ?? '', body) : createInternship(body);
    },
    onSuccess: (message) => {
      void qc.invalidateQueries({ queryKey: internshipKeys.all });
      toast(message ?? (editing ? 'Internship Update Successfully' : 'Internship created successfully'));
      router.back();
    },
    onError: (e: Error) => toast(e.message, 'danger'),
  });

  function submit() {
    const out: Errors = {};
    if (!f.user) out.user = 'User is required';
    if (!f.workingFor) out.workingFor = 'Working for is required';
    if (!f.internshipLetterType) out.internshipLetterType = 'Letter type is required';
    if (f.internshipLetterType === 'completion' && !f.completionDate) out.completionDate = 'Completion date is required for a completion letter';
    setErrors(out);
    if (Object.keys(out).length || joinedMissing) {
      toast('Please fix the highlighted fields', 'danger');
      return;
    }
    if (f.user && picked.isPending) {
      toast('Loading the employee’s details — try again in a moment', 'info');
      return;
    }
    save.mutate();
  }

  const title = editing ? 'Edit Internship' : 'Add Internship';
  if (!canAny(access, editing ? ['LT-ISS:edit'] : ['LT-ISS:create'])) {
    return (
      <ScreenFrame title={title}>
        <EmptyState title="No access">You don't have permission to do this.</EmptyState>
      </ScreenFrame>
    );
  }
  if (editing && existing.isPending) {
    return (
      <ScreenFrame title={title}>
        <Skeleton height={300} label="Loading internship" />
      </ScreenFrame>
    );
  }
  if (editing && existing.isError) {
    return (
      <ScreenFrame title={title}>
        <ErrorBox message={existing.error.message} onRetry={() => void existing.refetch()} />
      </ScreenFrame>
    );
  }

  return (
    <ScreenFrame title={title} footer={<Button label={editing ? 'Update' : 'Submit'} busy={save.isPending} onPress={submit} />}>
      <SectionTitle>Intern details</SectionTitle>
      <Card>
        <SelectField label="User" required placeholder="Select User" value={f.user} options={users.options} loading={users.loading} onChange={set('user')} error={errors.user} />
        {f.user ? (
          picked.isPending ? (
            <Skeleton height={90} label="Loading employee" />
          ) : picked.isError ? (
            <ErrorBox message={picked.error.message} onRetry={() => void picked.refetch()} />
          ) : (
            <>
              <DetailRow label="Name" value={`${user?.titles ? `${user.titles}. ` : ''}${user?.firstName ?? ''} ${user?.lastName ?? ''}`.trim() || '—'} />
              <DetailRow label="Email" value={user?.email || '—'} />
              <DetailRow label="Mobile" value={user?.mobileNumber || '—'} />
              <DetailRow label="Joined Date" value={user?.joinedDate ? formatDate(user.joinedDate) : '—'} />
              {joinedMissing ? <Text style={[type.meta, { color: c.destructive }]}>{JOINED_DATE_MISSING}</Text> : null}
            </>
          )
        ) : null}
        <DateInput
          label="Completion Date"
          required={f.internshipLetterType === 'completion'}
          value={f.completionDate ? dayLabel(f.completionDate) : ''}
          placeholder="Pick a date"
          error={errors.completionDate}
          onPress={() => setPicking(true)}
        />
        {f.completionDate ? <Button label="Clear completion date" variant="outline" onPress={() => set('completionDate')('')} /> : null}
        <TextField label="Remarks" value={f.remarks} onChangeText={set('remarks')} multiline maxLength={2000} />
      </Card>

      <SectionTitle>Other details</SectionTitle>
      <Card>
        <SelectField
          label="WORKING FOR"
          required
          placeholder="Select One"
          value={f.workingFor}
          options={WORKING_FOR.map((w) => ({ id: w, label: w }))}
          onChange={set('workingFor')}
          error={errors.workingFor}
        />
        <SelectField label="Department" placeholder="Select Department" value={f.department} options={departments.options} loading={departments.loading} clearable onChange={set('department')} />
        <TextField label="Institution name" value={f.institutionName} onChangeText={set('institutionName')} maxLength={200} />
        <TextField label="Register Number" value={f.registerNumber} onChangeText={set('registerNumber')} autoCapitalize="characters" maxLength={60} />
        <TextField
          label="Monthly Stipend"
          value={f.stipend}
          onChangeText={(v) => set('stipend')(v.replace(/[^0-9.]/g, ''))}
          keyboardType="decimal-pad"
          hint="Left empty, the letter prints the employee's monthly earnings."
          maxLength={12}
        />
        <SelectField
          label="LETTER TYPE"
          required
          placeholder="SELECT"
          value={f.internshipLetterType}
          options={LETTER_TYPES.map((t) => ({ id: t.id, label: t.label }))}
          onChange={set('internshipLetterType')}
          error={errors.internshipLetterType}
        />
        <SelectField label="Signed By" placeholder="Select Signed By" value={f.signedBy} options={users.options} loading={users.loading} clearable onChange={set('signedBy')} />
      </Card>

      <DatePickerSheet
        open={picking}
        title="Completion Date"
        value={f.completionDate}
        onPick={(v) => {
          set('completionDate')(v);
          setPicking(false);
        }}
        onClose={() => setPicking(false)}
      />
    </ScreenFrame>
  );
}
