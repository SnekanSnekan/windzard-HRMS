import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { type AttendanceRecord, type AttendanceUser } from '../src/api/attendance';
import {
  allAttendanceKeys,
  ATTENDANCE_STATUS_CHOICES,
  deleteAttendance,
  listAllAttendance,
  PAGE_SIZE,
  type AllAttendanceFilters,
} from '../src/api/attendance-admin';
import { ScreenFrame } from '../src/components/screen-frame';
import { Icon } from '../src/components/icon';
import { can } from '../src/lib/can';
import { formatDate, formatTime } from '../src/lib/format';
import { useAccess } from '../src/lib/session';
import { useColors } from '../src/theme/theme';
import { FONT, type } from '../src/theme/type';
import { Button, Chip, EmptyState, ErrorBox, Sheet, Skeleton, TextField, useConfirm, useToast } from '../src/ui/components';
import { DateInput, DatePickerSheet, dayLabel, monthLabel } from '../src/ui/date-picker-sheet';

// All Attendance — the web's /attendance admin table (AT-ATT:view): every employee's days,
// filtered by month, email, user code, status and a created-on range, paged. A compact table:
// employee + date, office in, office out, work hours. Delete for AT-ATT:delete.

const time = (v?: string | null) => (v ? formatTime(v) : '—');

const COLUMNS = ['Employee', 'Office in', 'Office out', 'Work hours'] as const;

const personOf = (row: AttendanceRecord): AttendanceUser | null => (row.user && typeof row.user === 'object' ? row.user : null);

type Picker = 'month' | 'from' | 'to' | null;

export default function AllAttendanceScreen() {
  const c = useColors();
  const toast = useToast();
  const confirm = useConfirm();
  const qc = useQueryClient();
  const access = useAccess();
  const canView = can(access, 'AT-ATT', 'view');
  const canDelete = can(access, 'AT-ATT', 'delete');

  const [searchText, setSearchText] = useState('');
  const [q, setQ] = useState('');
  const [month, setMonth] = useState('');
  const [emailText, setEmailText] = useState('');
  const [codeText, setCodeText] = useState('');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [status, setStatus] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [picker, setPicker] = useState<Picker>(null);
  const [showFilters, setShowFilters] = useState(false);
  const { height } = useWindowDimensions();

  useEffect(() => {
    const t = setTimeout(() => {
      setEmail(emailText.trim());
      setCode(codeText.trim());
      setQ(searchText.trim());
    }, 350);
    return () => clearTimeout(t);
  }, [emailText, codeText, searchText]);

  const panel = { month, email, code, status, from, to };
  const filters: AllAttendanceFilters = Object.fromEntries(Object.entries({ ...panel, q }).filter(([, v]) => v !== ''));
  // the search box is not a panel filter, so it does not add to the Filters count
  const activeCount = Object.values(panel).filter((v) => v !== '').length;
  const filtered = activeCount > 0;

  const list = useInfiniteQuery({
    queryKey: allAttendanceKeys.list(filters),
    queryFn: ({ pageParam }) => listAllAttendance(filters, pageParam),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page * PAGE_SIZE < last.total ? last.page + 1 : undefined),
    enabled: canView,
  });
  const rows = list.data?.pages.flatMap((p) => p.rows) ?? [];
  const total = list.data?.pages[0]?.total ?? 0;

  const remove = useMutation({
    mutationFn: (id: string) => deleteAttendance(id),
    onSuccess: (res) => {
      void qc.invalidateQueries({ queryKey: allAttendanceKeys.all });
      toast(res.message ?? 'Attendance deleted');
    },
    onError: (e: Error) => toast(e.message, 'danger'),
  });

  async function onDelete(id: string) {
    const ok = await confirm({
      title: 'Are you sure you want to delete this record?',
      confirmLabel: 'Yes',
      cancelLabel: 'No',
      variant: 'danger',
    });
    if (ok) remove.mutate(id);
  }

  // A date sheet opens over the filters: hide the filters sheet while it is up, then bring it back.
  function openPicker(p: Exclude<Picker, null>) {
    setShowFilters(false);
    setPicker(p);
  }
  function closePicker() {
    setPicker(null);
    setShowFilters(true);
  }

  function reset() {
    setMonth('');
    setEmailText('');
    setCodeText('');
    setEmail('');
    setCode('');
    setStatus('');
    setFrom('');
    setTo('');
  }

  if (!canView) {
    return (
      <ScreenFrame title="All Attendance">
        <EmptyState title="No access">You don't have permission to view All Attendance.</EmptyState>
      </ScreenFrame>
    );
  }

  return (
    <ScreenFrame
      title="All Attendance"
      subtitle="Every employee's days"
      onRefresh={() => void list.refetch()}
      refreshing={list.isRefetching}
    >
      <View style={s.bar}>
        <View style={[s.search, { backgroundColor: c.surface, borderColor: c.line }]}>
          <TextInput
            value={searchText}
            onChangeText={setSearchText}
            placeholder="Search name, email or user code"
            placeholderTextColor={c['ink-muted']}
            accessibilityLabel="Search attendance"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            style={[type.body, s.searchInput, { color: c.ink }]}
          />
          {searchText ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              hitSlop={8}
              onPress={() => {
                setSearchText('');
                setQ('');
              }}
            >
              <Icon name="x" size={16} color={c['ink-muted']} />
            </Pressable>
          ) : null}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={activeCount ? `Filters, ${activeCount} on` : 'Filters'}
          onPress={() => setShowFilters(true)}
          style={[s.filterBtn, { backgroundColor: activeCount ? c.hero : c.surface, borderColor: activeCount ? c.hero : c.line }]}
        >
          <Icon name="filter" size={20} color={activeCount ? '#ffffff' : c.ink} />
          {activeCount ? (
            <View style={[s.badge, { backgroundColor: c.primary, borderColor: c.surface }]}>
              <Text style={[type.caption, { color: c['on-primary'], fontSize: 10, lineHeight: 14 }]}>{activeCount}</Text>
            </View>
          ) : null}
        </Pressable>
      </View>

      {list.isPending ? (
        <>
          <Skeleton label="Loading attendance" />
          <Skeleton />
          <Skeleton />
        </>
      ) : list.isError ? (
        <ErrorBox message={list.error.message} onRetry={() => void list.refetch()} />
      ) : !rows.length ? (
        <EmptyState title="No attendance">{filtered ? 'Nothing matches your filters.' : 'Attendance records appear here.'}</EmptyState>
      ) : (
        <View style={{ gap: 10 }}>
          <Text style={[type.meta, { color: c['ink-muted'] }]}>{`${total} ${total === 1 ? 'record' : 'records'}`}</Text>
          <View style={[s.table, { backgroundColor: c.surface, borderColor: c.line }]}>
            <View style={[s.tr, { backgroundColor: c.muted }]}>
              {COLUMNS.map((h, i) => (
                <Text key={h} style={[type.caption, s.td, i === 0 && s.first, { color: c['ink-2'], fontFamily: FONT.semibold, fontSize: 13 }]}>
                  {h}
                </Text>
              ))}
              {canDelete ? <View style={s.act} /> : null}
            </View>
            {rows.map((row, i) => {
              const person = personOf(row);
              const name = person ? `${person.firstName ?? ''} ${person.lastName ?? ''}`.trim() : '';
              const who = name || person?.email || '—';
              const day = row.date ? formatDate(row.date) : '—';
              return (
                <View
                  key={row._id}
                  style={[s.tr, i > 0 && { borderTopWidth: 1, borderTopColor: c.line }]}
                  accessibilityLabel={`${who}, ${day}, in ${time(row.officeIn)}, out ${time(row.officeOut)}, worked ${row.totalWorkingHours || 'none'}`}
                >
                  <View style={[s.td, s.first]}>
                    <Text numberOfLines={1} style={[type.meta, { color: c.ink, fontWeight: '600' }]}>
                      {who}
                    </Text>
                    <Text style={[type.caption, type.tabular, { color: c['ink-muted'] }]}>{day}</Text>
                  </View>
                  <Text style={[type.meta, type.tabular, s.td, { color: c.ink }]}>{time(row.officeIn)}</Text>
                  <Text style={[type.meta, type.tabular, s.td, { color: c.ink }]}>{time(row.officeOut)}</Text>
                  <Text style={[type.meta, type.tabular, s.td, { color: c.ink }]}>{row.totalWorkingHours || '—'}</Text>
                  {canDelete ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Delete ${who}, ${day}`}
                      disabled={remove.isPending}
                      onPress={() => void onDelete(row._id)}
                      hitSlop={8}
                      style={s.act}
                    >
                      <Icon name="x" size={16} color={c.destructive} />
                    </Pressable>
                  ) : null}
                </View>
              );
            })}
          </View>
          {list.hasNextPage ? (
            <Button label="Load more" variant="outline" busy={list.isFetchingNextPage} onPress={() => void list.fetchNextPage()} />
          ) : null}
        </View>
      )}

      <Sheet open={showFilters} title="Filters" onClose={() => setShowFilters(false)}>
        <ScrollView style={{ maxHeight: height * 0.6 }} contentContainerStyle={{ gap: 12 }} keyboardShouldPersistTaps="handled">
          <DateInput label="Month" value={month ? monthLabel(month) : ''} placeholder="Any month" onPress={() => openPicker('month')} />
          <TextField
            label="Email"
            value={emailText}
            onChangeText={setEmailText}
            placeholder="Starts with…"
            autoCapitalize="none"
            keyboardType="email-address"
          />
          <TextField label="User Code" value={codeText} onChangeText={setCodeText} placeholder="Starts with…" autoCapitalize="characters" />
          <View style={{ gap: 6 }}>
            <Text style={[type.meta, { color: c.ink }]}>Status</Text>
            <View style={s.chips}>
              {ATTENDANCE_STATUS_CHOICES.map((o) => (
                <Chip key={o.value || 'all'} label={o.label} selected={status === o.value} onPress={() => setStatus(o.value)} />
              ))}
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <DateInput label="From" value={from ? dayLabel(from) : ''} placeholder="Any" onPress={() => openPicker('from')} />
            </View>
            <View style={{ flex: 1 }}>
              <DateInput label="To" value={to ? dayLabel(to) : ''} placeholder="Any" onPress={() => openPicker('to')} />
            </View>
          </View>
        </ScrollView>
        <View style={s.bar}>
          <View style={{ flex: 1 }}>
            <Button label="Reset" variant="outline" disabled={!filtered} onPress={reset} />
          </View>
          <View style={{ flex: 1 }}>
            <Button label="Done" onPress={() => setShowFilters(false)} />
          </View>
        </View>
      </Sheet>

      <DatePickerSheet
        open={picker === 'month'}
        title="Month"
        mode="month"
        value={month}
        onPick={(v) => {
          setMonth(v);
          closePicker();
        }}
        onClose={closePicker}
      />
      <DatePickerSheet
        open={picker === 'from'}
        title="From"
        value={from}
        onPick={(v) => {
          setFrom(v);
          if (to && v > to) setTo('');
          closePicker();
        }}
        onClose={closePicker}
      />
      <DatePickerSheet
        open={picker === 'to'}
        title="To"
        value={to}
        min={from || undefined}
        onPick={(v) => {
          setTo(v);
          closePicker();
        }}
        onClose={closePicker}
      />
    </ScreenFrame>
  );
}

const s = StyleSheet.create({
  filterBtn: { width: 48, height: 48, borderRadius: 24, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  search: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 16,
    minHeight: 48,
  },
  searchInput: { flex: 1, paddingVertical: 10 },
  bar: { flexDirection: 'row', gap: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  table: { borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  tr: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 10,
    gap: 4,
  },
  td: { flex: 1, textAlign: 'center' },
  first: { flex: 1.6, textAlign: 'left' },
  act: { width: 24, alignItems: 'center' },
});
