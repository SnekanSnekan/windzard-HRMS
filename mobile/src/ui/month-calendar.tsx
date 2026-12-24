import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '../components/icon';
import { useColors, useTones } from '../theme/theme';
import { radius, type } from '../theme/type';

// A Monday-first month grid with prev / next. Each day can carry a tone dot; holidays get the
// holiday tint. Days are yyyy-mm-dd strings in IST, months yyyy-mm.

export type DayTone = 'present' | 'absent' | 'leave' | 'holiday' | 'other';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

const pad = (n: number) => String(n).padStart(2, '0');

export function shiftMonth(month: string, by: number): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
}

/** Weeks of yyyy-mm-dd (null for padding cells). */
function weeks(month: string): (string | null)[][] {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const first = new Date(Date.UTC(y, m - 1, 1));
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const lead = (first.getUTCDay() + 6) % 7; // Monday = 0
  const cells: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let d = 1; d <= days; d++) cells.push(`${month}-${pad(d)}`);
  while (cells.length % 7) cells.push(null);
  const out: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) out.push(cells.slice(i, i + 7));
  return out;
}

export function monthLabel(month: string): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

export function MonthCalendar({
  month,
  onMonthChange,
  tones,
  selected,
  today,
  onDayPress,
  maxMonth,
  maxDay,
}: {
  month: string;
  onMonthChange: (month: string) => void;
  tones: Record<string, DayTone | undefined>;
  selected?: string | null;
  today?: string;
  onDayPress?: (day: string) => void;
  /** Months after this one cannot be opened. */
  maxMonth?: string;
  /** Days after this one are greyed out and cannot be picked. */
  maxDay?: string;
}) {
  const c = useColors();
  const t = useTones();
  const dot: Record<DayTone, string> = {
    present: t.success.fg,
    absent: t.danger.fg,
    leave: t.warning.fg,
    holiday: c.holiday,
    other: t.neutral.fg,
  };
  const canNext = !maxMonth || month < maxMonth;

  return (
    <View style={[s.wrap, { backgroundColor: c.surface, borderColor: c.line }]}>
      <View style={s.head}>
        <Pressable accessibilityRole="button" accessibilityLabel="Previous month" onPress={() => onMonthChange(shiftMonth(month, -1))} style={[s.nav, { backgroundColor: c.muted }]}>
          <View style={{ transform: [{ scaleX: -1 }] }}>
            <Icon name="chevron" size={18} color={c.ink} />
          </View>
        </Pressable>
        <Text accessibilityRole="header" style={[type.item, { color: c.ink, flex: 1, textAlign: 'center' }]}>
          {monthLabel(month)}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Next month"
          accessibilityState={{ disabled: !canNext }}
          disabled={!canNext}
          onPress={() => onMonthChange(shiftMonth(month, 1))}
          style={[s.nav, { backgroundColor: c.muted, opacity: canNext ? 1 : 0.4 }]}
        >
          <Icon name="chevron" size={18} color={c.ink} />
        </Pressable>
      </View>
      <View style={s.row}>
        {WEEKDAYS.map((w) => (
          <Text key={w} style={[type.caption, s.cell, { color: c['ink-muted'], textAlign: 'center' }]}>
            {w}
          </Text>
        ))}
      </View>
      {weeks(month).map((week, i) => (
        <View key={i} style={s.row}>
          {week.map((day, j) => {
            if (!day) return <View key={j} style={s.cell} />;
            const tone = tones[day];
            const isSel = selected === day;
            const isToday = today === day;
            const holiday = tone === 'holiday';
            const future = Boolean(maxDay && day > maxDay);
            return (
              <Pressable
                key={day}
                accessibilityRole="button"
                accessibilityLabel={`${day}${tone ? `, ${tone}` : ''}`}
                accessibilityState={{ selected: isSel, disabled: future }}
                disabled={!onDayPress || future}
                onPress={() => onDayPress?.(day)}
                style={[s.cell, future && { opacity: 0.3 }]}
              >
                <View
                  style={[
                    s.day,
                    holiday && { backgroundColor: c['holiday-bg'] },
                    isToday && { borderWidth: 1.5, borderColor: c.primary },
                    isSel && { backgroundColor: c.hero },
                  ]}
                >
                  <Text style={[type.meta, type.tabular, { color: isSel ? '#ffffff' : holiday ? c.holiday : c.ink }]}>{Number(day.slice(8))}</Text>
                </View>
                <View style={[s.dot, { backgroundColor: tone && !holiday ? dot[tone] : 'transparent' }]} />
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

/** Legend under the calendar. */
export function CalendarLegend() {
  const c = useColors();
  const t = useTones();
  const items: [string, string][] = [
    ['Present', t.success.fg],
    ['Absent', t.danger.fg],
    ['Leave', t.warning.fg],
    ['Holiday', c.holiday],
  ];
  return (
    <View style={s.legend}>
      {items.map(([label, color]) => (
        <View key={label} style={s.legendItem}>
          <View style={[s.dot, { backgroundColor: color }]} />
          <Text style={[type.caption, { color: c['ink-muted'] }]}>{label}</Text>
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { borderRadius: radius.xl, borderWidth: 1, padding: 12, gap: 6 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  nav: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row' },
  cell: { flex: 1, alignItems: 'center', paddingVertical: 2, gap: 3 },
  day: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 6, height: 6, borderRadius: 3 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, justifyContent: 'center' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
