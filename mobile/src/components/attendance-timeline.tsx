import { StyleSheet, Text, View } from 'react-native';
import { attendanceStatus, PUNCH_STEPS, statusTone, workedMs, type AttendanceRecord } from '../api/attendance';
import { formatDuration, formatTime } from '../lib/format';
import { PUNCH_COLORS, useColors } from '../theme/theme';
import { type } from '../theme/type';
import { Badge } from '../ui/components';

/** Every punch of the day in order, with the web's dot colours; earlier breaks included. */
export function Timeline({ record }: { record: AttendanceRecord }) {
  const c = useColors();
  const status = attendanceStatus(record);
  const events: { label: string; at: string; color: string }[] = [];
  for (const step of PUNCH_STEPS) {
    const at = record[step.field];
    if (at) events.push({ label: step.label, at, color: PUNCH_COLORS[step.field] });
  }
  (record.breaks ?? []).forEach((b) => {
    if (b.breakIn) events.push({ label: 'Break In', at: b.breakIn, color: PUNCH_COLORS.breakIn });
    if (b.breakOut) events.push({ label: 'Break Out', at: b.breakOut, color: PUNCH_COLORS.breakOut });
  });
  events.sort((a, b) => a.at.localeCompare(b.at));

  return (
    <View style={{ gap: 14 }}>
      <View style={s.row}>
        <Badge tone={statusTone(status)}>{status}</Badge>
        {record.officeIn ? (
          <Text style={[type.meta, { color: c['ink-2'] }]}>Worked {record.totalWorkingHours ?? formatDuration(workedMs(record))}</Text>
        ) : null}
      </View>
      {events.length ? (
        <View>
          {events.map((e, i) => (
            <View key={`${e.label}${e.at}`} style={s.event}>
              <View style={s.rail}>
                <View style={[s.bullet, { backgroundColor: e.color }]} />
                {i < events.length - 1 ? <View style={[s.line, { backgroundColor: c.line }]} /> : null}
              </View>
              <Text style={[type.bodyMedium, { color: c.ink, flex: 1 }]}>{e.label}</Text>
              <Text style={[type.meta, type.tabular, { color: c['ink-2'] }]}>{formatTime(e.at)}</Text>
            </View>
          ))}
        </View>
      ) : (
        <Text style={[type.body, { color: c['ink-muted'] }]}>No punches on this day.</Text>
      )}
    </View>
  );
}


const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  event: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, minHeight: 40 },
  rail: { width: 12, alignItems: 'center', alignSelf: 'stretch' },
  bullet: { width: 12, height: 12, borderRadius: 6, marginTop: 5 },
  line: { width: 2, flex: 1, marginTop: 2 },
});
