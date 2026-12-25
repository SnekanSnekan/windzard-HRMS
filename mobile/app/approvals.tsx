import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { decideLeaveRequest, isPending, leaveKeys, listLeaveRequests, ownerId, type LeaveRequest } from '../src/api/leave';
import { listPayslipRequests, payslipRequestKeys, type PayslipRequest } from '../src/api/payslip-requests';
import { Icon } from '../src/components/icon';
import { ScreenFrame } from '../src/components/screen-frame';
import { can } from '../src/lib/can';
import { useAccess, useUser } from '../src/lib/session';
import { useColors } from '../src/theme/theme';
import { type } from '../src/theme/type';
import { Button, EmptyState, ErrorBox, Segmented, Skeleton, useConfirm, useToast } from '../src/ui/components';
import { Pager, usePagedRows } from '../src/ui/pagination';
import { HeaderPill, LeaveRow, PayslipRequestRow } from '../src/ui/request-parts';

// Approvals: everyone's leave and payslip requests for an approver (LV-REQ:approve /
// PY-REQ:approve), Pending (oldest first, the queue) or Completed (newest decision first).
// A row opens the request, where Approve / Reject live. "Select" on the Pending tab ticks
// several leave requests to approve or reject together (the web's bulk approve); an approver's
// own request is never offered, as the server would refuse it.

type Item =
  | { kind: 'leave'; row: LeaveRequest; at: string }
  | { kind: 'payslip'; row: PayslipRequest; at: string };

type Tab = 'pending' | 'completed';
const TABS = [
  { id: 'pending', label: 'Pending' },
  { id: 'completed', label: 'Completed' },
] as const;

export default function ApprovalsScreen() {
  const router = useRouter();
  const access = useAccess();
  const me = useUser();
  const c = useColors();
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const [tab, setTab] = useState<Tab>('pending');
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const canLeave = can(access, 'LV-REQ', 'approve');
  const canPayslip = can(access, 'PY-REQ', 'approve');

  const leave = useQuery({
    queryKey: leaveKeys.list('all', undefined),
    queryFn: () => listLeaveRequests('all'),
    enabled: canLeave,
  });
  const payslip = useQuery({
    queryKey: payslipRequestKeys.list('all', undefined),
    queryFn: () => listPayslipRequests('all'),
    enabled: canPayslip,
  });

  const loading = (canLeave && leave.isPending) || (canPayslip && payslip.isPending);
  const error = leave.error ?? payslip.error;
  const refetch = () => {
    if (canLeave) void leave.refetch();
    if (canPayslip) void payslip.refetch();
  };

  const items: Item[] = [
    ...(canLeave ? (leave.data ?? []) : []).map((row) => ({
      kind: 'leave' as const,
      row,
      pending: isPending(row.approvalStatus),
      at: (isPending(row.approvalStatus) ? row.createdAt : row.updatedAt) ?? '',
    })),
    ...(canPayslip ? (payslip.data ?? []) : []).map((row) => ({
      kind: 'payslip' as const,
      row,
      pending: isPending(row.status),
      at: (isPending(row.status) ? row.createdAt : row.updatedAt) ?? '',
    })),
  ]
    .filter((x) => (tab === 'pending' ? x.pending : !x.pending))
    .sort((a, b) => (tab === 'pending' ? a.at.localeCompare(b.at) : b.at.localeCompare(a.at)));

  const list = usePagedRows(items, tab);

  // the leave requests a bulk decision may take: pending, and not the approver's own
  const bulkRows =
    canLeave && tab === 'pending'
      ? (leave.data ?? []).filter((r) => isPending(r.approvalStatus) && ownerId(r.requestedBy) !== me?._id)
      : [];
  const pickedIds = picked.filter((id) => bulkRows.some((r) => r._id === id));
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const stopSelecting = () => {
    setSelecting(false);
    setPicked([]);
  };

  const bulk = useMutation({
    mutationFn: async (decision: 'yes' | 'no') => {
      let done = 0;
      for (const id of pickedIds) {
        try {
          await decideLeaveRequest(id, decision, '', me?._id ?? '');
        } catch (e) {
          throw new Error(`${done} of ${pickedIds.length} saved. ${(e as Error).message}`);
        }
        done++;
      }
      return done;
    },
    onSuccess: (n, decision) => {
      toast(`${n} leave request${n === 1 ? '' : 's'} ${decision === 'yes' ? 'approved' : 'rejected'}`);
      stopSelecting();
    },
    onError: (e: Error) => toast(e.message, 'danger'),
    onSettled: () => void qc.invalidateQueries({ queryKey: leaveKeys.all }),
  });

  async function decideAll(decision: 'yes' | 'no') {
    const n = pickedIds.length;
    const ok = await confirm({
      title: `${decision === 'yes' ? 'Approve' : 'Reject'} ${n} leave request${n === 1 ? '' : 's'}?`,
      body: 'You are recorded as the approver on each one.',
      confirmLabel: decision === 'yes' ? 'Approve' : 'Reject',
      variant: decision === 'yes' ? 'primary' : 'danger',
    });
    if (ok) bulk.mutate(decision);
  }

  const pendingCount = [
    ...(canLeave ? (leave.data ?? []).map((r) => r.approvalStatus) : []),
    ...(canPayslip ? (payslip.data ?? []).map((r) => r.status) : []),
  ].filter(isPending).length;

  return (
    <ScreenFrame
      title="Approvals"
      subtitle={loading ? 'Leave and payslip requests' : `${pendingCount} waiting for a decision`}
      back={false}
      onRefresh={refetch}
      refreshing={leave.isRefetching || payslip.isRefetching}
      titleRight={
        selecting ? (
          <HeaderPill label="Cancel" onPress={stopSelecting} />
        ) : bulkRows.length > 0 ? (
          <HeaderPill label="Select" onPress={() => setSelecting(true)} />
        ) : undefined
      }
      footer={
        selecting ? (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Button
                label={`Reject (${pickedIds.length})`}
                variant="danger"
                disabled={!pickedIds.length || bulk.isPending}
                onPress={() => void decideAll('no')}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Button
                label={`Approve (${pickedIds.length})`}
                busy={bulk.isPending}
                disabled={!pickedIds.length}
                onPress={() => void decideAll('yes')}
              />
            </View>
          </View>
        ) : undefined
      }
    >
      {!canLeave && !canPayslip ? (
        <EmptyState title="Nothing to approve">Your role does not decide leave or payslip requests.</EmptyState>
      ) : (
        <>
          <Segmented
            options={TABS}
            value={tab}
            onChange={(t) => {
              stopSelecting();
              setTab(t);
            }}
          />
          {selecting ? (
            <View style={{ gap: 10 }}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setPicked(pickedIds.length === bulkRows.length ? [] : bulkRows.map((r) => r._id))}
                style={{ alignSelf: 'flex-start', paddingVertical: 4 }}
              >
                <Text style={[type.meta, { color: c.primary }]}>
                  {pickedIds.length === bulkRows.length ? 'Clear all' : `Select all (${bulkRows.length})`}
                </Text>
              </Pressable>
              {bulkRows.map((row) => {
                const on = pickedIds.includes(row._id);
                return (
                  <View key={row._id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <Pressable
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: on }}
                      accessibilityLabel="Select leave request"
                      onPress={() => toggle(row._id)}
                      hitSlop={8}
                      style={{
                        width: 24,
                        height: 24,
                        borderRadius: 12,
                        borderWidth: 2,
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderColor: on ? c.primary : c['ink-muted'],
                        backgroundColor: on ? c.primary : 'transparent',
                      }}
                    >
                      {on ? <Icon name="check" size={14} color="#ffffff" /> : null}
                    </Pressable>
                    <View style={{ flex: 1 }}>
                      <LeaveRow row={row} showPerson onPress={() => toggle(row._id)} />
                    </View>
                  </View>
                );
              })}
            </View>
          ) : loading ? (
            <View style={{ gap: 10 }}>
              <Skeleton label="Loading approvals" />
              <Skeleton />
              <Skeleton />
            </View>
          ) : error ? (
            <ErrorBox message={error.message} onRetry={refetch} />
          ) : items.length ? (
            <View style={{ gap: 10 }}>
              {list.rows.map((x) =>
                x.kind === 'leave' ? (
                  <LeaveRow
                    key={`l-${x.row._id}`}
                    row={x.row}
                    showPerson
                    onPress={() => router.push({ pathname: '/leave/[id]', params: { id: x.row._id } })}
                  />
                ) : (
                  <PayslipRequestRow
                    key={`p-${x.row._id}`}
                    row={x.row}
                    showPerson
                    onPress={() => router.push({ pathname: '/payslip-requests/[id]', params: { id: x.row._id } })}
                  />
                ),
              )}
              <Pager {...list.pager} />
            </View>
          ) : (
            <EmptyState title={tab === 'pending' ? 'All caught up' : 'No decisions yet'}>
              {tab === 'pending' ? 'No request is waiting for you.' : 'Requests you approve or reject show here.'}
            </EmptyState>
          )}
        </>
      )}
    </ScreenFrame>
  );
}
