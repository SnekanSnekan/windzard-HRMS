import { useQueryClient } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { attendanceKeys } from '../src/api/attendance';
import { formatTime } from '../src/lib/format';
import { fullName, initials, refName } from '../src/api/types';
import { useTeamToday, type TeamMember } from '../src/api/team';
import { Timeline } from '../src/components/attendance-timeline';
import { ScreenFrame } from '../src/components/screen-frame';
import { Avatar } from '../src/components/ui';
import { Pager, usePagedRows } from '../src/ui/pagination';
import { Badge, EmptyState, ErrorBox, ListItem, Segmented, Sheet, Skeleton } from '../src/ui/components';

// Approvers: who is in today. "In" counts anyone who punched Office In (still working or closed).

type Tab = 'in' | 'not';

const BADGE: Record<TeamMember['state'], { label: string; tone: 'success' | 'neutral' | 'warning' | 'danger' | 'info' }> = {
  in: { label: 'Present', tone: 'success' },
  closed: { label: 'Office Out', tone: 'neutral' },
  leave: { label: 'On Leave', tone: 'warning' },
  absent: { label: 'Absent', tone: 'danger' },
  out: { label: 'Not in', tone: 'info' },
};

export default function TeamScreen() {
  const { members, isLoading, error, refetch, isRefetching } = useTeamToday();
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>('in');
  const [open, setOpen] = useState<TeamMember | null>(null);

  // fresh every time the page is shown, coming Back to it included; a load already running is not repeated
  useFocusEffect(
    useCallback(() => {
      for (const queryKey of [attendanceKeys.today, ['users', 'all']]) void qc.invalidateQueries({ queryKey }, { cancelRefetch: false });
    }, [qc]),
  );

  const inside = members.filter((m) => m.state === 'in' || m.state === 'closed');
  const rest = members.filter((m) => !(m.state === 'in' || m.state === 'closed'));
  const list = usePagedRows(tab === 'in' ? inside : rest, tab);

  return (
    <ScreenFrame
      title="Team"
      subtitle={isLoading ? 'Today' : `Today · ${inside.length} in, ${rest.length} not in`}
      back={false}
      onRefresh={() => void refetch()}
      refreshing={isRefetching}
    >
      <Segmented
        options={[
          { id: 'in', label: `In (${inside.length})` },
          { id: 'not', label: `Not in (${rest.length})` },
        ]}
        value={tab}
        onChange={setTab}
      />
      {isLoading ? (
        <>
          <Skeleton />
          <Skeleton />
          <Skeleton />
        </>
      ) : error ? (
        <ErrorBox message={error.message} onRetry={() => void refetch()} />
      ) : !list.rows.length ? (
        <EmptyState title={tab === 'in' ? 'Nobody has punched in yet' : 'Everyone is in'} />
      ) : (
        <>
          {list.rows.map((m) => {
            const b = BADGE[m.state];
            const role = [refName(m.user.designation), refName(m.user.department)].filter(Boolean).join(' · ');
            return (
              <ListItem
                key={m.user._id}
                left={<Avatar initials={initials(m.user)} />}
                title={fullName(m.user)}
                subtitle={role || m.user.email}
                meta={m.record?.officeIn ? `In ${formatTime(m.record.officeIn)}${m.record.officeOut ? ` · Out ${formatTime(m.record.officeOut)}` : ''}` : undefined}
                right={<Badge tone={b.tone}>{b.label}</Badge>}
                {...(m.record ? { onPress: () => setOpen(m) } : {})}
                accessibilityLabel={`${fullName(m.user)}, ${b.label}`}
              />
            );
          })}
          <Pager {...list.pager} />
        </>
      )}
      <Sheet open={Boolean(open)} title={open ? fullName(open.user) : ''} onClose={() => setOpen(null)}>
        {open?.record ? <Timeline record={open.record} /> : null}
      </Sheet>
    </ScreenFrame>
  );
}
