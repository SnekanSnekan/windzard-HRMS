import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  createSalesTask,
  getSalesTask,
  salesKeys,
  updateSalesTask,
  type Client,
  type SalesStatus,
  type SalesTaskInput,
} from '../../src/api/sales-tasks';
import { ScreenFrame } from '../../src/components/screen-frame';
import { canAny } from '../../src/lib/can';
import { useAccess, useUser } from '../../src/lib/session';
import { clientsConfig, salesStatusConfig } from '../../src/master/configs';
import { useQuickAdd } from '../../src/master/quick-add';
import { idOf, toDay } from '../../src/sales/common';
import { SelectField, useOptions } from '../../src/sales/select-field';
import { Button, Card, EmptyState, ErrorBox, Skeleton, TextField, useToast } from '../../src/ui/components';
import { DateInput, DatePickerSheet, dayLabel } from '../../src/ui/date-picker-sheet';

// Add Task / Update Task — the web's sales-task form (salesTasksConfig.fields): Clients *,
// Status, Assigned To *, Date, Remarks, with the web's own messages. `?id=` edits. Reassigning
// is SL-TSK only; an employee editing their own task changes client, status, date and remarks.
// Attaching files is web-only for now.

type Errors = { client?: string; assignedTo?: string };

export default function SalesTaskFormScreen() {
  const router = useRouter();
  const toast = useToast();
  const quickAdd = useQuickAdd();
  const qc = useQueryClient();
  const access = useAccess();
  const me = useUser();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const editing = Boolean(id);
  const admin = canAny(access, ['SL-TSK:create', 'SL-TSK:edit']);

  const existing = useQuery({ queryKey: salesKeys.one(id ?? ''), queryFn: () => getSalesTask(id ?? ''), enabled: editing });
  const clients = useOptions<Client>('/api/clients', (x) => ({ id: x._id, label: x.clientName ?? '', sub: x.email }));
  const statuses = useOptions<SalesStatus>('/api/sales-tasks/status', (s) => ({ id: s._id, label: s.name }));
  const users = useOptions<{ _id: string; email?: string; firstName?: string; lastName?: string }>(
    '/api/users/allusers',
    (u) => ({ id: u._id, label: u.email ?? '', sub: `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim() }),
    admin,
  );

  const [f, setF] = useState({ client: '', salesStatus: '', assignedTo: '', date: '', remarks: '' });
  const [errors, setErrors] = useState<Errors>({});
  const [picking, setPicking] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const t = existing.data;
    if (!t || loaded) return;
    setLoaded(true);
    setF({
      client: idOf(t.client),
      salesStatus: idOf(t.salesStatus),
      assignedTo: idOf(t.assignedTo),
      date: toDay(t.date),
      remarks: t.remarks ?? '',
    });
  }, [existing.data, loaded]);

  const set = (k: keyof typeof f) => (v: string) => {
    setF((x) => ({ ...x, [k]: v }));
    if (k in errors) setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const save = useMutation({
    mutationFn: () => {
      // empty references and dates are left out, as the web's toBody does
      const body: SalesTaskInput = { remarks: f.remarks };
      if (f.client) body.client = f.client;
      if (f.salesStatus) body.salesStatus = f.salesStatus;
      if (f.date) body.date = f.date;
      if (admin) {
        if (f.assignedTo) body.assignedTo = f.assignedTo;
        if (me?._id) body.assignedBy = me._id;
      }
      return editing ? updateSalesTask(id ?? '', body) : createSalesTask(body);
    },
    onSuccess: (message) => {
      void qc.invalidateQueries({ queryKey: salesKeys.all });
      toast(message ?? (editing ? 'Sales Task Update Successfully' : 'Sales Task created successfully'));
      router.back();
    },
    onError: (e: Error) => toast(e.message, 'danger'),
  });

  function submit() {
    const out: Errors = {};
    if (!f.client) out.client = 'Client is required';
    if (admin && !f.assignedTo) out.assignedTo = 'Please select an task assigned to member!';
    setErrors(out);
    if (!Object.keys(out).length) save.mutate();
  }

  const title = editing ? 'Update Task' : 'Add Task';
  if (!canAny(access, editing ? ['SL-TSK:edit', 'SS-SLS:edit'] : ['SL-TSK:create'])) {
    return (
      <ScreenFrame title={title}>
        <EmptyState title="No access">You don't have permission to do this.</EmptyState>
      </ScreenFrame>
    );
  }
  if (editing && existing.isPending) {
    return (
      <ScreenFrame title={title}>
        <Skeleton height={300} label="Loading task" />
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
        <SelectField label="Clients" required placeholder="Select Clients" value={f.client} options={clients.options} loading={clients.loading} onChange={set('client')} add={quickAdd.master(clientsConfig, (row) => set('client')(row._id))} error={errors.client} />
        <SelectField label="Status" placeholder="Select a Status" value={f.salesStatus} options={statuses.options} loading={statuses.loading} clearable onChange={set('salesStatus')} add={quickAdd.master(salesStatusConfig, (row) => set('salesStatus')(row._id))} />
        {admin ? (
          <SelectField
            label="Assigned To"
            required
            placeholder="Select a Assign To"
            value={f.assignedTo}
            options={users.options}
            loading={users.loading}
            onChange={set('assignedTo')}
            error={errors.assignedTo}
          />
        ) : null}
        <DateInput label="Date" value={f.date ? dayLabel(f.date) : ''} placeholder="Pick a date" onPress={() => setPicking(true)} />
        <TextField label="Remarks" value={f.remarks} onChangeText={set('remarks')} multiline maxLength={2000} />
      </Card>
      {quickAdd.sheet}
      <DatePickerSheet
        open={picking}
        title="Date"
        value={f.date}
        onPick={(v) => {
          set('date')(v);
          setPicking(false);
        }}
        onClose={() => setPicking(false)}
      />
    </ScreenFrame>
  );
}
