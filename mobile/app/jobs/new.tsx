import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { createJob, EMPLOYMENT_TYPES, getJob, jobKeys, updateJob, type JobInput } from '../../src/api/jobs';
import { ScreenFrame } from '../../src/components/screen-frame';
import { SectionTitle } from '../../src/components/ui';
import { canAny } from '../../src/lib/can';
import { useAccess } from '../../src/lib/session';
import { idOf, toDay, todayIst } from '../../src/sales/common';
import { SelectField, useOptions } from '../../src/sales/select-field';
import { Button, Card, EmptyState, ErrorBox, Skeleton, TextField, useToast } from '../../src/ui/components';
import { DateInput, DatePickerSheet, dayLabel } from '../../src/ui/date-picker-sheet';
import { Tiles } from '../../src/ui/request-parts';

// Add Job / Edit Job — the web's job form (src/features/jobs/fields.ts): only Job Role is
// required; the deadline cannot be in the past; a closed job stops taking applications.
// `?id=` edits. The job image is web-only for now.

const STATUS_TILES = [
  { id: 'open' as const, label: 'Open' },
  { id: 'closed' as const, label: 'Closed' },
];

export default function JobFormScreen() {
  const router = useRouter();
  const toast = useToast();
  const qc = useQueryClient();
  const access = useAccess();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const editing = Boolean(id);
  const existing = useQuery({ queryKey: jobKeys.one(id ?? ''), queryFn: () => getJob(id ?? ''), enabled: editing });
  const departments = useOptions<{ _id: string; name?: string }>('/api/departments', (d) => ({ id: d._id, label: d.name ?? '' }));

  const [f, setF] = useState({
    role: '',
    department: '',
    employmentType: '',
    experience: '',
    location: '',
    deadline: '',
    status: 'open' as 'open' | 'closed',
    description: '',
    requirements: '',
  });
  const [errors, setErrors] = useState<{ role?: string; deadline?: string }>({});
  const [picking, setPicking] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const j = existing.data;
    if (!j || loaded) return;
    setLoaded(true);
    setF({
      role: j.role ?? '',
      department: idOf(j.department),
      employmentType: j.employmentType ?? '',
      experience: j.experience ?? '',
      location: j.location ?? '',
      deadline: toDay(j.deadline),
      status: j.status === 'closed' ? 'closed' : 'open',
      description: j.description ?? '',
      requirements: j.requirements ?? '',
    });
  }, [existing.data, loaded]);

  const set = (k: keyof typeof f) => (v: string) => {
    setF((x) => ({ ...x, [k]: v }));
    if (k in errors) setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const save = useMutation({
    mutationFn: () => {
      const body: JobInput = {
        role: f.role.trim(),
        department: f.department || null,
        experience: f.experience.trim(),
        location: f.location.trim(),
        deadline: f.deadline || null,
        status: f.status,
        description: f.description,
        requirements: f.requirements,
      };
      if (f.employmentType) body.employmentType = f.employmentType;
      return editing ? updateJob(id ?? '', body) : createJob(body);
    },
    onSuccess: (message) => {
      void qc.invalidateQueries({ queryKey: jobKeys.all });
      toast(message ?? (editing ? 'Job updated successfully' : 'Job created successfully'));
      router.back();
    },
    onError: (e: Error) => toast(e.message, 'danger'),
  });

  function submit() {
    const out: typeof errors = {};
    if (!f.role.trim()) out.role = 'Job role is required';
    // the web's dateRule notPast — an unchanged past deadline on an old job may stay
    if (f.deadline && f.deadline < todayIst() && f.deadline !== toDay(existing.data?.deadline)) out.deadline = 'Date cannot be in the past';
    setErrors(out);
    if (!Object.keys(out).length) save.mutate();
  }

  const title = editing ? 'Edit Job' : 'Add Job';
  if (!canAny(access, [editing ? 'RC-JOB:edit' : 'RC-JOB:create'])) {
    return (
      <ScreenFrame title={title}>
        <EmptyState title="No access">You don't have permission to do this.</EmptyState>
      </ScreenFrame>
    );
  }
  if (editing && existing.isPending) {
    return (
      <ScreenFrame title={title}>
        <Skeleton height={300} label="Loading job" />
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
      <Card>
        <TextField label="Job Role" required value={f.role} onChangeText={set('role')} error={errors.role} placeholder="Software Engineer" maxLength={160} />
        <SelectField label="Department" placeholder="Select a Department" value={f.department} options={departments.options} loading={departments.loading} clearable onChange={set('department')} />
        <SelectField
          label="Employment Type"
          placeholder="Select Employment Type"
          value={f.employmentType}
          options={EMPLOYMENT_TYPES.map((x) => ({ id: x, label: x }))}
          clearable
          onChange={set('employmentType')}
        />
        <TextField label="Experience" value={f.experience} onChangeText={set('experience')} placeholder="2-4 years" maxLength={120} />
        <TextField label="Location" value={f.location} onChangeText={set('location')} placeholder="Chennai" maxLength={160} />
        <DateInput
          label="Application Deadline"
          value={f.deadline ? dayLabel(f.deadline) : ''}
          placeholder="No deadline"
          error={errors.deadline}
          onPress={() => setPicking(true)}
        />
        {f.deadline ? <Button label="Remove deadline" variant="outline" onPress={() => set('deadline')('')} /> : null}
        <Tiles label="Status" options={STATUS_TILES} value={f.status} onChange={(v) => setF((x) => ({ ...x, status: v }))} />
      </Card>

      <SectionTitle>Details</SectionTitle>
      <Card>
        <TextField label="Job Description" value={f.description} onChangeText={set('description')} multiline maxLength={5000} placeholder="What the role involves" />
        <TextField label="Requirements" value={f.requirements} onChangeText={set('requirements')} multiline maxLength={5000} placeholder="Skills and qualifications you expect" />
      </Card>

      <DatePickerSheet
        open={picking}
        title="Application Deadline"
        value={f.deadline}
        min={todayIst()}
        onPick={(v) => {
          set('deadline')(v);
          setPicking(false);
        }}
        onClose={() => setPicking(false)}
      />
    </ScreenFrame>
  );
}
