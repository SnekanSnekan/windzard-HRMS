import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { api } from '../api/client';
import { ADMIN_STATUSES, EMPLOYEE_STATUSES, getTask, taskKeys, type Task } from '../api/tasks';
import { ScreenFrame } from '../components/screen-frame';
import { FORM_RECORD, formRecordLoading } from '../lib/query';
import { canAny } from '../lib/can';
import { useAccess, useUser } from '../lib/session';
import { clientsConfig, experiencesConfig, taskStatusConfig } from '../master/configs';
import { useQuickAdd, type QuickAdd } from '../master/quick-add';
import { Button, ErrorBox, Skeleton, TextField, useToast } from '../ui/components';
import { DatePickerSheet, DateInput, dayLabel } from '../ui/date-picker-sheet';
import { FormHeading, SelectField, refId, useListOptions, useUserOptions, type Option } from './form-parts';

// "Update Task" (web /tasks/[id]/edit, src/features/tasks/components/task-form.tsx in edit mode).
// The same fields, labels and option lists; the status-dependent fields appear for the same
// statuses. Like the web, only changed fields are sent, then a status-history entry is recorded.
// Reassigning (Assigned To) is TK-TSK:edit.

const NBSP = '\u00a0';
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
// no "Nil" entries in the form's lists: leaving a box empty already saves nothing
const ctcChoices = (plusLabel: string): Option[] => [
  { value: 'fresher', label: 'Fresher' },
  ...range(1, 30).map((n) => ({ value: String(n), label: n === 1 ? '1 Lakh' : `${n} Lakhs` })),
  { value: 'thirtyLakhsPlus', label: plusLabel },
];
const TOTAL_YEARS: Option[] = [
  { value: 'fresher', label: 'Fresher' },
  ...range(1, 20).map((n) => ({ value: String(n), label: n === 1 ? '1 Year' : `${n} Years` })),
  { value: 'twentyAbove', label: '20 Years Plus' },
];
const EDIT_SOURCES: Option[] = [
  { value: 'hirect', label: 'Hirect' },
  { value: 'quiker', label: 'Quiker' },
  { value: 'expertai', label: 'Expertai' },
  { value: 'nakuri', label: 'Nakuri' },
  { value: 'screenshot', label: 'Screenshot' },
  { value: 'direct_resumes', label: 'Direct Resumes' },
  { value: 'referral', label: 'Referral' },
  { value: 'telegram', label: 'Telegram' },
  { value: 'social_media', label: 'Social Media' },
  { value: 'linkedin', label: 'Linkedin' },
  { value: 'phifer_database', label: 'Phifer Database' },
  { value: 'apna_job_portal', label: 'Apna Job Portal' },
  { value: 'workindia', label: 'Work India' },
  { value: 'foundit', label: 'Foundit' },
  { value: 'internshala', label: 'Internshala' },
  { value: 'indeed', label: 'Indeed' },
  { value: 'others', label: 'Others (Specify)' },
];
const WORKING_STATUS: Option[] = [
  { value: 'fresher', label: 'Fresher' },
  { value: 'working', label: 'Working' },
  { value: 'noticePeriod', label: 'Notice Period' },
  { value: 'relived', label: 'Relieved' },
  { value: 'noJob', label: 'No Job' },
  { value: 'pending', label: 'Pending' },
];

/* web constants.ts statusShows */
const shows = {
  followups: (s: string) =>
    ['followup', 'FOLLOWUP', 'Followup', '2nd-followup', '2NDFOLLOWUP', '2nd Followup', '3rd-and-final-followup', '3RDANDFINALFOLLOWUP', '3rd And Final Followup'].includes(s),
  expectedHighPackage: (s: string) => s === 'Expected High Package',
  noOpenings: (s: string) => s === 'No Openings In The Location',
  ageLimit: (s: string) => s === 'Age Limit Exceeded',
  interview: (s: string) => s === `Interview${NBSP}Needs To Be Scheduled`,
  higherPackage: (s: string) => s === 'expecting-higher-package' || s === 'Expecting High Package',
  differentCompany: (s: string) => s === 'scheduled-for-different-company' || s === 'Scheduled For Different Company',
  joined: (s: string) => s === 'Joined Organisation',
};

type Spec = { name: string; label: string; kind: 'text' | 'email' | 'phone' | 'number' | 'date' | 'select' | 'notes'; required?: boolean; options?: Option[]; placeholder?: string; add?: QuickAdd | undefined };
type Values = Record<string, string>;

const DATE_FIELDS = ['dob', 'statusFollowUpDate', 'statusecondFollowUpDate', 'statusLastFollowUpDate', 'statusInterviewDate'];
// typed boxes holding the stored default "Nil" open empty, so "Nil" is never shown as a value
const PHONE_FIELDS = ['candidatePhone', 'candidateAlternatePhone', 'candidateEmail'];

function initialValues(task: Task): Values {
  const v: Values = {};
  for (const [k, raw] of Object.entries(task)) if (typeof raw === 'string') v[k] = raw;
  for (const k of DATE_FIELDS) v[k] = typeof v[k] === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v[k]!) ? v[k]!.slice(0, 10) : '';
  for (const k of PHONE_FIELDS) if (v[k] === 'Nil') v[k] = '';
  v.client = refId(task.client);
  v.assignedTo = refId(task.assignedTo);
  v.experienceIn = refId(task.experienceIn);
  return v;
}

const unique = (opts: Option[]) => {
  const seen = new Set<string>();
  return opts.filter((o) => (seen.has(o.value) ? false : (seen.add(o.value), true)));
};

export function TaskEditor({ id }: { id: string }) {
  const router = useRouter();
  const toast = useToast();
  const qc = useQueryClient();
  const user = useUser();
  const access = useAccess();
  const admin = canAny(access, ['TK-TSK:view']);
  const q = useQuery({ queryKey: taskKeys.one(id), queryFn: () => getTask(id, admin ? undefined : user?._id), enabled: Boolean(id), ...FORM_RECORD });

  return (
    <ScreenFrame title="Update Task" subtitle="Tasks">
      {formRecordLoading(q) ? (
        <Skeleton height={240} label="Loading task" />
      ) : q.isError || !q.data ? (
        <ErrorBox message={q.error?.message ?? 'Task data unavailable.'} onRetry={() => void q.refetch()} />
      ) : (
        <TaskForm
          key={q.data._id}
          task={q.data}
          onSaved={() => {
            toast('Task Update Successfully');
            void qc.invalidateQueries({ queryKey: taskKeys.all });
            router.back();
          }}
        />
      )}
    </ScreenFrame>
  );
}

function TaskForm({ task, onSaved }: { task: Task; onSaved: () => void }) {
  const toast = useToast();
  const user = useUser();
  const access = useAccess();
  const allTasks = canAny(access, ['TK-TSK:view']);
  const canReassign = canAny(access, ['TK-TSK:edit']);
  const [initial] = useState(() => initialValues(task));
  const [values, setValues] = useState<Values>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [dateFor, setDateFor] = useState<string | null>(null);
  const quickAdd = useQuickAdd();
  const set = (name: string) => (value: string) => {
    setErrors((cur) => (cur[name] ? { ...cur, [name]: '' } : cur));
    setValues((cur) => ({ ...cur, [name]: value }));
  };

  const users = useUserOptions(canReassign);
  const clients = useListOptions('/api/clients', '_id', 'clientName');
  const cityNames = useListOptions('/api/cities', 'name', 'name');
  const cityIds = useListOptions('/api/cities', '_id', 'name');
  const stateIds = useListOptions('/api/states', '_id', 'name');
  const experiences = useListOptions('/api/experiences', '_id', 'name');
  const apiStatuses = useListOptions('/api/status', 'name', 'name');

  const statuses = useMemo(
    () => unique([...(allTasks ? ADMIN_STATUSES : EMPLOYEE_STATUSES).map((s) => ({ value: s, label: s })), ...apiStatuses]),
    [allTasks, apiStatuses],
  );

  const status = values.taskStatus ?? '';
  const show = {
    others: values.sourcedFrom === 'others' || task.sourcedFrom === 'others',
    followups: shows.followups(status),
    expectedHighPackage: shows.expectedHighPackage(status),
    noOpenings: shows.noOpenings(status),
    ageLimit: shows.ageLimit(status),
    interview: shows.interview(status),
    higherPackage: shows.higherPackage(status),
    differentCompany: shows.differentCompany(status),
    joined: shows.joined(status),
  };

  const ctc = { kind: 'select' as const, placeholder: 'Select a Source' };
  const sp: Record<string, Spec> = {
    manualTask: { name: 'manualTask', label: 'Task ', kind: 'notes', placeholder: 'Enter a description' },
    candidateName: { name: 'candidateName', label: 'Candidate Name', kind: 'text', required: true },
    candidatePhone: { name: 'candidatePhone', label: 'Candidate Phone', kind: 'phone', required: true },
    candidateAlternatePhone: { name: 'candidateAlternatePhone', label: 'Candidate Alternative Number', kind: 'phone' },
    candidateEmail: { name: 'candidateEmail', label: 'Candidate Email', kind: 'email', required: true },
    dob: { name: 'dob', label: 'Candidate DOB', kind: 'date' },
    experienceIn: { name: 'experienceIn', label: 'Experienced In / interested In ', kind: 'select', options: [...experiences], placeholder: 'Select Your Experience', add: quickAdd.master(experiencesConfig, (row) => set('experienceIn')(row._id)) },
    candidateLocation: { name: 'candidateLocation', label: 'Candidate Location', kind: 'select', options: [...cityNames], placeholder: 'Select a City' },
    totalYearsOfExp: { name: 'totalYearsOfExp', label: 'Total Years Of Experience', kind: 'select', options: TOTAL_YEARS, placeholder: 'Select a Source' },
    sourcedFrom: { name: 'sourcedFrom', label: 'Sourced From', kind: 'select', options: EDIT_SOURCES, placeholder: 'Select a Source', add: quickAdd.text('Sourced From', set('sourcedFrom')) },
    sourcedFromOthers: { name: 'sourcedFromOthers', label: 'Other Sources', kind: 'text', required: true },
    currentCtc: { ...ctc, name: 'currentCtc', label: 'Current CTC', options: ctcChoices('30 Lakhs Plus') },
    expectedCtc: { ...ctc, name: 'expectedCtc', label: 'Expected CTC', options: ctcChoices('30 Lakhs PLUS') },
    workingStatus: { name: 'workingStatus', label: 'Working Status', kind: 'select', options: WORKING_STATUS, placeholder: '', add: quickAdd.text('Working Status', set('workingStatus')) },
    CurrentOrganisation: { name: 'CurrentOrganisation', label: 'Current Organisation / Last Organisation', kind: 'text' },
    client: { name: 'client', label: 'Select Client', kind: 'select', options: [...clients], placeholder: 'Select a client name', add: quickAdd.master(clientsConfig, (row) => set('client')(row._id)) },
    assignedTo: { name: 'assignedTo', label: 'Assigned To', kind: 'select', options: [...users.options], placeholder: 'Select a Assigned To' },
    taskStatus: { name: 'taskStatus', label: allTasks ? 'Admin Status ' : 'Status', kind: 'select', options: statuses, placeholder: 'Select a Task Status', add: quickAdd.master(taskStatusConfig, (row) => set('taskStatus')(String(row.name ?? ''))) },
    statusFollowUpDate: { name: 'statusFollowUpDate', label: 'Followup Date', kind: 'date', required: true },
    statusecondFollowUpDate: { name: 'statusecondFollowUpDate', label: '2nd Followup Date', kind: 'date' },
    statusLastFollowUpDate: { name: 'statusLastFollowUpDate', label: 'Final Followup Date', kind: 'date' },
    highCurrentCtc: { ...ctc, name: 'currentCtc', label: 'CURRENT CTC', placeholder: 'Select One', options: ctcChoices('30 Lakhs PLUS') },
    highExpectedCtc: { ...ctc, name: 'expectedCtc', label: 'Expected CTC ', placeholder: 'Select One', options: ctcChoices('30 Lakhs Plus') },
    statusCity: { name: 'statusCity', label: 'Select City ', kind: 'select', options: [...cityIds], placeholder: 'Select a City' },
    statusState: { name: 'statusState', label: 'Select State ', kind: 'select', options: stateIds, placeholder: 'Select a State' },
    statusExceededAge: { name: 'statusExceededAge', label: 'Enter Age ', kind: 'number', required: true },
    statusInterviewLocation: { name: 'statusInterviewLocation', label: 'Interview Location', kind: 'select', options: [...cityNames], placeholder: 'Select a City' },
    statusInterviewDate: { name: 'statusInterviewDate', label: 'Interview Date', kind: 'date', required: true },
    statusInterviewBranch: { name: 'statusInterviewBranch', label: 'Interview Branch', kind: 'text', required: true },
    statusCompanyFor: { name: 'statusCompanyFor', label: 'Company', kind: 'text', required: true },
    statusCibilScore: { name: 'statusCibilScore', label: 'Cibil Score', kind: 'number', required: true },
    statusCurrentCtc: { ...ctc, name: 'statusCurrentCtc', label: 'Current CTC', options: ctcChoices('30 Lakhs Plus') },
    differentCompany: { name: 'scheduledForDiffCompany', label: 'Select Company', kind: 'select', options: clients, placeholder: 'Select a Company Name' },
    statusExpectedCtc: { ...ctc, name: 'statusExpectedCtc', label: 'Expected CTC', options: ctcChoices('30 Lakhs Plus') },
    statusJoinedOrganisation: { name: 'statusJoinedOrganisation', label: 'Employee Code', kind: 'text', required: true },
    joinedClient: { name: 'scheduledForDiffCompany', label: 'Select Client', kind: 'select', options: [...clients], placeholder: 'Select a Company' },
    remarks: { name: 'remarks', label: 'Remarks', kind: 'notes', placeholder: 'Input your Description Here' },
  };

  const main: Spec[] = [
    ...(task.manualTask ? [sp.manualTask!] : []),
    sp.candidateName!,
    sp.candidatePhone!,
    sp.candidateAlternatePhone!,
    sp.candidateEmail!,
    sp.dob!,
    sp.experienceIn!,
    sp.candidateLocation!,
    sp.totalYearsOfExp!,
    sp.sourcedFrom!,
    ...(show.others ? [sp.sourcedFromOthers!] : []),
    sp.currentCtc!,
    sp.expectedCtc!,
    sp.workingStatus!,
    sp.CurrentOrganisation!,
    sp.client!,
    ...(canReassign ? [sp.assignedTo!] : []),
    sp.taskStatus!,
  ];
  const statusFields: Spec[] = [
    ...(show.followups ? [sp.statusFollowUpDate!, sp.statusecondFollowUpDate!, sp.statusLastFollowUpDate!] : []),
    ...(show.expectedHighPackage ? [sp.highCurrentCtc!, sp.highExpectedCtc!] : []),
    ...(show.noOpenings ? [sp.statusCity!, sp.statusState!] : []),
    ...(show.ageLimit ? [sp.statusExceededAge!] : []),
    ...(show.interview ? [sp.statusInterviewLocation!, sp.statusInterviewDate!, sp.statusInterviewBranch!, sp.statusCompanyFor!, sp.statusCibilScore!] : []),
    ...(show.higherPackage ? [sp.statusCurrentCtc!] : []),
    ...(show.differentCompany ? [sp.differentCompany!] : []),
    ...(show.higherPackage ? [sp.statusExpectedCtc!] : []),
    ...(show.joined ? [sp.statusJoinedOrganisation!, sp.joinedClient!] : []),
  ];
  const visible = [...main, ...statusFields, sp.remarks!];

  const changed = (name: string) => (values[name] ?? '') !== (initial[name] ?? '');
  const today = new Date().toISOString().slice(0, 10);

  function check(): Record<string, string> {
    const found: Record<string, string> = {};
    for (const spec of visible) {
      const value = values[spec.name] ?? '';
      if (spec.required && value.trim() === '') {
        found[spec.name] = 'Required';
        continue;
      }
      if (!changed(spec.name) || !value) continue;
      if (spec.kind === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) found[spec.name] = 'Enter a valid email address';
      if (spec.kind === 'phone' && !/^\+?[\d\s-]{10,15}$/.test(value.trim())) found[spec.name] = 'Enter a valid phone number';
      if (spec.kind === 'number' && !/^\d+$/.test(value.trim())) found[spec.name] = 'Enter a number';
      // follow-ups and the interview cannot be in the past (web date-rules notPast)
      if (spec.kind === 'date' && spec.name !== 'dob' && value < today) found[spec.name] = 'Date cannot be in the past';
    }
    if (show.followups) {
      const a = values.statusFollowUpDate ?? '';
      const b = values.statusecondFollowUpDate ?? '';
      const c = values.statusLastFollowUpDate ?? '';
      if (a && b && b < a && changed('statusecondFollowUpDate')) found.statusecondFollowUpDate = 'Must be after the first follow-up';
      if (b && c && c < b && changed('statusLastFollowUpDate')) found.statusLastFollowUpDate = 'Must be after the 2nd follow-up';
    }
    return found;
  }

  const save = useMutation({
    mutationFn: async () => {
      const body: Record<string, unknown> = {};
      for (const spec of visible) {
        if (!changed(spec.name)) continue;
        const raw = values[spec.name] ?? '';
        body[spec.name] = spec.kind === 'email' ? raw.trim().toLowerCase() : spec.kind === 'notes' ? raw : raw.trim();
      }
      if (show.differentCompany && 'scheduledForDiffCompany' in body) body.statusScheduledForDiffCompany = body.scheduledForDiffCompany;
      if (show.joined && 'scheduledForDiffCompany' in body) body.statusOrganisationNeedToSpecify = body.scheduledForDiffCompany;
      delete body.assignedTo;
      await api.put('/api/tasks', {
        ...body,
        _id: task._id,
        interviewDate: (task as Task & { interviewDate?: unknown }).interviewDate,
        ...(canReassign && changed('assignedTo') ? { assignedTo: values.assignedTo } : {}),
        assignedBy: task.assignedBy?._id || user?._id,
        experienceIn: values.experienceIn || null,
        taskStatus: values.taskStatus || undefined,
      });
      await api.post('/api/tasks/tracker', {
        task: task._id,
        previousStatus: task.taskStatus,
        currentStatus: values.taskStatus || undefined,
        updatedBy: user?._id,
        remarks: task.remarks,
      });
    },
    onSuccess: onSaved,
    onError: (e: Error) => toast(e.message, 'danger'),
  });

  function submit() {
    const found = check();
    setErrors(found);
    if (Object.keys(found).length) {
      toast('Please fix the highlighted fields', 'danger');
      return;
    }
    save.mutate();
  }

  const render = (spec: Spec) => {
    const key = `${spec.name}-${spec.label}`;
    const value = values[spec.name] ?? '';
    const error = errors[spec.name] || undefined;
    if (spec.kind === 'select') {
      return (
        <SelectField
          key={key}
          label={spec.label}
          required={spec.required ?? false}
          // the stored default "Nil" reads as empty, as on the web
          value={value.trim().toLowerCase() === 'nil' ? '' : value}
          options={spec.options ?? []}
          add={spec.add}
          placeholder={spec.placeholder ?? 'Select'}
          error={error}
          onChange={set(spec.name)}
        />
      );
    }
    if (spec.kind === 'date') {
      return (
        <DateInput
          key={key}
          label={spec.label}
          required={spec.required ?? false}
          value={value ? dayLabel(value) : ''}
          placeholder="Select date"
          error={error}
          onPress={() => setDateFor(spec.name)}
        />
      );
    }
    return (
      <TextField
        key={key}
        label={spec.label.trim()}
        required={spec.required ?? false}
        value={value}
        onChangeText={set(spec.name)}
        error={error}
        multiline={spec.kind === 'notes'}
        {...(spec.kind === 'email'
          ? { keyboardType: 'email-address' as const }
          : spec.kind === 'phone'
            ? { keyboardType: 'phone-pad' as const }
            : spec.kind === 'number'
              ? { keyboardType: 'number-pad' as const }
              : {})}
      />
    );
  };

  return (
    <View style={{ gap: 14 }}>
      {quickAdd.sheet}
      <FormHeading>Candidate details</FormHeading>
      {main.map(render)}
      <FormHeading>Status & remarks</FormHeading>
      {statusFields.map(render)}
      {render(sp.remarks!)}
      <Button label="Update Task" busy={save.isPending} onPress={submit} />
      <DatePickerSheet
        open={dateFor !== null}
        title={visible.find((s) => s.name === dateFor)?.label ?? 'Date'}
        value={dateFor ? (values[dateFor] ?? '') : ''}
        min={dateFor && dateFor !== 'dob' ? today : undefined}
        onPick={(v) => {
          if (dateFor) set(dateFor)(v);
          setDateFor(null);
        }}
        onClose={() => setDateFor(null)}
      />
    </View>
  );
}
