import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { leaveKeys, listLeaveRequests, STATUS_FILTERS, type StatusFilter } from '../src/api/leave';
import { listPayslipRequests, payslipRequestKeys } from '../src/api/payslip-requests';
import { ScreenFrame } from '../src/components/screen-frame';
import { canAny } from '../src/lib/can';
import { useAccess, useUser } from '../src/lib/session';
import { Chip, EmptyState, ErrorBox, Segmented, Skeleton } from '../src/ui/components';
import { Pager, usePagedRows } from '../src/ui/pagination';
import { HeaderPill, LeaveRow, PayslipRequestRow } from '../src/ui/request-parts';

// Requests: the signed-in person's own Leave Requests and Payslip Requests (SS-LV / SS-PSL, or
// LV-REQ / PY-REQ), with the web's status filter. Approvers decide everyone's in Approvals.

type Tab = 'leave' | 'payslip';

export default function RequestsScreen() {
  const router = useRouter();
  const access = useAccess();
  const user = useUser();
  const canLeave = canAny(access, ['SS-LV:view', 'LV-REQ:view']);
  const canPayslip = canAny(access, ['SS-PSL:view', 'PY-REQ:view']);
  const tabs = [
    ...(canLeave ? [{ id: 'leave' as const, label: 'Leave Requests' }] : []),
    ...(canPayslip ? [{ id: 'payslip' as const, label: 'Payslip Requests' }] : []),
  ];
  // the drawer opens a tab directly (/requests?tab=payslip), as the web has two separate pages
  const { tab: asked } = useLocalSearchParams<{ tab?: string }>();
  const [picked, setTab] = useState<Tab>(asked === 'payslip' ? 'payslip' : 'leave');
  useEffect(() => {
    if (asked === 'leave' || asked === 'payslip') setTab(asked);
  }, [asked]);
  const tab: Tab = tabs.some((t) => t.id === picked) ? picked : (tabs[0]?.id ?? 'leave');
  const [status, setStatus] = useState<StatusFilter>('all');

  const leave = useQuery({
    queryKey: [...leaveKeys.list('mine', user?._id), status],
    queryFn: () => listLeaveRequests('mine', user?._id, status),
    enabled: canLeave && tab === 'leave' && Boolean(user),
  });
  const payslip = useQuery({
    queryKey: [...payslipRequestKeys.list('mine', user?._id), status],
    queryFn: () => listPayslipRequests('mine', user?._id, status),
    enabled: canPayslip && tab === 'payslip' && Boolean(user),
  });
  const active = tab === 'leave' ? leave : payslip;
  const leaveList = usePagedRows(leave.data ?? [], status);
  const payslipList = usePagedRows(payslip.data ?? [], status);

  const canCreate =
    tab === 'leave' ? canAny(access, ['SS-LV:create', 'LV-REQ:create']) : canAny(access, ['SS-PSL:create', 'PY-REQ:create']);

  return (
    <ScreenFrame
      title="Requests"
      subtitle={tab === 'leave' ? 'Your leave requests' : 'Your payslip requests'}
      back={false}
      onRefresh={() => void active.refetch()}
      refreshing={active.isRefetching}
      titleRight={
        canCreate ? (
          <HeaderPill label="New" onPress={() => router.push(tab === 'leave' ? '/leave/new' : '/payslip-requests/new')} />
        ) : undefined
      }
    >
      {!tabs.length ? (
        <EmptyState title="No requests here">Your role has no leave or payslip requests.</EmptyState>
      ) : (
        <>
          {tabs.length > 1 ? <Segmented options={tabs} value={tab} onChange={setTab} /> : null}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {STATUS_FILTERS.map((f) => (
              <Chip key={f.id} label={f.label} selected={status === f.id} onPress={() => setStatus(f.id)} />
            ))}
          </ScrollView>
          {active.isPending ? (
            <View style={{ gap: 10 }}>
              <Skeleton label="Loading requests" />
              <Skeleton />
              <Skeleton />
            </View>
          ) : active.error ? (
            <ErrorBox message={active.error.message} onRetry={() => void active.refetch()} />
          ) : tab === 'leave' ? (
            leave.data?.length ? (
              <View style={{ gap: 10 }}>
                {leaveList.rows.map((row) => (
                  <LeaveRow key={row._id} row={row} onPress={() => router.push({ pathname: '/leave/[id]', params: { id: row._id } })} />
                ))}
                <Pager {...leaveList.pager} />
              </View>
            ) : (
              <EmptyState title="No leave requests">
                {status === 'all' ? 'Tap New to request leave.' : 'Nothing matches this filter.'}
              </EmptyState>
            )
          ) : payslip.data?.length ? (
            <View style={{ gap: 10 }}>
              {payslipList.rows.map((row) => (
                <PayslipRequestRow
                  key={row._id}
                  row={row}
                  onPress={() => router.push({ pathname: '/payslip-requests/[id]', params: { id: row._id } })}
                />
              ))}
              <Pager {...payslipList.pager} />
            </View>
          ) : (
            <EmptyState title="No payslip requests">
              {status === 'all' ? 'Tap New to ask for a payslip.' : 'Nothing matches this filter.'}
            </EmptyState>
          )}
        </>
      )}
    </ScreenFrame>
  );
}
