import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { listTasks, shown, statusLabel, taskKeys, taskTone, type Task } from '../src/api/tasks';
import { ScreenFrame } from '../src/components/screen-frame';
import { canAny } from '../src/lib/can';
import { formatDate } from '../src/lib/format';
import { useAccess, useUser } from '../src/lib/session';
import { Badge, Chip, EmptyState, ErrorBox, ListItem, Skeleton } from '../src/ui/components';
import { HeaderPill } from '../src/ui/request-parts';

// Tasks (web: /tasks for TK-TSK, /employee/tasks for SS-TSK): recruitment candidates assigned
// to a recruiter. Status chips filter by the web's status names present in the list.

const ALL = '__all__';

const subtitleOf = (t: Task) => {
  const bits = [t.client?.clientName, shown(t.candidatePhone)].filter(Boolean);
  return bits.length ? bits.join(' · ') : 'Nil';
};

const metaOf = (t: Task, showPerson: boolean) => {
  const bits: string[] = [];
  if (t.statusInterviewDate) bits.push(`Interview Date ${formatDate(t.statusInterviewDate)}`);
  if (showPerson && t.assignedTo) bits.push(`Assigned To ${`${t.assignedTo.firstName ?? ''} ${t.assignedTo.lastName ?? ''}`.trim()}`);
  return bits.length ? bits.join(' · ') : undefined;
};

export default function TasksScreen() {
  const router = useRouter();
  const user = useUser();
  const access = useAccess();
  const allRows = canAny(access, ['TK-TSK:view']);
  const canCreate = canAny(access, ['SS-TSK:create', 'TK-TSK:create']);
  const scope = allRows ? 'all' : 'mine';
  const [status, setStatus] = useState<string>(ALL);

  const q = useQuery({
    queryKey: taskKeys.list(scope),
    queryFn: () => listTasks(scope, user?._id),
    enabled: allRows || Boolean(user?._id),
  });

  // the statuses that occur, in the web's wording (tidied of stray spaces), most common first
  const statuses = useMemo(() => {
    const counts = new Map<string, number>();
    for (const t of q.data ?? []) {
      const label = statusLabel(t.taskStatus);
      if (label) counts.set(label, (counts.get(label) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([label]) => label);
  }, [q.data]);

  const rows = useMemo(
    () => (status === ALL ? q.data ?? [] : (q.data ?? []).filter((t) => statusLabel(t.taskStatus) === status)),
    [q.data, status],
  );

  return (
    <ScreenFrame
      title="Tasks"
      subtitle={allRows ? 'All tasks' : 'Tasks assigned to you'}
      onRefresh={() => void q.refetch()}
      refreshing={q.isRefetching}
      headerRight={canCreate ? <HeaderPill label="New" onPress={() => router.push('/tasks/new')} /> : undefined}
    >
      {q.isPending ? (
        <>
          <Skeleton height={40} label="Loading tasks" />
          <Skeleton />
          <Skeleton />
          <Skeleton />
        </>
      ) : q.isError ? (
        <ErrorBox message={q.error.message} onRetry={() => void q.refetch()} />
      ) : !q.data.length ? (
        <EmptyState title="No tasks yet">Candidates assigned to you appear here.</EmptyState>
      ) : (
        <>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            accessibilityRole="radiogroup"
            accessibilityLabel="Filter by status"
            contentContainerStyle={s.chips}
            style={s.chipRow}
          >
            <Chip label={`All (${q.data.length})`} selected={status === ALL} onPress={() => setStatus(ALL)} />
            {statuses.map((label) => (
              <Chip key={label} label={label} selected={status === label} onPress={() => setStatus(label)} />
            ))}
          </ScrollView>

          {!rows.length ? (
            <EmptyState title="No tasks">No task has this status.</EmptyState>
          ) : (
            <View style={{ gap: 10 }}>
              {rows.map((t) => {
                const label = statusLabel(t.taskStatus) || 'Nil';
                return (
                  <ListItem
                    key={t._id}
                    title={t.candidateName || 'Nil'}
                    subtitle={subtitleOf(t)}
                    meta={metaOf(t, allRows)}
                    right={<Badge tone={taskTone(t.taskStatus)}>{label}</Badge>}
                    onPress={() => router.push({ pathname: '/tasks/[id]', params: { id: t._id } })}
                    accessibilityLabel={`${t.candidateName ?? 'Candidate'}, ${t.client?.clientName ?? 'no client'}, status ${label}`}
                  />
                );
              })}
            </View>
          )}
        </>
      )}
    </ScreenFrame>
  );
}

const s = StyleSheet.create({
  chipRow: { marginHorizontal: -16, flexGrow: 0 },
  chips: { gap: 8, paddingHorizontal: 16 },
});
