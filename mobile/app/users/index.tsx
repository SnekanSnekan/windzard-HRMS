import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { rbacApi, rbacKeys } from '../../src/api/rbac';
import { listOptions, listUsers, NO_USER_FILTERS, refLabel, userKeys, userName, userRights, type UserFilters } from '../../src/api/users';
import { ScreenFrame } from '../../src/components/screen-frame';
import { can } from '../../src/lib/can';
import { formatDate } from '../../src/lib/format';
import { useAccess } from '../../src/lib/session';
import { useColors } from '../../src/theme/theme';
import { type } from '../../src/theme/type';
import { Badge, Button, EmptyState, ErrorBox, ListItem, Segmented, Sheet, Skeleton } from '../../src/ui/components';
import { Pager, usePagedQuery } from '../../src/ui/pagination';
import { DateInput, DatePickerSheet, dayLabel } from '../../src/ui/date-picker-sheet';
import { HeaderPill } from '../../src/ui/request-parts';
import { SearchFilterBar } from '../../src/ui/search-filter-bar';
import { SelectField } from '../../src/users/controls';
import { jobTypeChoices, shiftChoices, STATUS_CHOICES, workingForChoices, type Choice } from '../../src/users/fields';

// Users — the web's /users (HR-EMP:view): search, Active / Inactive, the web's filters, paged.
// Each row shows the web table's columns; "Add User" for HR-EMP:create.

type StatusTab = 'all' | 'active' | 'inactive';
const TABS = [
  { id: 'all' as const, label: 'All' },
  { id: 'active' as const, label: 'Active' },
  { id: 'inactive' as const, label: 'Inactive' },
];

/** Rows of a list endpoint as choices; only asked for by someone who may open this page. */
function useChoices(endpoint: string, enabled: boolean) {
  const query = useQuery({ queryKey: userKeys.options(endpoint), queryFn: () => listOptions(endpoint), enabled });
  const choices = (query.data ?? []).map((d) => ({ value: String(d._id), label: String(d.name ?? '') }));
  return { choices, loading: query.isLoading };
}

export default function UsersScreen() {
  const c = useColors();
  const router = useRouter();
  const access = useAccess();
  const rights = userRights(access);
  const { height } = useWindowDimensions();
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [filters, setFilters] = useState<UserFilters>(NO_USER_FILTERS);
  const [showFilters, setShowFilters] = useState(false);
  const [picker, setPicker] = useState<'joinedFrom' | 'joinedTo' | null>(null);
  const set = (key: keyof UserFilters) => (value: string) => setFilters((f) => ({ ...f, [key]: value }));

  useEffect(() => {
    const t = setTimeout(() => setQ(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  const departments = useChoices('/api/departments', rights.view);
  const designations = useChoices('/api/designations', rights.view);
  const cities = useChoices('/api/cities', rights.view);
  // the Role filter needs the roles list; without AD-ROL:view it is left out, as on the web
  const roles = useQuery({ queryKey: rbacKeys.roles(), queryFn: rbacApi.roles, enabled: rights.view && can(access, 'AD-ROL', 'view'), retry: false });
  const roleChoices = (roles.data ?? []).map((r) => ({ value: r._id, label: r.name }));

  // one count per filter; the joined-date range counts once
  const { joinedFrom, joinedTo, ...single } = filters;
  const activeCount = Object.values(single).filter(Boolean).length + (joinedFrom || joinedTo ? 1 : 0);

  const params = { ...filters, q };
  const list = usePagedQuery({
    queryKey: userKeys.list(params),
    queryFn: (page, limit) => listUsers({ ...params, page, limit }),
    enabled: rights.view,
  });
  const { rows, total } = list;

  if (!rights.view) {
    return (
      <ScreenFrame title="Users">
        <EmptyState title="No access">You don't have permission to view Users.</EmptyState>
      </ScreenFrame>
    );
  }

  // a date sheet opens over the filters: one sheet at a time, then the filters come back
  const openPicker = (p: 'joinedFrom' | 'joinedTo') => {
    setShowFilters(false);
    setPicker(p);
  };
  const closePicker = () => {
    setPicker(null);
    setShowFilters(true);
  };

  const select = (key: keyof UserFilters, label: string, choices: readonly Choice[], all: string, loading = false) => (
    <SelectField label={label} value={filters[key]} choices={choices} placeholder={all} loading={loading} allowClear onChange={set(key)} />
  );

  return (
    <ScreenFrame
      title="Users"
      subtitle="Employee records"
      onRefresh={() => void list.refetch()}
      refreshing={list.isRefetching}
      titleRight={rights.create ? <HeaderPill label="Add User" onPress={() => router.push('/users/new')} /> : undefined}
    >
      <SearchFilterBar
        label="Search users"
        placeholder="Name, email, code, phone"
        value={search}
        onChangeText={setSearch}
        onClear={() => {
          setSearch('');
          setQ('');
        }}
        activeCount={activeCount}
        onOpenFilters={() => setShowFilters(true)}
        onReset={() => setFilters(NO_USER_FILTERS)}
      />
      {/* the same Status as in the filters, one tap away */}
      <Segmented options={TABS} value={(filters.status || 'all') as StatusTab} onChange={(id) => set('status')(id === 'all' ? '' : id)} />

      {list.isPending ? (
        <>
          <Skeleton label="Loading users" />
          <Skeleton />
          <Skeleton />
        </>
      ) : list.isError ? (
        <ErrorBox message={list.error?.message ?? 'Something went wrong'} onRetry={() => void list.refetch()} />
      ) : !rows.length ? (
        <EmptyState title="No users">{q || activeCount ? 'Nothing matches your filters.' : 'Users you add appear here.'}</EmptyState>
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
          <Pager {...list.pager} />
        </View>
      )}

      <Sheet open={showFilters} title="Filters" onClose={() => setShowFilters(false)}>
        <ScrollView style={{ maxHeight: height * 0.6 }} contentContainerStyle={{ gap: 12 }} keyboardShouldPersistTaps="handled">
          {select('dept', 'Department', departments.choices, 'All departments', departments.loading)}
          {select('designation', 'Designation', designations.choices, 'All designations', designations.loading)}
          {select('status', 'Status', STATUS_CHOICES, 'All statuses')}
          {roleChoices.length ? select('role', 'Role', roleChoices, 'All roles') : null}
          {select('location', 'Work Location', cities.choices, 'All locations', cities.loading)}
          {select('jobType', 'Job Type', jobTypeChoices, 'All job types')}
          {select('shift', 'Working Shift', shiftChoices, 'All shifts')}
          {select('workingFor', 'Working For', workingForChoices, 'All companies')}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <DateInput label="Joined From" value={joinedFrom ? dayLabel(joinedFrom) : ''} placeholder="Any" onPress={() => openPicker('joinedFrom')} />
            </View>
            <View style={{ flex: 1 }}>
              <DateInput label="Joined To" value={joinedTo ? dayLabel(joinedTo) : ''} placeholder="Any" onPress={() => openPicker('joinedTo')} />
            </View>
          </View>
        </ScrollView>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Button label="Reset" variant="outline" disabled={!activeCount} onPress={() => setFilters(NO_USER_FILTERS)} />
          </View>
          <View style={{ flex: 1 }}>
            <Button label="Done" onPress={() => setShowFilters(false)} />
          </View>
        </View>
      </Sheet>

      <DatePickerSheet
        open={picker === 'joinedFrom'}
        title="Joined From"
        value={joinedFrom}
        onPick={(v) => {
          setFilters((f) => ({ ...f, joinedFrom: v, joinedTo: f.joinedTo && v > f.joinedTo ? '' : f.joinedTo }));
          closePicker();
        }}
        onClose={closePicker}
      />
      <DatePickerSheet
        open={picker === 'joinedTo'}
        title="Joined To"
        value={joinedTo}
        min={joinedFrom || undefined}
        onPick={(v) => {
          set('joinedTo')(v);
          closePicker();
        }}
        onClose={closePicker}
      />
    </ScreenFrame>
  );
}
