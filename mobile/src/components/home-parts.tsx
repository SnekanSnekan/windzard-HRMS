import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { attendanceKeys, attendanceStatus, listAttendance, workedMs } from '../api/attendance';
import { api } from '../api/client';
import { dayInstant, holidayDay } from '../api/notices';
import { formatDate, formatDuration, istDayOf } from '../lib/format';
import { useUser } from '../lib/session';
import { useColors } from '../theme/theme';
import { type } from '../theme/type';
import { Card, Skeleton } from '../ui/components';
import { Icon } from './icon';
import { IconBubble, SectionTitle, StatTile } from './ui';

// Home / Dashboard pieces: this month's attendance tiles, the latest notices and the next
// holiday. Notices and holidays are read straight from their routes and simply hidden when they
// cannot be read (another module owns them).

export const thisMonth = () => istDayOf(new Date()).slice(0, 7);

export function MonthStats() {
  const me = useUser();
  const month = thisMonth();
  const q = useQuery({
    queryKey: attendanceKeys.list({ user: me?._id, month }),
    queryFn: () => listAttendance({ user: me?._id, month }),
    enabled: Boolean(me),
  });
  if (q.isLoading) return <Skeleton height={110} label="Loading this month" />;
  const rows = q.data ?? [];
  const hours = rows.reduce((n, r) => n + workedMs(r), 0);
  const present = rows.filter((r) => attendanceStatus(r) === 'Present').length;
  const absent = rows.filter((r) => attendanceStatus(r) === 'Absent').length;
  return (
    <View style={s.tiles}>
      <StatTile label="Hours" value={formatDuration(hours)} caption="This month" icon="clock" />
      <StatTile label="Present" value={String(present)} caption="Days" icon="check" />
      <StatTile label="Absent" value={String(absent)} caption="Days" icon="alert" />
    </View>
  );
}

type NoticeLite = { _id: string; name?: string; description?: string; createdAt?: string };
type HolidayLite = { _id: string; date?: string; reason?: string };

export function LatestNotices() {
  const c = useColors();
  const router = useRouter();
  const q = useQuery({
    queryKey: ['notices', 'latest'],
    queryFn: async () => (await api.get<NoticeLite[]>('/api/notices?limit=3')).data ?? [],
    retry: 0,
  });
  const items = (q.data ?? []).slice(0, 3);
  if (q.isLoading || q.error || !items.length) return null;
  return (
    <Card>
      <SectionTitle
        right={
          <Pressable accessibilityRole="link" accessibilityLabel="All notices" onPress={() => router.navigate('/notices')} hitSlop={8}>
            <Text style={[type.meta, { color: c['accent-ink'] }]}>See all</Text>
          </Pressable>
        }
      >
        Notices
      </SectionTitle>
      {items.map((n, i) => (
        <View key={n._id} style={[s.notice, i > 0 && { borderTopWidth: 1, borderTopColor: c.line, paddingTop: 12 }]}>
          <IconBubble name="megaphone" size={36} fg={c['accent-ink']} bg={c.accent} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[type.item, { color: c.ink }]} numberOfLines={1}>
              {n.name ?? 'Notice'}
            </Text>
            {n.description ? (
              <Text style={[type.meta, { color: c['ink-2'] }]} numberOfLines={2}>
                {n.description}
              </Text>
            ) : null}
            {n.createdAt ? <Text style={[type.caption, { color: c['ink-muted'] }]}>{formatDate(n.createdAt)}</Text> : null}
          </View>
        </View>
      ))}
    </Card>
  );
}

/** Today's IST day, moving on by itself at midnight while the screen stays open. */
function useToday(): string {
  const [today, setToday] = useState(() => istDayOf(new Date()));
  useEffect(() => {
    const t = setInterval(() => setToday(istDayOf(new Date())), 30_000);
    return () => clearInterval(t);
  }, []);
  return today;
}

/** "Today holiday" on the day itself, otherwise the next one as "Upcoming holiday". */
export function NextHoliday() {
  const c = useColors();
  const router = useRouter();
  const q = useQuery({
    queryKey: ['holidays', 'all'],
    queryFn: async () => (await api.get<HolidayLite[]>('/api/holidays')).data ?? [],
    retry: 0,
  });
  const today = useToday();
  const next = (q.data ?? [])
    .map((h) => ({ reason: h.reason || 'Holiday', day: holidayDay(h) }))
    .filter((h) => h.day && h.day >= today)
    .sort((x, y) => x.day.localeCompare(y.day))[0];
  if (!next) return null;
  const heading = next.day === today ? 'Today holiday' : 'Upcoming holiday';
  const date = formatDate(dayInstant(next.day));
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={`${heading}: ${next.reason}, ${date}`} onPress={() => router.navigate('/holidays')}>
      <View style={[s.holiday, { backgroundColor: c['holiday-bg'] }]}>
        <IconBubble name="gift" size={40} fg={c.holiday} bg={c.surface} />
        <View style={{ flex: 1 }}>
          <Text style={[type.overline, { color: c.holiday }]}>{heading}</Text>
          <Text style={[type.item, { color: c.ink }]} numberOfLines={1}>
            {next.reason}
          </Text>
          <Text style={[type.meta, { color: c['ink-2'] }]}>{date}</Text>
        </View>
        <Icon name="chevron" size={18} color={c['ink-muted']} />
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  tiles: { flexDirection: 'row', gap: 10 },
  notice: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  holiday: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 24, padding: 16 },
});
