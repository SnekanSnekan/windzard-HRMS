import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { clientName, deleteSalesTask, getSalesTask, salesKeys, statusName, type SalesStatus } from '../../src/api/sales-tasks';
import { Icon } from '../../src/components/icon';
import { ScreenFrame } from '../../src/components/screen-frame';
import { DetailRow, SectionTitle } from '../../src/components/ui';
import { canAny } from '../../src/lib/can';
import { formatDate, formatDateTime } from '../../src/lib/format';
import { useAccess, useUser } from '../../src/lib/session';
import { fileName, idOf, isRealFile, openFile, personName } from '../../src/sales/common';
import { useOptions } from '../../src/sales/select-field';
import { useColors } from '../../src/theme/theme';
import { type } from '../../src/theme/type';
import { Badge, Button, Card, EmptyState, ErrorBox, Skeleton, useConfirm, useToast } from '../../src/ui/components';
import { NoteBlock } from '../../src/ui/request-parts';

// One sales task: client, status, people, date, remarks and files. Edit for SL-TSK:edit (or
// SS-SLS:edit on one's own task), Delete for SL-TSK:delete — the web's row actions.

export default function SalesTaskScreen() {
  const c = useColors();
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const qc = useQueryClient();
  const access = useAccess();
  const me = useUser();
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const q = useQuery({ queryKey: salesKeys.one(id), queryFn: () => getSalesTask(id) });
  const statuses = useOptions<SalesStatus>('/api/sales-tasks/status', (s) => ({ id: s._id, label: s.name }));

  const remove = useMutation({
    mutationFn: () => deleteSalesTask(id),
    onSuccess: (message) => {
      void qc.invalidateQueries({ queryKey: salesKeys.all });
      toast(message ?? 'Sales Task deleted successfully');
      router.back();
    },
    onError: (e: Error) => toast(e.message, 'danger'),
  });

  if (q.isPending) {
    return (
      <ScreenFrame title="Sales Task">
        <Skeleton height={180} label="Loading task" />
      </ScreenFrame>
    );
  }
  if (q.isError) {
    return (
      <ScreenFrame title="Sales Task">
        <ErrorBox message={q.error.message} onRetry={() => void q.refetch()} />
      </ScreenFrame>
    );
  }
  const t = q.data;
  if (!t) {
    return (
      <ScreenFrame title="Sales Task">
        <EmptyState title="Task not found">It may have been deleted.</EmptyState>
      </ScreenFrame>
    );
  }

  const own = idOf(t.assignedTo) === me?._id;
  const canEdit = canAny(access, ['SL-TSK:edit']) || (own && canAny(access, ['SS-SLS:edit']));
  const canDelete = canAny(access, ['SL-TSK:delete']);
  const status = statusName(t.salesStatus, statuses.rows);
  const client = typeof t.client === 'object' ? t.client : null;
  const files = (t.files ?? []).filter(isRealFile);

  const askDelete = async () => {
    const ok = await confirm({ title: 'Delete this task?', body: 'This cannot be undone.', confirmLabel: 'Delete', variant: 'danger' });
    if (ok) remove.mutate();
  };

  return (
    <ScreenFrame
      title={clientName(t.client) || 'Sales Task'}
      subtitle={t.date ? formatDate(t.date) : undefined}
      footer={
        canEdit || canDelete ? (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {canDelete ? (
              <View style={{ flex: 1 }}>
                <Button label="Delete" variant="outline" busy={remove.isPending} onPress={() => void askDelete()} />
              </View>
            ) : null}
            {canEdit ? (
              <View style={{ flex: 1 }}>
                <Button label="Update Task" onPress={() => router.push({ pathname: '/sales-tasks/new', params: { id: t._id } })} />
              </View>
            ) : null}
          </View>
        ) : undefined
      }
    >
      <Card>
        <DetailRow label="Status" value={status ? <Badge tone="info">{status}</Badge> : 'Nil'} />
        <DetailRow label="Date" value={t.date ? formatDateTime(t.date) : 'Nil'} />
        <DetailRow label="Assigned To" value={personName(t.assignedTo) || 'Nil'} />
        <DetailRow label="Assigned By" value={personName(t.assignedBy) || 'Nil'} />
      </Card>

      <SectionTitle>Client</SectionTitle>
      <Card>
        <DetailRow label="Client Name" value={client?.clientName || 'Nil'} strong />
        <DetailRow label="Client Email" value={client?.email || 'Nil'} />
        <DetailRow label="Client Mobile" value={client?.mobile || 'Nil'} />
      </Card>

      <NoteBlock label="Remarks" text={t.remarks} />

      {files.length ? (
        <>
          <SectionTitle>Files</SectionTitle>
          <Card>
            {files.map((ref) => (
              <Pressable
                key={ref}
                accessibilityRole="link"
                onPress={() => void openFile(ref).catch((e: Error) => toast(e.message, 'danger'))}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 }}
              >
                <Icon name="file" size={18} color={c.primary} />
                <Text style={[type.meta, { color: c.primary, flex: 1 }]} numberOfLines={1}>
                  {fileName(ref)}
                </Text>
              </Pressable>
            ))}
          </Card>
        </>
      ) : null}
    </ScreenFrame>
  );
}
