import { useInfiniteQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { internshipKeys, letterTitle, listInternships } from '../../src/api/internships';
import { ScreenFrame } from '../../src/components/screen-frame';
import { canAny } from '../../src/lib/can';
import { formatDate } from '../../src/lib/format';
import { useAccess } from '../../src/lib/session';
import { useColors } from '../../src/theme/theme';
import { type } from '../../src/theme/type';
import { Badge, Button, EmptyState, ErrorBox, ListItem, Skeleton, TextField } from '../../src/ui/components';
import { HeaderPill } from '../../src/ui/request-parts';

// Internships — the web's /internships: search and the list (name, email, mobile, letter type,
// completion date). LT-ISS:view sees every letter, SS-LTR:view their own.

export default function InternshipsScreen() {
  const c = useColors();
  const router = useRouter();
  const access = useAccess();
  const canView = canAny(access, ['LT-ISS:view', 'SS-LTR:view']);
  const canCreate = canAny(access, ['LT-ISS:create']);

  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setQ(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  const list = useInfiniteQuery({
    queryKey: internshipKeys.list(q),
    queryFn: ({ pageParam }) => listInternships(q, pageParam),
    initialPageParam: 1,
    getNextPageParam: (last, pages) => (pages.reduce((n, p) => n + p.rows.length, 0) < last.total ? last.page + 1 : undefined),
    enabled: canView,
  });
  const rows = list.data?.pages.flatMap((p) => p.rows) ?? [];
  const total = list.data?.pages[0]?.total ?? 0;

  if (!canView) {
    return (
      <ScreenFrame title="Internships">
        <EmptyState title="No access">You don't have permission to view Internships.</EmptyState>
      </ScreenFrame>
    );
  }

  return (
    <ScreenFrame
      title="Internships"
      subtitle="Internship joining and completion letters"
      onRefresh={() => void list.refetch()}
      refreshing={list.isRefetching}
      headerRight={canCreate ? <HeaderPill label="Add Internship" onPress={() => router.push('/internships/new')} /> : undefined}
    >
      <TextField label="Search" value={search} onChangeText={setSearch} placeholder="Name, institution, register number" autoCapitalize="none" />
      {list.isPending ? (
        <>
          <Skeleton label="Loading internships" />
          <Skeleton />
          <Skeleton />
        </>
      ) : list.isError ? (
        <ErrorBox message={list.error.message} onRetry={() => void list.refetch()} />
      ) : !rows.length ? (
        <EmptyState title="No internships">{q ? 'Nothing matches your search.' : 'Internship letters appear here.'}</EmptyState>
      ) : (
        <View style={{ gap: 10 }}>
          <Text style={[type.meta, { color: c['ink-muted'] }]}>
            {total} letter{total === 1 ? '' : 's'}
          </Text>
          {rows.map((r) => {
            const u = r.user;
            const name = `${u?.firstName ?? ''} ${u?.lastName ?? ''}`.trim() || u?.email || 'Intern';
            const meta = [u?.mobileNumber, r.completionDate ? `Completion ${formatDate(r.completionDate)}` : ''].filter(Boolean).join(' · ');
            const kind = letterTitle(r.internshipLetterType);
            return (
              <ListItem
                key={r._id}
                title={name}
                subtitle={u?.email || undefined}
                meta={meta || undefined}
                right={<Badge tone={kind === 'Completion Letter' ? 'success' : 'info'}>{kind.replace(' Letter', '')}</Badge>}
                onPress={() => router.push({ pathname: '/internships/[id]', params: { id: r._id } })}
                accessibilityLabel={`${name}, ${kind}`}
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
