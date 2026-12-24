import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { listOptions, listUsers, refLabel, userKeys, userName, userRights } from '../../src/api/users';
import { ScreenFrame } from '../../src/components/screen-frame';
import { formatDate } from '../../src/lib/format';
import { useAccess } from '../../src/lib/session';
import { useColors } from '../../src/theme/theme';
import { type } from '../../src/theme/type';
import { Badge, Button, EmptyState, ErrorBox, ListItem, Segmented, Skeleton, TextField } from '../../src/ui/components';
import { HeaderPill } from '../../src/ui/request-parts';
import { SelectField } from '../../src/users/controls';

// Users — the web's /users (HR-EMP:view): search, Active / Inactive, department, paged.
// Each row shows the web table's columns; "Add User" for HR-EMP:create.

type StatusTab = 'all' | 'active' | 'inactive';
const TABS = [
  { id: 'all' as const, label: 'All' },
  { id: 'active' as const, label: 'Active' },
  { id: 'inactive' as const, label: 'Inactive' },
];
const LIMIT = 20;

export default function UsersScreen() {
  const c = useColors();
  const router = useRouter();
  const rights = userRights(useAccess());
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [tab, setTab] = useState<StatusTab>('all');
  const [dept, setDept] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setQ(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  const departments = useQuery({
    queryKey: userKeys.options('/api/departments'),
    queryFn: () => listOptions('/api/departments'),
    enabled: rights.view,
  });

  const status = tab === 'all' ? '' : tab;
  const params = { q, dept, status, limit: LIMIT };
  const list = useInfiniteQuery({
    queryKey: userKeys.list(params),
    queryFn: ({ pageParam }) => listUsers({ ...params, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (last, pages) => (pages.reduce((n, p) => n + p.rows.length, 0) < last.total ? last.page + 1 : undefined),
    enabled: rights.view,
  });
  const rows = list.data?.pages.flatMap((p) => p.rows) ?? [];
  const total = list.data?.pages[0]?.total ?? 0;

  if (!rights.view) {
    return (
      <ScreenFrame title="Users">
        <EmptyState title="No access">You don't have permission to view Users.</EmptyState>
      </ScreenFrame>
    );
  }

  const deptChoices = (departments.data ?? []).map((d) => ({ value: String(d._id), label: String(d.name ?? '') }));

  return (
    <ScreenFrame
      title="Users"
      subtitle="Employee records"
      onRefresh={() => void list.refetch()}
      refreshing={list.isRefetching}
      headerRight={rights.create ? <HeaderPill label="Add User" onPress={() => router.push('/users/new')} /> : undefined}
    >
      <TextField label="Search" value={search} onChangeText={setSearch} placeholder="Name, email, code, phone" autoCapitalize="none" />
      <Segmented options={TABS} value={tab} onChange={setTab} />
      <SelectField
        label="Department"
        value={dept}
        choices={deptChoices}
        placeholder="All departments"
        loading={departments.isLoading}
        allowClear
        onChange={setDept}
      />

      {list.isPending ? (
        <>
          <Skeleton label="Loading users" />
          <Skeleton />
          <Skeleton />
        </>
      ) : list.isError ? (
        <ErrorBox message={list.error.message} onRetry={() => void list.refetch()} />
      ) : !rows.length ? (
        <EmptyState title="No users">{q || status || dept ? 'Nothing matches your filters.' : 'Users you add appear here.'}</EmptyState>
      ) : (
        <View style={{ gap: 10 }}>
          <Text style={[type.meta, { color: c['ink-muted'] }]}>{`${total} ${total === 1 ? 'user' : 'users'}`}</Text>
          {rows.map((u) => {
            const active = u.activeStatus === 'active';
            const meta = [u.userCode, refLabel(u.department), u.mobileNumber, u.joinedDate ? `Joined ${formatDate(u.joinedDate)}` : '']
              .filter(Boolean)
              .join(' · ');
            return (
              <ListItem
                key={u._id}
                title={userName(u)}
                subtitle={u.email}
                meta={meta}
                right={u.activeStatus ? <Badge tone={active ? 'success' : 'neutral'}>{active ? 'Active' : 'Inactive'}</Badge> : undefined}
                onPress={() => router.push(`/users/${u._id}`)}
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
