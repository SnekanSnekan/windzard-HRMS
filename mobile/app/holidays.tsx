import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { dayInstant, holidayDay, listHolidays, noticeKeys, type Holiday } from '../src/api/notices';
import { Icon } from '../src/components/icon';
import { ScreenFrame } from '../src/components/screen-frame';
import { Overline } from '../src/components/ui';
import { formatDate, istDayOf } from '../src/lib/format';
import { useUser } from '../src/lib/session';
import { holidaysConfig } from '../src/master/configs';
import { MasterFormSheet, useMasterAccess } from '../src/master/form-sheet';
import type { Row as MasterRow } from '../src/master/types';
import { useColors } from '../src/theme/theme';
import { radius, type } from '../src/theme/type';
import { Chip, EmptyState, ErrorBox, Skeleton } from '../src/ui/components';
import { HeaderPill } from '../src/ui/request-parts';

// Holidays: the next holiday as a hero card (the HRMS inverse surface), then the chosen year's
// holidays by month, each with a day tile in the calendar's holiday colours. GET /api/holidays.
// LV-POL:create adds one (header "Add"); LV-POL:edit opens a row to update or delete it.

const TZ = 'Asia/Kolkata';
const fmt = (day: string, opts: Intl.DateTimeFormatOptions) => dayInstant(day).toLocaleDateString('en-IN', { ...opts, timeZone: TZ });

/** Whole days from today to `day` (both IST calendar days). */
const daysUntil = (day: string, today: string) =>
  Math.round((Date.parse(`${day}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);

const countdown = (n: number) => (n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `in ${n} days`);

type Row = { holiday: Holiday; day: string };

function NextHoliday({ row, today }: { row: Row; today: string }) {
  const c = useColors();
  const n = daysUntil(row.day, today);
  return (
    <View
      accessible
      accessibilityLabel={`Next holiday: ${row.holiday.reason || 'Holiday'}, ${formatDate(dayInstant(row.day))}, ${countdown(n)}`}
      style={[s.hero, { backgroundColor: c.hero }]}
    >
      <View style={[s.heroBadge, { backgroundColor: 'rgba(255,255,255,0.12)' }]}>
        <Icon name="calendar" size={14} color="#ffffff" />
        <Text style={[type.overline, { color: '#ffffff' }]}>Next holiday</Text>
      </View>
      <Text style={[type.title, { color: '#ffffff' }]} numberOfLines={2}>
        {row.holiday.reason || 'Holiday'}
      </Text>
      <View style={s.heroFoot}>
        <Text style={[type.bodyMedium, { color: 'rgba(255,255,255,0.78)', flex: 1 }]}>
          {fmt(row.day, { weekday: 'long', day: '2-digit', month: 'short', year: 'numeric' })}
        </Text>
        <View style={[s.count, { backgroundColor: c.primary }]}>
          <Text style={[type.meta, { color: '#ffffff' }]}>{countdown(n)}</Text>
        </View>
      </View>
    </View>
  );
}

function HolidayRow({ row, past, onPress }: { row: Row; past: boolean; onPress?: (() => void) | undefined }) {
  const c = useColors();
  const body = (
    <View
      accessible={!onPress}
      accessibilityLabel={`${row.holiday.reason || 'Holiday'}, ${fmt(row.day, { weekday: 'long', day: 'numeric', month: 'long' })}${past ? ', past' : ''}`}
      style={[s.row, { backgroundColor: c.surface, borderColor: c.line }, past && { opacity: 0.6 }]}
    >
      <View style={[s.tile, { backgroundColor: c['holiday-bg'] }]}>
        <Text style={[type.number, { color: c.holiday, fontSize: 20, lineHeight: 24 }]}>{fmt(row.day, { day: '2-digit' })}</Text>
        <Text style={[type.overline, { color: c.holiday, fontSize: 10, letterSpacing: 1 }]}>{fmt(row.day, { month: 'short' })}</Text>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[type.item, { color: c.ink }]}>{row.holiday.reason || 'Holiday'}</Text>
        <Text style={[type.meta, { color: c['ink-muted'] }]}>{fmt(row.day, { weekday: 'long' })}</Text>
      </View>
      {onPress ? <Icon name="chevron" size={16} color={c['ink-muted']} /> : null}
    </View>
  );
  return onPress ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Edit ${row.holiday.reason || 'Holiday'}, ${fmt(row.day, { day: 'numeric', month: 'long' })}`}
      onPress={onPress}
      style={({ pressed }) => pressed && { opacity: 0.7 }}
    >
      {body}
    </Pressable>
  ) : (
    body
  );
}

export default function HolidaysScreen() {
  const today = istDayOf(new Date());
  const me = useUser();
  const { canCreate, canEdit } = useMasterAccess(holidaysConfig.module);
  const [editing, setEditing] = useState<MasterRow | null | undefined>(undefined); // undefined = closed, null = new
  const holidays = useQuery({ queryKey: noticeKeys.holidays, queryFn: () => listHolidays() });
  const rows: Row[] = (holidays.data ?? [])
    .map((holiday) => ({ holiday, day: holidayDay(holiday) }))
    .filter((r) => r.day)
    .sort((a, b) => a.day.localeCompare(b.day));

  const years = [...new Set(rows.map((r) => r.day.slice(0, 4)))];
  const thisYear = today.slice(0, 4);
  const [picked, setPicked] = useState<string | null>(null);
  const year = picked ?? (years.includes(thisYear) ? thisYear : (years[years.length - 1] ?? thisYear));

  const next = rows.find((r) => r.day >= today);
  const inYear = rows.filter((r) => r.day.startsWith(year));
  const months = new Map<string, Row[]>();
  for (const r of inYear) {
    const key = r.day.slice(0, 7);
    months.set(key, [...(months.get(key) ?? []), r]);
  }

  return (
    <ScreenFrame
      title="Holidays"
      subtitle="Company holiday calendar"
      onRefresh={() => void holidays.refetch()}
      refreshing={holidays.isRefetching}
      headerRight={canCreate ? <HeaderPill label="Add" onPress={() => setEditing(null)} /> : undefined}
    >
      {holidays.isPending ? (
        <>
          <Skeleton height={150} label="Loading holidays" />
          <Skeleton height={64} />
          <Skeleton height={64} />
        </>
      ) : holidays.isError ? (
        <ErrorBox message={holidays.error.message} onRetry={() => void holidays.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState title="No holidays">The company holiday list will show here.</EmptyState>
      ) : (
        <>
          {next ? <NextHoliday row={next} today={today} /> : null}
          {years.length > 1 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips} accessibilityRole="radiogroup">
              {years.map((y) => (
                <Chip key={y} label={y} selected={y === year} onPress={() => setPicked(y)} />
              ))}
            </ScrollView>
          ) : null}
          {inYear.length === 0 ? (
            <EmptyState title={`No holidays in ${year}`} />
          ) : (
            [...months.entries()].map(([month, list]) => (
              <View key={month} style={{ gap: 8 }}>
                <Overline>{fmt(`${month}-01`, { month: 'long', year: 'numeric' })}</Overline>
                {list.map((r) => (
                  <HolidayRow
                    key={r.holiday._id}
                    row={r}
                    past={r.day < today}
                    onPress={canEdit ? () => setEditing(r.holiday as unknown as MasterRow) : undefined}
                  />
                ))}
              </View>
            ))
          )}
        </>
      )}
      <MasterFormSheet
        config={holidaysConfig}
        open={editing !== undefined}
        record={editing ?? null}
        defaults={me ? { user: me._id } : undefined}
        onClose={() => setEditing(undefined)}
      />
    </ScreenFrame>
  );
}

const s = StyleSheet.create({
  hero: { borderRadius: radius.xl, padding: 20, gap: 12 },
  heroBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  heroFoot: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  count: { borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6 },
  chips: { gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, borderWidth: 1, borderRadius: radius.lg, padding: 12 },
  tile: { width: 52, height: 52, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
});
