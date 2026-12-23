import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import {
  approvalLabel,
  approvalTone,
  decideLeaveRequest,
  deleteLeaveRequest,
  getLeaveRequest,
  isPending,
  leaveDays,
  leaveKeys,
  ownerId,
  personName,
} from '../../src/api/leave';
import { ScreenFrame } from '../../src/components/screen-frame';
import { DetailRow, SectionTitle } from '../../src/components/ui';
import { can } from '../../src/lib/can';
import { formatDate, formatDateTime } from '../../src/lib/format';
import { useAccess, useUser } from '../../src/lib/session';
import { Badge, Button, Card, EmptyState, ErrorBox, Skeleton, useConfirm, useToast } from '../../src/ui/components';
import { ActionCell, ActionRow, DecideSheet, daysLabel, nil, NoteBlock } from '../../src/ui/request-parts';

// One leave request. The owner may update or withdraw it while it is In Processing (SS-LV); an
// approver (LV-REQ:approve) approves or rejects it with remarks. The server enforces both.

export default function LeaveDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const access = useAccess();
  const user = useUser();
  const [deciding, setDeciding] = useState<'yes' | 'no' | null>(null);

  const q = useQuery({ queryKey: ['leave-requests', 'detail', id], queryFn: () => getLeaveRequest(id) });
  const row = q.data;

  const done = (message: string) => {
    void qc.invalidateQueries({ queryKey: leaveKeys.all });
    toast(message);
  };

  const remove = useMutation({
    mutationFn: () => deleteLeaveRequest(id),
    onSuccess: () => {
      done('Leave Request deleted successfully');
      router.back();
    },
    onError: (e: Error) => toast(e.message, 'danger'),
  });

  const decide = useMutation({
    mutationFn: ({ decision, remarks }: { decision: 'yes' | 'no'; remarks: string }) =>
      decideLeaveRequest(id, decision, remarks, user?._id ?? ''),
    onSuccess: (_r, v) => {
      setDeciding(null);
      done(v.decision === 'yes' ? 'Leave request approved' : 'Leave request rejected');
    },
    onError: (e: Error) => toast(e.message, 'danger'),
  });

  const mine = Boolean(row && user && ownerId(row.requestedBy) === user._id);
  const pending = isPending(row?.approvalStatus);
  const canEdit = Boolean(row) && pending && (can(access, 'LV-REQ', 'edit') || (mine && can(access, 'SS-LV', 'edit')));
  const canDelete = Boolean(row) && (can(access, 'LV-REQ', 'delete') || (mine && pending && row?.approvalStatus === 'inprocessing' && can(access, 'SS-LV', 'delete')));
  const canDecide = Boolean(row) && pending && !mine && can(access, 'LV-REQ', 'approve');

  async function onDelete() {
    const yes = await confirm({
      title: 'Delete this leave request?',
      body: 'The request is withdrawn and cannot be brought back.',
      confirmLabel: 'Delete',
      variant: 'danger',
    });
    if (yes) remove.mutate();
  }

  return (
    <ScreenFrame
      title="Leave Request"
      subtitle={row ? personName(row.requestedBy) : undefined}
      onRefresh={() => void q.refetch()}
      refreshing={q.isRefetching}
    >
      {q.isPending ? (
        <Skeleton height={300} label="Loading leave request" />
      ) : q.error ? (
        <ErrorBox message={q.error.message} onRetry={() => void q.refetch()} />
      ) : !row ? (
        <EmptyState title="Leave request not found">It may have been withdrawn or deleted.</EmptyState>
      ) : (
        <>
          <Card>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <SectionTitle>{daysLabel(leaveDays(row.startDate, row.endDate))}</SectionTitle>
              </View>
              <Badge tone={approvalTone(row.approvalStatus)}>{approvalLabel(row.approvalStatus)}</Badge>
            </View>
            <DetailRow label="Requested User" value={personName(row.requestedBy)} />
            <DetailRow label="Start Date" value={formatDate(row.startDate)} />
            <DetailRow label="End Date" value={formatDate(row.endDate)} />
            <DetailRow label="Requested On" value={formatDateTime(row.createdAt)} />
            <NoteBlock label="Reason" text={row.reason} />
          </Card>
          <Card>
            <SectionTitle>Approval</SectionTitle>
            <DetailRow label="Approval Status" value={<Badge tone={approvalTone(row.approvalStatus)}>{approvalLabel(row.approvalStatus)}</Badge>} />
            <DetailRow label="Approved By" value={row.approvedBy ? personName(row.approvedBy) : 'Nil'} />
            <DetailRow label="Approval Remarks" value={nil(row.approvalRemarks)} />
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
                  <Button label="Edit" variant="outline" onPress={() => router.push({ pathname: '/leave/new', params: { id } })} />
                </ActionCell>
              ) : null}
            </ActionRow>
          ) : null}

          <DecideSheet
            key={deciding ?? 'closed'}
            open={deciding !== null}
            decision={deciding ?? 'yes'}
            title={deciding === 'no' ? 'Reject leave request' : 'Approve leave request'}
            busy={decide.isPending}
            onSubmit={(remarks) => deciding && decide.mutate({ decision: deciding, remarks })}
            onClose={() => setDeciding(null)}
          />
        </>
      )}
    </ScreenFrame>
  );
}
