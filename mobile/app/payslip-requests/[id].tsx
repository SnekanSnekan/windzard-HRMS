import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { isPending, ownerId, personName } from '../../src/api/leave';
import {
  decidePayslipRequest,
  deletePayslipRequest,
  getPayslipRequest,
  payslipRequestKeys,
  statusLabel,
  statusTone,
} from '../../src/api/payslip-requests';
import { ScreenFrame } from '../../src/components/screen-frame';
import { DetailRow, SectionTitle } from '../../src/components/ui';
import { can } from '../../src/lib/can';
import { formatDateTime, formatMonth } from '../../src/lib/format';
import { useAccess, useUser } from '../../src/lib/session';
import { Badge, Button, Card, EmptyState, ErrorBox, Skeleton, useConfirm, useToast } from '../../src/ui/components';
import { ActionCell, ActionRow, DecideSheet, nil } from '../../src/ui/request-parts';

// One payslip request. The owner may change the month or withdraw it while In Processing
// (SS-PSL); an approver (PY-REQ:approve) approves or rejects it with remarks.

export default function PayslipRequestDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const access = useAccess();
  const user = useUser();
  const [deciding, setDeciding] = useState<'yes' | 'no' | null>(null);

  const q = useQuery({ queryKey: ['payslip-requests', 'detail', id], queryFn: () => getPayslipRequest(id) });
  const row = q.data;

  const done = (message: string) => {
    void qc.invalidateQueries({ queryKey: payslipRequestKeys.all });
    toast(message);
  };

  const remove = useMutation({
    mutationFn: () => deletePayslipRequest(id),
    onSuccess: () => {
      done('Payslip Request deleted successfully');
      router.back();
    },
    onError: (e: Error) => toast(e.message, 'danger'),
  });

  const decide = useMutation({
    mutationFn: ({ decision, remarks }: { decision: 'yes' | 'no'; remarks: string }) =>
      decidePayslipRequest(id, decision, remarks, user?._id ?? ''),
    onSuccess: (_r, v) => {
      setDeciding(null);
      done(v.decision === 'yes' ? 'Payslip request approved' : 'Payslip request rejected');
    },
    onError: (e: Error) => toast(e.message, 'danger'),
  });

  const mine = Boolean(row && user && ownerId(row.requestedBy) === user._id);
  const pending = isPending(row?.status);
  const canEdit = Boolean(row) && pending && (can(access, 'PY-REQ', 'edit') || (mine && can(access, 'SS-PSL', 'edit')));
  const canDelete =
    Boolean(row) && (can(access, 'PY-REQ', 'delete') || (mine && row?.status === 'inprocessing' && can(access, 'SS-PSL', 'delete')));
  const canDecide = Boolean(row) && pending && !mine && can(access, 'PY-REQ', 'approve');
  const attached = Boolean(row?.payslip);

  async function onDelete() {
    const yes = await confirm({
      title: 'Delete this payslip request?',
      body: 'The request is withdrawn and cannot be brought back.',
      confirmLabel: 'Delete',
      variant: 'danger',
    });
    if (yes) remove.mutate();
  }

  return (
    <ScreenFrame
      title="Payslip Request"
      subtitle={row ? personName(row.requestedBy) : undefined}
      onRefresh={() => void q.refetch()}
      refreshing={q.isRefetching}
    >
      {q.isPending ? (
        <Skeleton height={260} label="Loading payslip request" />
      ) : q.error ? (
        <ErrorBox message={q.error.message} onRetry={() => void q.refetch()} />
      ) : !row ? (
        <EmptyState title="Payslip request not found">It may have been withdrawn or deleted.</EmptyState>
      ) : (
        <>
          <Card>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <SectionTitle>{formatMonth(row.payslipPeriod)}</SectionTitle>
              </View>
              <Badge tone={statusTone(row.status)}>{statusLabel(row.status)}</Badge>
            </View>
            <DetailRow label="Requested User" value={personName(row.requestedBy)} />
            <DetailRow label="Period" value={formatMonth(row.payslipPeriod)} />
            <DetailRow label="Requested On" value={formatDateTime(row.createdAt)} />
          </Card>
          <Card>
            <SectionTitle>Approval</SectionTitle>
            <DetailRow label="Status" value={<Badge tone={statusTone(row.status)}>{statusLabel(row.status)}</Badge>} />
            <DetailRow label="Approved By" value={row.approvedBy ? personName(row.approvedBy) : 'Nil'} />
            <DetailRow label="Remarks" value={nil(row.remarks)} />
            <DetailRow label="Payslip" value={attached ? 'Attached' : 'Nil'} />
          </Card>

          {canDecide ? (
            <ActionRow>
              <ActionCell>
                <Button label="Reject" variant="outline" onPress={() => setDeciding('no')} />
              </ActionCell>
              <ActionCell>
                <Button label="Approve" onPress={() => setDeciding('yes')} />
              </ActionCell>
            </ActionRow>
          ) : null}
          {canEdit || canDelete ? (
            <ActionRow>
              {canDelete ? (
                <ActionCell>
                  <Button label="Delete" variant="danger" busy={remove.isPending} onPress={() => void onDelete()} />
                </ActionCell>
              ) : null}
              {canEdit ? (
                <ActionCell>
                  <Button
                    label="Edit"
                    variant="outline"
                    onPress={() => router.push({ pathname: '/payslip-requests/new', params: { id } })}
                  />
                </ActionCell>
              ) : null}
            </ActionRow>
          ) : null}

          <DecideSheet
            key={deciding ?? 'closed'}
            open={deciding !== null}
            decision={deciding ?? 'yes'}
            title={deciding === 'no' ? 'Reject payslip request' : 'Approve payslip request'}
            remarksLabel="Remarks"
            busy={decide.isPending}
            onSubmit={(remarks) => deciding && decide.mutate({ decision: deciding, remarks })}
            onClose={() => setDeciding(null)}
          />
        </>
      )}
    </ScreenFrame>
  );
}
