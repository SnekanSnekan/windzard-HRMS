import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { SelectField } from '../src/admin/form-parts';
import { listEveryTask, listTasks, listTaskStatuses, shown, statusLabel, taskKeys, taskTone, type Task } from '../src/api/tasks';
import { ScreenFrame } from '../src/components/screen-frame';
import { canAny } from '../src/lib/can';
import { formatDate } from '../src/lib/format';
import { useAccess, useUser } from '../src/lib/session';
import { useColors } from '../src/theme/theme';
import { type } from '../src/theme/type';
import { Badge, EmptyState, ErrorBox, ListItem, Skeleton } from '../src/ui/components';
import { Pager, usePagedQuery, usePagedRows } from '../src/ui/pagination';
import { HeaderPill } from '../src/ui/request-parts';
import { SearchBox } from '../src/ui/search-filter-bar';

// Tasks (web: /tasks for TK-TSK, /employee/tasks for SS-TSK): recruitment candidates assigned
// to a recruiter. The search box and the Status select look through every task on the server,
// not only the ones already loaded.

const subtitleOf = (t: Task) => {
  const bits = [t.client?.clientName, shown(t.candidatePhone)].filter(Boolean);
  return bits.length ? bits.join(' · ') : undefined;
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
  const c = useColors();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  /** A status label; '' is All. */
  const [status, setStatus] = useState('');
  const enabled = allRows || Boolean(user?._id);

  // search as you type, a moment after the last key
  useEffect(() => {
    const t = setTimeout(() => setQuery(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  const stats = useQuery({ queryKey: taskKeys.stats(scope), queryFn: () => listTaskStatuses(scope, user?._id), enabled });
  // the statuses in use, most common first; one label can be stored in several spellings (stray spaces)
  const statuses = useMemo(() => {
    const byLabel = new Map<string, { count: number; stored: Set<string> }>();
    for (const raw of stats.data ?? []) {
      const label = statusLabel(raw);
      if (!raw || !label) continue;
      const entry = byLabel.get(label) ?? { count: 0, stored: new Set<string>() };
      entry.count++;
      entry.stored.add(raw);
      byLabel.set(label, entry);
    }
    return byLabel;
  }, [stats.data]);
  const options = useMemo(
    () => [
      { value: '', label: stats.data ? `All (${stats.data.length})` : 'All' },
      ...[...statuses.entries()].sort((a, b) => b[1].count - a[1].count).map(([label, { count }]) => ({ value: label, label: `${label} (${count})` })),
    ],
    [stats.data, statuses],
  );

  const filters = { q: query, statuses: status ? [...(statuses.get(status)?.stored ?? [status])] : [] };
  /*
   * The server matches part of a status, so "Pending" also finds "Offer Pending" and its pages would
   * hold the wrong tasks. For such a status every match is read and the exact ones are paged here.
   */
  const partial = status !== '' && [...statuses.keys()].some((s) => s !== status && s.toLowerCase().includes(status.toLowerCase()));
  const paged = usePagedQuery({
    queryKey: taskKeys.list(scope, filters),
    queryFn: (page, size) => listTasks(scope, user?._id, filters, page, size),
    enabled: enabled && !partial,
  });
  const every = useQuery({
    queryKey: [...taskKeys.list(scope, filters), 'every'],
    queryFn: () => listEveryTask(scope, user?._id, filters),
    enabled: enabled && partial,
  });
  const exact = usePagedRows(
    (every.data ?? []).filter((t) => statusLabel(t.taskStatus) === status),
    `${query}|${status}`,
  );
  const q = partial ? every : paged;
  const { rows, pager } = partial ? exact : paged;

  const open = (t: Task) => {
    qc.setQueryData(taskKeys.one(t._id), t); // the task page starts from this copy
    router.push({ pathname: '/tasks/[id]', params: { id: t._id } });
  };

  return (
    <ScreenFrame
      title="Tasks"
      subtitle={allRows ? 'All tasks' : 'Tasks assigned to you'}
      onRefresh={() => void Promise.all([q.refetch(), stats.refetch()])}
      refreshing={q.isRefetching}
      titleRight={canCreate ? <HeaderPill label="New" onPress={() => router.push('/tasks/new')} /> : undefined}
    >
      <SearchBox
        label="Search tasks"
        placeholder="Name, phone, email, client, status"
        value={search}
        onChangeText={setSearch}
        onClear={() => {
          setSearch('');
          setQuery('');
        }}
      />
      <SelectField label="Status" value={status} options={options} placeholder="All" onChange={setStatus} />

      {q.isPending ? (
        <>
          <Skeleton label="Loading tasks" />
          <Skeleton />
          <Skeleton />
        </>
      ) : q.isError ? (
        <ErrorBox message={q.error?.message ?? 'Something went wrong'} onRetry={() => void q.refetch()} />
      ) : !rows.length ? (
        query || status ? (
          <EmptyState title="No tasks">Nothing matches your search or status.</EmptyState>
        ) : (
          <EmptyState title="No tasks yet">{allRows ? 'Tasks appear here.' : 'Candidates assigned to you appear here.'}</EmptyState>
        )
      ) : (
        <View style={{ gap: 10 }}>
          <Text style={[type.meta, { color: c['ink-muted'] }]}>
            {`${pager.total} ${pager.total === 1 ? 'task' : 'tasks'}`}
          </Text>
          {rows.map((t) => {
            const label = shown(statusLabel(t.taskStatus)) || '—';
            return (
              <ListItem
                key={t._id}
                title={shown(t.candidateName) || '—'}
                subtitle={subtitleOf(t)}
                meta={metaOf(t, allRows)}
                right={<Badge tone={taskTone(t.taskStatus)}>{label}</Badge>}
                onPress={() => open(t)}
                accessibilityLabel={`${t.candidateName ?? 'Candidate'}, ${t.client?.clientName ?? 'no client'}, status ${label}`}
              />
            );
          })}
          <Pager {...pager} />
        </View>
      )}
    </ScreenFrame>
  );
}
