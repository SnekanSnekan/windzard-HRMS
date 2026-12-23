import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { createTask, EMPLOYEE_STATUSES, statusLabel, taskKeys, type TaskInput } from '../../src/api/tasks';
import { ScreenFrame } from '../../src/components/screen-frame';
import { SectionTitle } from '../../src/components/ui';
import { Button, Card, TextField, useToast } from '../../src/ui/components';
import { Tiles } from '../../src/ui/request-parts';

// Add a task (candidate) — the web's employee task form (POST /api/tasks/employee-tasks).
// Required as the web: Candidate Name, Phone, Email and DOB. The task is assigned to the caller.

type Field = 'candidateName' | 'candidatePhone' | 'candidateEmail' | 'dob' | 'candidateAlternatePhone';
type Errors = Partial<Record<Field, string>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^[+\d][\d\s-]{7,}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

const isRealDay = (v: string) => {
  if (!DAY.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v && d.getTime() < Date.now();
};

const STATUS_OPTIONS = EMPLOYEE_STATUSES.map((x) => ({ id: x as string, label: statusLabel(x) }));

export default function NewTaskScreen() {
  const router = useRouter();
  const toast = useToast();
  const qc = useQueryClient();
  const [f, setF] = useState({
    candidateName: '',
    candidatePhone: '',
    candidateEmail: '',
    dob: '',
    candidateAlternatePhone: '',
    candidateLocation: '',
    CurrentOrganisation: '',
    taskStatus: 'Pending' as string,
    remarks: '',
  });
  const [errors, setErrors] = useState<Errors>({});
  const set = (k: keyof typeof f) => (v: string) => {
    setF((x) => ({ ...x, [k]: v }));
    if (k in errors) setErrors((e) => ({ ...e, [k]: undefined }));
  };

  function validate(): Errors {
    const out: Errors = {};
    if (!f.candidateName.trim()) out.candidateName = 'Candidate Name is required';
    if (!f.candidatePhone.trim()) out.candidatePhone = 'Candidate Phone is required';
    else if (!PHONE.test(f.candidatePhone.trim())) out.candidatePhone = 'Enter a valid phone number';
    if (!f.candidateEmail.trim()) out.candidateEmail = 'Candidate Email is required';
    else if (!EMAIL.test(f.candidateEmail.trim())) out.candidateEmail = 'Enter a valid email';
    if (!f.dob.trim()) out.dob = 'Candidate DOB is required';
    else if (!isRealDay(f.dob.trim())) out.dob = 'Use the format YYYY-MM-DD';
    if (f.candidateAlternatePhone.trim() && !PHONE.test(f.candidateAlternatePhone.trim()))
      out.candidateAlternatePhone = 'Enter a valid phone number';
    return out;
  }

  const save = useMutation({
    mutationFn: () => {
      const opt = (v: string) => (v.trim() ? v.trim() : undefined);
      const body: TaskInput = {
        candidateName: f.candidateName.trim(),
        candidatePhone: f.candidatePhone.trim(),
        candidateEmail: f.candidateEmail.trim(),
        dob: f.dob.trim(),
        taskStatus: f.taskStatus,
      };
      const extra = {
        candidateAlternatePhone: opt(f.candidateAlternatePhone),
        candidateLocation: opt(f.candidateLocation),
        CurrentOrganisation: opt(f.CurrentOrganisation),
        remarks: opt(f.remarks),
      };
      for (const [k, v] of Object.entries(extra)) if (v) (body as Record<string, string>)[k] = v;
      return createTask(body);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: taskKeys.all });
      toast('Tasks added successfully');
      router.back();
    },
    onError: (e: Error) => toast(e.message, 'danger'),
  });

  function submit() {
    const found = validate();
    setErrors(found);
    if (!Object.keys(found).length) save.mutate();
  }

  return (
    <ScreenFrame
      title="Add Task"
      subtitle="A candidate assigned to you"
      footer={<Button label="Save" busy={save.isPending} onPress={submit} />}
    >
      <SectionTitle>Candidate</SectionTitle>
      <Card>
        <TextField label="Candidate Name" required value={f.candidateName} onChangeText={set('candidateName')} error={errors.candidateName} maxLength={120} />
        <TextField label="Candidate Phone" required value={f.candidatePhone} onChangeText={set('candidatePhone')} error={errors.candidatePhone} keyboardType="phone-pad" maxLength={20} />
        <TextField
          label="Candidate Alternative Number"
          value={f.candidateAlternatePhone}
          onChangeText={set('candidateAlternatePhone')}
          error={errors.candidateAlternatePhone}
          keyboardType="phone-pad"
          maxLength={20}
        />
        <TextField label="Candidate Email" required value={f.candidateEmail} onChangeText={set('candidateEmail')} error={errors.candidateEmail} keyboardType="email-address" autoCapitalize="none" maxLength={160} />
        <TextField label="Candidate DOB" required value={f.dob} onChangeText={set('dob')} error={errors.dob} hint="YYYY-MM-DD" placeholder="1998-04-12" keyboardType="numbers-and-punctuation" maxLength={10} />
        <TextField label="Candidate Location" value={f.candidateLocation} onChangeText={set('candidateLocation')} maxLength={120} />
        <TextField label="Current Organisation" value={f.CurrentOrganisation} onChangeText={set('CurrentOrganisation')} maxLength={160} />
      </Card>

      <SectionTitle>Status</SectionTitle>
      <Card>
        <Tiles label="Status" options={STATUS_OPTIONS} value={f.taskStatus} onChange={set('taskStatus')} />
        <TextField label="Remarks" value={f.remarks} onChangeText={set('remarks')} multiline maxLength={2000} placeholder="Input your Description Here" />
      </Card>
    </ScreenFrame>
  );
}
