import { useInfiniteQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { jobKeys, listJobs } from '../../src/api/jobs';
import { ScreenFrame } from '../../src/components/screen-frame';
import { jobLine, jobStatusLabel, jobStatusTone } from '../../src/jobs/parts';
import { canAny } from '../../src/lib/can';
import { formatDate } from '../../src/lib/format';
import { useAccess } from '../../src/lib/session';
import { useColors } from '../../src/theme/theme';
import { type } from '../../src/theme/type';
import { Badge, Button, EmptyState, ErrorBox, ListItem, Segmented, Skeleton, TextField } from '../../src/ui/components';
import { HeaderPill } from '../../src/ui/request-parts';

// Job Postings — the web's /jobs (RC-JOB:view): search, Open / Closed, and each posting's
// applicant count. "Add Job" for RC-JOB:create.

type StatusTab = 'all' | 'open' | 'closed';
const TABS = [
  { id: 'all' as const, label: 'All' },
  { id: 'open' as const, label: 'Open' },
  { id: 'closed' as const, label: 'Closed' },
];

export default function JobsScreen() {
  const c = useColors();
  const router = useRouter();
  const access = useAccess();
  const canView = canAny(access, ['RC-JOB:view']);
  const canCreate = canAny(access, ['RC-JOB:create']);
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [tab, setTab] = useState<StatusTab>('all');

  useEffect(() => {
    const t = setTimeout(() => setQ(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  const status = tab === 'all' ? '' : tab;
  const list = useInfiniteQuery({
    queryKey: jobKeys.list(q, status),
    queryFn: ({ pageParam }) => listJobs(q, status, pageParam),
    initialPageParam: 1,
    getNextPageParam: (last, pages) => (pages.reduce((n, p) => n + p.rows.length, 0) < last.total ? last.page + 1 : undefined),
    enabled: canView,
  });
  const rows = list.data?.pages.flatMap((p) => p.rows) ?? [];
  const total = list.data?.pages[0]?.total ?? 0;

  if (!canView) {
    return (
      <ScreenFrame title="Job Postings">
        <EmptyState title="No access">You don't have permission to view Job Postings.</EmptyState>
      </ScreenFrame>
    );
  }

  return (
    <ScreenFrame
      title="Job Postings"
      subtitle="Openings and their applicants"
      onRefresh={() => void list.refetch()}
      refreshing={list.isRefetching}
      headerRight={canCreate ? <HeaderPill label="Add Job" onPress={() => router.push('/jobs/new')} /> : undefined}
    >
      <TextField label="Search" value={search} onChangeText={setSearch} placeholder="Role, location, experience" autoCapitalize="none" />
      <Segmented options={TABS} value={tab} onChange={setTab} />

      {list.isPending ? (
        <>
          <Skeleton label="Loading jobs" />
          <Skeleton />
        </>
      ) : list.isError ? (
        <ErrorBox message={list.error.message} onRetry={() => void list.refetch()} />
      ) : !rows.length ? (
        <EmptyState title="No job postings">{q || status ? 'Nothing matches your filters.' : 'Postings you add appear here.'}</EmptyState>
      ) : (
        <View style={{ gap: 10 }}>
          <Text style={[type.meta, { color: c['ink-muted'] }]}>
            {total} job{total === 1 ? '' : 's'}
          </Text>
          {rows.map((j) => {
            const count = j.applicationCount ?? 0;
            const meta = [`${count} applicant${count === 1 ? '' : 's'}`, j.deadline ? `Deadline ${formatDate(j.deadline)}` : ''].filter(Boolean).join(' · ');
            return (
              <ListItem
                key={j._id}
                title={j.role || 'Untitled role'}
                subtitle={jobLine(j) || undefined}
                meta={meta}
                right={<Badge tone={jobStatusTone(j.status)}>{jobStatusLabel(j.status)}</Badge>}
                onPress={() => router.push({ pathname: '/jobs/[id]', params: { id: j._id } })}
                accessibilityLabel={`${j.role ?? 'Job'}, ${jobStatusLabel(j.status)}, ${meta}`}
              />
            );
          })}
          {list.hasNextPage ? (
            <Button label="Load more" variant="outline" busy={list.isFetchingNextPage} onPress={() => void list.fetchNextPage()} />
          ) : null}
        </View>
      )}
    </ScreenFrame>
  );
}
