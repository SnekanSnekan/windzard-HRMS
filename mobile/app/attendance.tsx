import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  attendanceKeys,
  attendanceStatus,
  listAttendance,
  statusTone,
  workedMs,
  type AttendanceRecord,
} from '../src/api/attendance';
import { api } from '../src/api/client';
import { thisMonth } from '../src/components/home-parts';
import { ScreenFrame } from '../src/components/screen-frame';
import { formatDayShort, formatDuration, formatTime, istDayOf } from '../src/lib/format';
import { useUser } from '../src/lib/session';
import { useColors, useTones } from '../src/theme/theme';
import { FONT, radius, type } from '../src/theme/type';
import { EmptyState, ErrorBox, Skeleton } from '../src/ui/components';
import { CalendarLegend, MonthCalendar, type DayTone } from '../src/ui/month-calendar';

// My attendance: the month at a glance, then each day; a day opens its punch timeline.

type HolidayLite = { _id: string; date?: string; reason?: string };

const dayOf = (r: AttendanceRecord) => istDayOf(r.date ?? r.createdAt ?? '');

const COLUMNS = ['Date', 'Office in', 'Office out', 'Work hours'] as const;

const RANK: Record<DayTone, number> = { present: 4, leave: 3, absent: 2, other: 1, holiday: 0 };

function toneOf(status: string): DayTone {
  const t = statusTone(status);
  return t === 'success' ? 'present' : t === 'danger' ? 'absent' : t === 'warning' ? 'leave' : 'other';
}

export default function AttendanceScreen() {
  const c = useColors();
  const me = useUser();
  const today = istDayOf(new Date());
  const [month, setMonth] = useState(thisMonth());
  const [selected, setSelected] = useState<string | null>(null);

  const q = useQuery({
    queryKey: attendanceKeys.list({ user: me?._id, month }),
    queryFn: () => listAttendance({ user: me?._id, month }),
    enabled: Boolean(me),
  });
  const holidays = useQuery({
    queryKey: ['holidays', 'all'],
    queryFn: async () => (await api.get<HolidayLite[]>('/api/holidays')).data ?? [],
    retry: 0,
  });

  const rows = q.data ?? [];

  // One status per day: a day with several records counts once, the best of them winning.
  const dayTones = useMemo(() => {
    const out: Record<string, DayTone> = {};
    for (const r of rows) {
      const d = dayOf(r);
      const t = toneOf(attendanceStatus(r));
      if (!out[d] || RANK[t] > RANK[out[d]]) out[d] = t;
    }
    return out;
  }, [rows]);

  const tones = useMemo(() => {
    const out: Record<string, DayTone> = {};
    for (const h of holidays.data ?? []) if (h.date) out[h.date.slice(0, 10)] = 'holiday';
    return { ...out, ...dayTones };
  }, [dayTones, holidays.data]);

  // The month's days, or only the picked day when one is selected.
  const counts = useMemo(() => {
    const n = { Present: 0, Absent: 0, Leave: 0 };
    const days = selected ? [selected] : Object.keys(dayTones);
    for (const d of days) {
      const t = dayTones[d];
      if (t === 'present') n.Present++;
      else if (t === 'absent') n.Absent++;
      else if (t === 'leave') n.Leave++;
    }
    return n;
  }, [dayTones, selected]);

  const list = selected ? rows.filter((r) => dayOf(r) === selected) : rows;

  return (
    <ScreenFrame title="Attendance" subtitle="Your punches, day by day" back={false} onRefresh={() => void q.refetch()} refreshing={q.isRefetching}>
      <MonthCalendar
        month={month}
        onMonthChange={(m) => {
          setMonth(m);
          setSelected(null);
        }}
        tones={tones}
        selected={selected}
        today={today}
        maxMonth={thisMonth()}
        maxDay={today}
        onDayPress={(d) => setSelected((cur) => (cur === d ? null : d))}
      />
      <CalendarLegend />

      <View style={s.summary}>
        <Summary label="Present" value={counts.Present} tone="success" />
        <Summary label="Absent" value={counts.Absent} tone="danger" />
        <Summary label="Leave" value={counts.Leave} tone="warning" />
      </View>

      <Text accessibilityRole="header" style={[type.section, { color: c.ink }]}>
        {selected ? formatDayShort(`${selected}T12:00:00+05:30`) : 'Records'}
      </Text>

      {q.isLoading ? (
        <>
          <Skeleton />
          <Skeleton />
          <Skeleton />
        </>
      ) : q.error ? (
        <ErrorBox message={q.error.message} onRetry={() => void q.refetch()} />
      ) : !list.length ? (
        <EmptyState title={selected ? 'No attendance on this day' : 'No attendance this month'}>
          {selected ? (tones[selected] === 'holiday' ? 'It was a holiday.' : 'Nothing was punched.') : 'Days you punch in show up here.'}
        </EmptyState>
      ) : (
        <View style={[s.table, { backgroundColor: c.surface, borderColor: c.line }]}>
          <View style={[s.tr, { backgroundColor: c.muted }]}>
            {COLUMNS.map((h, i) => (
              <Text key={h} style={[type.caption, s.td, i === 0 && s.first, { color: c['ink-2'], fontFamily: FONT.semibold, fontSize: 13 }]}>
                {h}
              </Text>
            ))}
          </View>
          {list.map((r, i) => {
            const hours = r.officeIn ? (r.totalWorkingHours ?? formatDuration(workedMs(r))) : '—';
            const cells = [
              formatDayShort(r.date ?? r.createdAt),
              r.officeIn ? formatTime(r.officeIn) : '—',
              r.officeOut ? formatTime(r.officeOut) : '—',
              hours,
            ];
            return (
              <View key={r._id} style={[s.tr, i > 0 && { borderTopWidth: 1, borderTopColor: c.line }]} accessibilityLabel={`${cells[0]}, in ${cells[1]}, out ${cells[2]}, worked ${cells[3]}`}>
                {cells.map((v, j) => (
                  <Text key={j} style={[type.meta, type.tabular, s.td, j === 0 && s.first, { color: c.ink }]}>
                    {v}
                  </Text>
                ))}
              </View>
            );
          })}
        </View>
      )}

    </ScreenFrame>
  );
}

function Summary({ label, value, tone }: { label: string; value: number; tone: 'success' | 'danger' | 'warning' }) {
  const c = useColors();
  const t = useTones()[tone];
  return (
    <View style={[s.sum, { backgroundColor: c.surface, borderColor: c.line }]} accessibilityLabel={`${label} ${value}`}>
      <View style={[s.dot, { backgroundColor: t.fg }]} />
      <Text style={[type.number, { color: c.ink }]}>{value}</Text>
      <Text style={[type.caption, { color: c['ink-muted'] }]}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  summary: { flexDirection: 'row', gap: 10 },
  sum: { flex: 1, borderRadius: radius.lg, borderWidth: 1, padding: 12, gap: 2, alignItems: 'flex-start' },
  dot: { width: 8, height: 8, borderRadius: 4 },
  table: { borderRadius: radius.lg, borderWidth: 1, overflow: 'hidden' },
  tr: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 10 },
  td: { flex: 1, textAlign: 'center' },
  first: { flex: 1.3, textAlign: 'left' },
});
