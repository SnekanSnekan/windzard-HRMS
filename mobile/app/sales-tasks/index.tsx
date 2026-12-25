import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { clientName, listSalesTasks, salesKeys, statusName, type Client, type SalesFilters, type SalesStatus } from '../../src/api/sales-tasks';
import { ScreenFrame } from '../../src/components/screen-frame';
import { canAny } from '../../src/lib/can';
import { formatDate, noNil } from '../../src/lib/format';
import { useAccess } from '../../src/lib/session';
import { personName } from '../../src/sales/common';
import { SelectField, useOptions } from '../../src/sales/select-field';
import { useColors } from '../../src/theme/theme';
import { type } from '../../src/theme/type';
import { Badge, Button, Chip, EmptyState, ErrorBox, ListItem, Sheet, Skeleton } from '../../src/ui/components';
import { Pager, usePagedQuery } from '../../src/ui/pagination';
import { DateInput, DatePickerSheet, dayLabel } from '../../src/ui/date-picker-sheet';
import { HeaderPill } from '../../src/ui/request-parts';
import { SearchFilterBar } from '../../src/ui/search-filter-bar';

// Sales Tasks — the web's /sales-tasks: search, the filter panel (client, assigned to, status,
// date range) and the list, newest first. SL-TSK:view sees every task, SS-SLS:view their own.

const ALL = '';

export default function SalesTasksScreen() {
  const c = useColors();
  const router = useRouter();
  const access = useAccess();
  const canView = canAny(access, ['SL-TSK:view', 'SS-SLS:view']);
  const allRows = canAny(access, ['SL-TSK:view']);
  const canCreate = canAny(access, ['SL-TSK:create']);

  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [f, setF] = useState<SalesFilters>({});
  const [draft, setDraft] = useState<SalesFilters>({});
  const [panel, setPanel] = useState(false);
  const [picking, setPicking] = useState<'from' | 'to' | null>(null);

  // search as you type, a moment after the last key
  useEffect(() => {
    const t = setTimeout(() => setQ(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  const statuses = useOptions<SalesStatus>('/api/sales-tasks/status', (s) => ({ id: s._id, label: s.name }), canView);
  const clients = useOptions<Client>('/api/clients', (x) => ({ id: x._id, label: x.clientName ?? '', sub: x.email }), canView && allRows);
  const users = useOptions<{ _id: string; email?: string; firstName?: string; lastName?: string }>(
    '/api/users/allusers',
    (u) => ({ id: u._id, label: `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim() || (u.email ?? ''), sub: u.email }),
    canView && allRows,
  );

  const filters: SalesFilters = { ...f, q };
  const list = usePagedQuery({
    queryKey: salesKeys.list(filters),
    queryFn: (page, size) => listSalesTasks(filters, page, size),
    enabled: canView,
  });
  const { rows, total } = list;
  const activeFilters = [f.client, f.assignedTo, f.from, f.to].filter(Boolean).length;

  // the panel's filters; the status chips are separate and keep their choice
  const reset = () => {
    setDraft({});
    setF((x) => ({ status: x.status }));
  };

  if (!canView) {
    return (
      <ScreenFrame title="Sales Tasks">
        <EmptyState title="No access">You don't have permission to view Sales Tasks.</EmptyState>
      </ScreenFrame>
    );
  }

  return (
    <ScreenFrame
      title="Sales Tasks"
      subtitle={allRows ? 'Sale Tasks' : 'Sales tasks assigned to you'}
      onRefresh={() => void list.refetch()}
      refreshing={list.isRefetching}
      titleRight={canCreate ? <HeaderPill label="Add Task" onPress={() => router.push('/sales-tasks/new')} /> : undefined}
    >
      <SearchFilterBar
        label="Search sales tasks"
        placeholder="Client, remarks, assignee"
        value={search}
        onChangeText={setSearch}
        onClear={() => {
          setSearch('');
          setQ('');
        }}
        activeCount={activeFilters}
        onOpenFilters={() => {
          setDraft(f);
          setPanel(true);
        }}
        onReset={reset}
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips} style={s.chipRow}>
        <Chip label="All statuses" selected={!f.status} onPress={() => setF((x) => ({ ...x, status: ALL }))} />
        {statuses.options.map((o) => (
          <Chip key={o.id} label={o.label} selected={f.status === o.id} onPress={() => setF((x) => ({ ...x, status: o.id }))} />
        ))}
      </ScrollView>

      {list.isPending ? (
        <>
          <Skeleton label="Loading sales tasks" />
          <Skeleton />
          <Skeleton />
        </>
      ) : list.isError ? (
        <ErrorBox message={list.error?.message ?? 'Something went wrong'} onRetry={() => void list.refetch()} />
      ) : !rows.length ? (
        <EmptyState title="No sales tasks">{q || activeFilters || f.status ? 'Nothing matches your filters.' : 'Sales tasks appear here.'}</EmptyState>
      ) : (
        <View style={{ gap: 10 }}>
          <Text style={[type.meta, { color: c['ink-muted'] }]}>
            {total} task{total === 1 ? '' : 's'}
          </Text>
          {rows.map((t) => {
            const status = statusName(t.salesStatus, statuses.rows);
            const client = clientName(t.client) || '—';
            const meta = [t.date ? formatDate(t.date) : '', allRows && t.assignedTo ? `Assigned To ${personName(t.assignedTo)}` : '']
              .filter(Boolean)
              .join(' · ');
            return (
              <ListItem
                key={t._id}
                title={client}
                subtitle={noNil(t.remarks) || (typeof t.client === 'object' && t.client?.mobile) || undefined}
                meta={meta || undefined}
                right={status ? <Badge tone="info">{status}</Badge> : undefined}
                onPress={() => router.push({ pathname: '/sales-tasks/[id]', params: { id: t._id } })}
                accessibilityLabel={`${client}${status ? `, status ${status}` : ''}`}
              />
            );
          })}
          <Pager {...list.pager} />
        </View>
      )}

      <Sheet open={panel} title="Filters" onClose={() => setPanel(false)}>
        {allRows ? (
          <>
            <SelectField label="Clients" placeholder="All clients" value={draft.client ?? ''} options={clients.options} loading={clients.loading} clearable onChange={(v) => setDraft((d) => ({ ...d, client: v }))} />
            <SelectField label="Assigned To" placeholder="Anyone" value={draft.assignedTo ?? ''} options={users.options} loading={users.loading} clearable onChange={(v) => setDraft((d) => ({ ...d, assignedTo: v }))} />
          </>
        ) : null}
        <DateInput label="From" value={draft.from ? dayLabel(draft.from) : ''} placeholder="Any date" onPress={() => { setPanel(false); setPicking('from'); }} />
        <DateInput label="To" value={draft.to ? dayLabel(draft.to) : ''} placeholder="Any date" onPress={() => { setPanel(false); setPicking('to'); }} />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Button
              label="Reset"
              variant="outline"
              onPress={() => {
                reset();
                setPanel(false);
              }}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Button
              label="Apply"
              onPress={() => {
                setF((x) => ({ ...draft, status: x.status }));
                setPanel(false);
              }}
            />
          </View>
        </View>
      </Sheet>
      <DatePickerSheet
        open={picking !== null}
        title={picking === 'to' ? 'To' : 'From'}
        value={(picking === 'to' ? draft.to : draft.from) ?? ''}
        onPick={(v) => {
          setDraft((d) => ({ ...d, [picking === 'to' ? 'to' : 'from']: v }));
          setPicking(null);
          setPanel(true); // one sheet at a time: iOS shows a single modal
        }}
        onClose={() => {
          setPicking(null);
          setPanel(true);
        }}
      />
    </ScreenFrame>
  );
}

const s = StyleSheet.create({
  chipRow: { marginHorizontal: -16, flexGrow: 0 },
  chips: { gap: 8, paddingHorizontal: 16 },
});
