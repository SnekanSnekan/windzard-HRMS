import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { isPending, leaveKeys, listLeaveRequests, type LeaveRequest } from '../src/api/leave';
import { listPayslipRequests, payslipRequestKeys, type PayslipRequest } from '../src/api/payslip-requests';
import { ScreenFrame } from '../src/components/screen-frame';
import { can } from '../src/lib/can';
import { useAccess } from '../src/lib/session';
import { EmptyState, ErrorBox, Segmented, Skeleton } from '../src/ui/components';
import { LeaveRow, PayslipRequestRow } from '../src/ui/request-parts';

// Approvals: everyone's leave and payslip requests for an approver (LV-REQ:approve /
// PY-REQ:approve), Pending (oldest first, the queue) or Completed (newest decision first).
// A row opens the request, where Approve / Reject live.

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
  const [tab, setTab] = useState<Tab>('pending');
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
    >
      {!canLeave && !canPayslip ? (
        <EmptyState title="Nothing to approve">Your role does not decide leave or payslip requests.</EmptyState>
      ) : (
        <>
          <Segmented options={TABS} value={tab} onChange={setTab} />
          {loading ? (
            <View style={{ gap: 10 }}>
              <Skeleton label="Loading approvals" />
              <Skeleton />
              <Skeleton />
            </View>
          ) : error ? (
            <ErrorBox message={error.message} onRetry={refetch} />
          ) : items.length ? (
            <View style={{ gap: 10 }}>
              {items.map((x) =>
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
