import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '../components/icon';
import { useColors } from '../theme/theme';
import { radius, type } from '../theme/type';
import { Button, Sheet } from './components';

// A date picker in a bottom sheet: a Mon-first month grid ('day') or a 12-month grid ('month').
// Values are plain "yyyy-mm-dd" / "yyyy-mm" strings (IST calendar days); no platform date input.

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] as const;

const pad = (n: number) => String(n).padStart(2, '0');
const todayIst = () => new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);

/** Weeks of `month` ("yyyy-mm"), Mon-first, null for padding cells. */
function weeksOf(month: string): (string | null)[][] {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const first = new Date(Date.UTC(y, m - 1, 1));
  const lead = (first.getUTCDay() + 6) % 7; // Mon = 0
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let d = 1; d <= days; d++) cells.push(`${month}-${pad(d)}`);
  while (cells.length % 7) cells.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

function shiftMonth(month: string, by: number): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
}

/** "Tue, 23 Dec 2026" for a "yyyy-mm-dd" day. */
export function dayLabel(day: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return '';
  const d = new Date(`${day}T00:00:00Z`);
  return d.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

/** "November 2026" for a "yyyy-mm" month. */
export function monthLabel(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return y && m ? `${MONTH_NAMES[m - 1]} ${y}` : '';
}

export function DatePickerSheet({
  open,
  title,
  mode = 'day',
  value,
  min,
  onPick,
  onClose,
}: {
  open: boolean;
  title: string;
  mode?: 'day' | 'month';
  /** "yyyy-mm-dd" (day) or "yyyy-mm" (month); empty = nothing chosen yet. */
  value: string;
  /** Earliest selectable value, same format. */
  min?: string | undefined;
  onPick: (value: string) => void;
  onClose: () => void;
}) {
  const c = useColors();
  const start = value || min || todayIst();
  const [month, setMonth] = useState(start.slice(0, 7));
  const [year, setYear] = useState(Number(start.slice(0, 4)));

  const header = (label: string, prev: () => void, next: () => void) => (
    <View style={s.nav}>
      <Pressable accessibilityRole="button" accessibilityLabel="Previous" onPress={prev} style={[s.navBtn, { borderColor: c.line }]}>
        <View style={{ transform: [{ scaleX: -1 }] }}>
          <Icon name="chevron" size={18} color={c.ink} />
        </View>
      </Pressable>
      <Text style={[type.item, { color: c.ink, flex: 1, textAlign: 'center' }]}>{label}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Next" onPress={next} style={[s.navBtn, { borderColor: c.line }]}>
        <Icon name="chevron" size={18} color={c.ink} />
      </Pressable>
    </View>
  );

  return (
    <Sheet open={open} title={title} onClose={onClose}>
      {mode === 'day' ? (
        <View style={{ gap: 6 }}>
          {header(monthLabel(month), () => setMonth(shiftMonth(month, -1)), () => setMonth(shiftMonth(month, 1)))}
          <View style={s.row}>
            {WEEKDAYS.map((w) => (
              <Text key={w} style={[type.caption, s.cell, { color: c['ink-muted'], textAlign: 'center' }]}>
                {w}
              </Text>
            ))}
          </View>
          {weeksOf(month).map((week, i) => (
            <View key={i} style={s.row}>
              {week.map((day, j) => {
                if (!day) return <View key={j} style={s.cell} />;
                const off = Boolean(min && day < min);
                const on = day === value;
                const today = day === todayIst();
                return (
                  <Pressable
                    key={day}
                    accessibilityRole="button"
                    accessibilityLabel={dayLabel(day)}
                    accessibilityState={{ selected: on, disabled: off }}
                    disabled={off}
                    onPress={() => onPick(day)}
                    style={s.cell}
                  >
                    <View
                      style={[
                        s.day,
                        on && { backgroundColor: c.primary },
                        !on && today && { borderWidth: 1, borderColor: c.primary },
                      ]}
                    >
                      <Text
                        style={[
                          type.meta,
                          type.tabular,
                          { color: on ? '#ffffff' : off ? c.subtle : c.ink },
                        ]}
                      >
                        {Number(day.slice(8))}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
      ) : (
        <View style={{ gap: 10 }}>
          {header(String(year), () => setYear(year - 1), () => setYear(year + 1))}
          <View style={s.months}>
            {MONTHS.map((label, i) => {
              const m = `${year}-${pad(i + 1)}`;
              const off = Boolean(min && m < min);
              const on = m === value;
              return (
                <Pressable
                  key={m}
                  accessibilityRole="button"
                  accessibilityLabel={monthLabel(m)}
                  accessibilityState={{ selected: on, disabled: off }}
                  disabled={off}
                  onPress={() => onPick(m)}
                  style={[
                    s.monthTile,
                    on ? { backgroundColor: c.primary, borderColor: c.primary } : { backgroundColor: c.surface, borderColor: c.line },
                  ]}
                >
                  <Text style={[type.meta, { color: on ? '#ffffff' : off ? c.subtle : c.ink }]}>{label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}
      <Button label="Close" variant="outline" onPress={onClose} />
    </Sheet>
  );
}

/** A tappable field that shows the chosen date and opens the sheet. */
export function DateInput({
  label,
  value,
  placeholder,
  error,
  required = false,
  onPress,
}: {
  label: string;
  value: string;
  placeholder: string;
  error?: string | undefined;
  required?: boolean;
  onPress: () => void;
}) {
  const c = useColors();
  return (
    <View style={{ gap: 6 }}>
      <Text style={[type.meta, { color: c.ink }]}>
        {label}
        {required ? ' *' : ''}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value || placeholder}`}
        accessibilityHint={error}
        onPress={onPress}
        style={[s.input, { backgroundColor: c.surface, borderColor: error ? c.destructive : c.input }]}
      >
        <Icon name="calendar" size={18} color={c['ink-muted']} />
        <Text style={[type.body, { color: value ? c.ink : c.subtle, flex: 1 }]}>{value || placeholder}</Text>
      </Pressable>
      {error ? (
        <Text accessibilityRole="alert" style={[type.caption, { color: c.destructive }]}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  nav: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  navBtn: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row' },
  cell: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 44 },
  day: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  months: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  monthTile: { width: '31%', flexGrow: 1, height: 48, borderRadius: radius.md, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  input: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, borderRadius: radius.md, borderWidth: 1, paddingHorizontal: 14 },
});
