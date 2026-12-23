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
import { radius, type } from '../src/theme/type';
import { Badge, EmptyState, ErrorBox, ListItem, Sheet, Skeleton } from '../src/ui/components';
import { Timeline } from '../src/components/attendance-timeline';
import { CalendarLegend, MonthCalendar, type DayTone } from '../src/ui/month-calendar';

// My attendance: the month at a glance, then each day; a day opens its punch timeline.

type HolidayLite = { _id: string; date?: string; reason?: string };

const dayOf = (r: AttendanceRecord) => istDayOf(r.date ?? r.createdAt ?? '');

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
  const [open, setOpen] = useState<AttendanceRecord | null>(null);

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
  const tones = useMemo(() => {
    const out: Record<string, DayTone> = {};
    for (const h of holidays.data ?? []) if (h.date) out[h.date.slice(0, 10)] = 'holiday';
    for (const r of rows) out[dayOf(r)] = toneOf(attendanceStatus(r));
    return out;
  }, [rows, holidays.data]);

  const counts = useMemo(() => {
    const n = { Present: 0, Absent: 0, Leave: 0 };
    for (const r of rows) {
      const t = toneOf(attendanceStatus(r));
      if (t === 'present') n.Present++;
      else if (t === 'absent') n.Absent++;
      else if (t === 'leave') n.Leave++;
    }
    return n;
  }, [rows]);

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
        onDayPress={(d) => setSelected((cur) => (cur === d ? null : d))}
      />
      <CalendarLegend />

      <View style={s.summary}>
        <Summary label="Present" value={counts.Present} tone="success" />
        <Summary label="Absent" value={counts.Absent} tone="danger" />
        <Summary label="Leave" value={counts.Leave} tone="warning" />
      </View>

      <Text accessibilityRole="header" style={[type.section, { color: c.ink }]}>
        {selected ? formatDayShort(`${selected}T12:00:00+05:30`) : 'Days'}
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
        list.map((r) => {
          const status = attendanceStatus(r);
          const hours = r.totalWorkingHours ?? (r.officeIn ? formatDuration(workedMs(r)) : '—');
          return (
            <ListItem
              key={r._id}
              title={formatDayShort(r.date ?? r.createdAt)}
              subtitle={r.officeIn ? `In ${formatTime(r.officeIn)} · Out ${r.officeOut ? formatTime(r.officeOut) : '—'}` : 'No punches'}
              meta={r.officeIn ? `Worked ${hours}` : undefined}
              right={<Badge tone={statusTone(status)}>{status}</Badge>}
              onPress={() => setOpen(r)}
              accessibilityLabel={`${formatDayShort(r.date ?? r.createdAt)}, ${status}. Open timeline`}
            />
          );
        })
      )}

      <Sheet open={Boolean(open)} title={open ? formatDayShort(open.date ?? open.createdAt) : ''} onClose={() => setOpen(null)}>
        {open ? <Timeline record={open} /> : null}
      </Sheet>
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
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
