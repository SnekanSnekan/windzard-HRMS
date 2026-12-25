import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  ADMIN_STATUSES,
  changeTaskStatus,
  deleteTask,
  EMPLOYEE_STATUSES,
  getTask,
  getTaskHistory,
  shown,
  statusLabel,
  taskKeys,
  taskTone,
  type StatusTrackerEntry,
  type Task,
  type TaskPerson,
} from '../../src/api/tasks';
import { Icon } from '../../src/components/icon';
import { ScreenFrame } from '../../src/components/screen-frame';
import { DetailRow, SectionTitle } from '../../src/components/ui';
import { canAny } from '../../src/lib/can';
import { formatDate, formatDateTime } from '../../src/lib/format';
import { useAccess, useUser } from '../../src/lib/session';
import { useColors } from '../../src/theme/theme';
import { radius, type } from '../../src/theme/type';
import { Badge, Button, Card, EmptyState, ErrorBox, Sheet, Skeleton, TextField, useConfirm, useToast } from '../../src/ui/components';
import { Tiles } from '../../src/ui/request-parts';

// A task (candidate): the web's details, a status change in a sheet (the web's status list as
// slot tiles, with Remarks), and the Status History (the web's status tracker).

const nameOf = (p?: TaskPerson | null) => (p ? `${p.firstName ?? ''} ${p.lastName ?? ''}`.trim() || p.email || '—' : '—');
const val = (v?: string | null) => shown(v) || '—';
const day = (v?: string | null) => (shown(v) ? formatDate(v!) : '—');
const lakhs = (v?: string | null) => (shown(v) ? `${shown(v)} LPA` : '—');
const experience = (t: Task) =>
  t.experienceInName || (t.experienceIn && typeof t.experienceIn === 'object' ? t.experienceIn.name : '') || '';

export default function TaskDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useColors();
  const user = useUser();
  const access = useAccess();
  const admin = canAny(access, ['TK-TSK:view']);
  const canEdit = canAny(access, ['SS-TSK:edit', 'TK-TSK:edit']);

  const q = useQuery({
    queryKey: taskKeys.one(id ?? ''),
    queryFn: () => getTask(id!, admin ? undefined : user?._id),
    enabled: Boolean(id),
  });
  const history = useQuery({
    queryKey: taskKeys.tracker(id ?? ''),
    queryFn: () => getTaskHistory(id!),
    enabled: Boolean(id),
  });

  const [open, setOpen] = useState(false);
  const t = q.data;
  const router = useRouter();
  const confirm = useConfirm();
  const toast = useToast();
  const qc = useQueryClient();
  const canDelete = canAny(access, ['TK-TSK:delete']);
  const remove = useMutation({
    mutationFn: () => deleteTask(id ?? ''),
    onSuccess: (message) => {
      toast(message ?? 'Task deleted successfully');
      void qc.invalidateQueries({ queryKey: taskKeys.all });
      router.back();
    },
    onError: (e: Error) => toast(e.message, 'danger'),
  });
  async function askDelete() {
    const ok = await confirm({ title: 'Delete this task?', body: 'This cannot be undone.', confirmLabel: 'Delete', variant: 'danger' });
    if (ok) remove.mutate();
  }

  return (
    <ScreenFrame
      title={t?.candidateName || 'Task'}
      subtitle="Task details"
      onRefresh={() => {
        void q.refetch();
        void history.refetch();
      }}
      refreshing={q.isRefetching || history.isRefetching}
      footer={
        t && (canEdit || canDelete) ? (
          <View style={{ gap: 10 }}>
            {canEdit || canDelete ? (
              <View style={{ flexDirection: 'row', gap: 10 }}>
                {canEdit ? (
                  <View style={{ flex: 1 }}>
                    <Button label="Edit" variant="outline" singleLine onPress={() => router.push({ pathname: '/tasks/edit/[id]', params: { id: t._id } })} />
                  </View>
                ) : null}
                {canDelete ? (
                  <View style={{ flex: 1 }}>
                    <Button label="Delete" variant="danger" singleLine busy={remove.isPending} onPress={() => void askDelete()} />
                  </View>
                ) : null}
              </View>
            ) : null}
            {canEdit ? (
              <Button label="Update Status" icon={(fg) => <Icon name="refresh" size={18} color={fg} />} onPress={() => setOpen(true)} />
            ) : null}
          </View>
        ) : undefined
      }
    >
      {q.isPending ? (
        <>
          <Skeleton height={96} label="Loading task" />
          <Skeleton height={320} />
        </>
      ) : q.isError || !t ? (
        <ErrorBox message={q.error?.message ?? 'Task not found'} onRetry={() => void q.refetch()} />
      ) : (
        <>
          <Card>
            <View style={s.head}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[type.item, { color: c.ink }]}>{shown(t.candidateName) || '—'}</Text>
                <Text style={[type.meta, { color: c['ink-muted'] }]}>{t.client?.clientName || 'No client'}</Text>
              </View>
              <Badge tone={taskTone(t.taskStatus)}>{shown(statusLabel(t.taskStatus)) || '—'}</Badge>
            </View>
          </Card>

          <SectionTitle>Candidate</SectionTitle>
          <Card>
            <DetailRow label="Candidate Phone" value={val(t.candidatePhone)} />
            <DetailRow label="Candidate Alternative Number" value={val(t.candidateAlternatePhone)} />
            <DetailRow label="Candidate Email" value={val(t.candidateEmail)} />
            <DetailRow label="Candidate DOB" value={day(t.dob)} />
            <DetailRow label="Candidate Location" value={val(t.candidateLocation)} />
            <DetailRow label="Current Organisation" value={val(t.CurrentOrganisation)} />
            <DetailRow label="Working Status" value={val(t.workingStatus)} />
          </Card>

          <SectionTitle>Profile</SectionTitle>
          <Card>
            <DetailRow label="Clients" value={val(t.client?.clientName)} />
            <DetailRow label="Experienced In" value={val(experience(t))} />
            <DetailRow label="Total Years Of Experience" value={val(t.totalYearsOfExp)} />
            <DetailRow label="Current CTC" value={lakhs(t.currentCtc)} />
            <DetailRow label="Expected CTC" value={lakhs(t.expectedCtc)} />
            <DetailRow label="Sourced From" value={val(t.sourcedFrom)} />
          </Card>

          <SectionTitle>Status</SectionTitle>
          <Card>
            <DetailRow label="Status" value={statusLabel(t.taskStatus) || '—'} strong />
            <DetailRow label="Interview Date" value={day(t.statusInterviewDate)} />
            <DetailRow label="Follow Up Date" value={day(t.statusFollowUpDate)} />
            <DetailRow label="Assigned By" value={nameOf(t.assignedBy)} />
            <DetailRow label="Assigned To" value={nameOf(t.assignedTo)} />
            <DetailRow label="Remarks" value={val(t.remarks)} />
          </Card>

          <SectionTitle>Status History</SectionTitle>
          {history.isPending ? (
            <Skeleton height={120} label="Loading status history" />
          ) : history.isError ? (
            <ErrorBox message={history.error.message} onRetry={() => void history.refetch()} />
          ) : !history.data.length ? (
            <EmptyState title="No status changes yet">Every status update is recorded here.</EmptyState>
          ) : (
            <View style={{ gap: 10 }}>
              {history.data.map((e) => (
                <HistoryItem key={e._id} entry={e} />
              ))}
            </View>
          )}

          <StatusSheet open={open} task={t} admin={canAny(access, ['TK-TSK:edit'])} onClose={() => setOpen(false)} />
        </>
      )}
    </ScreenFrame>
  );
}

function HistoryItem({ entry }: { entry: StatusTrackerEntry }) {
  const c = useColors();
  const from = shown(statusLabel(entry.previousStatus)) || '—';
  const to = shown(statusLabel(entry.currentStatus)) || '—';
  return (
    <Card>
      <View
        accessible
        accessibilityLabel={`From ${from} to ${to}, by ${nameOf(entry.updatedBy)}, ${entry.createdAt ? formatDateTime(entry.createdAt) : ''}`}
        style={{ gap: 8 }}
      >
        <View style={s.change}>
          <Text style={[type.meta, { color: c['ink-muted'], flexShrink: 1 }]}>{from}</Text>
          <Icon name="arrow" size={14} color={c['ink-muted']} />
          <Badge tone={taskTone(entry.currentStatus)}>{to}</Badge>
        </View>
        {shown(entry.remarks) ? <Text style={[type.body, { color: c.ink }]}>{shown(entry.remarks)}</Text> : null}
        <Text style={[type.caption, { color: c['ink-muted'] }]}>
          {nameOf(entry.updatedBy)}
          {entry.createdAt ? ` · ${formatDateTime(entry.createdAt)}` : ''}
        </Text>
      </View>
    </Card>
  );
}

function StatusSheet({ open, task, admin, onClose }: { open: boolean; task: Task; admin: boolean; onClose: () => void }) {
  const c = useColors();
  const qc = useQueryClient();
  const toast = useToast();
  const list: readonly string[] = admin ? ADMIN_STATUSES : EMPLOYEE_STATUSES;
  // the stored value may carry stray spaces: match it to the list by its tidied label
  const current = list.find((x) => statusLabel(x) === statusLabel(task.taskStatus)) ?? '';
  const [status, setStatus] = useState(current);
  const [remarks, setRemarks] = useState('');

  const save = useMutation({
    mutationFn: () => changeTaskStatus(task, status, remarks.trim()),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: taskKeys.all });
      toast('Task Update Successfully');
      setRemarks('');
      onClose();
    },
    onError: (e: Error) => toast(e.message, 'danger'),
  });

  const changed = Boolean(status) && statusLabel(status) !== statusLabel(task.taskStatus);

  return (
    <Sheet open={open} title={admin ? 'Admin Status' : 'Status'} onClose={onClose}>
      <ScrollView style={{ maxHeight: 360 }} contentContainerStyle={{ gap: 14 }} keyboardShouldPersistTaps="handled">
        <Tiles label="Select a status" options={list.map((x) => ({ id: x, label: statusLabel(x) }))} value={status} onChange={setStatus} />
      </ScrollView>
      <TextField label="Remarks" value={remarks} onChangeText={setRemarks} multiline maxLength={2000} placeholder="Input your Description Here" />
      {!changed ? (
        <View style={[s.note, { backgroundColor: c.muted }]}>
          <Text style={[type.meta, { color: c['ink-2'] }]}>Pick a status different from the current one.</Text>
        </View>
      ) : null}
      <Button label="Save" busy={save.isPending} disabled={!changed} onPress={() => save.mutate()} />
    </Sheet>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  change: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  note: { borderRadius: radius.md, padding: 10 },
});
