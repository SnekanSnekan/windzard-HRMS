import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  attendanceKeys,
  attendanceUserId,
  getTodayAttendance,
  punch,
  punchState,
  PUNCH_STEPS,
  workedMs,
  type AttendanceRecord,
  type PunchField,
} from '../api/attendance';
import { ApiError } from '../api/client';
import { formatClock, formatDayShort, formatDuration, formatTime, formatTimeOfDay } from '../lib/format';
import { useUser } from '../lib/session';
import { PUNCH_COLORS, useColors } from '../theme/theme';
import { FONT, radius, type } from '../theme/type';
import { ErrorBox, SHADOW_BRAND, Skeleton, useConfirm, useToast } from '../ui/components';
import { Icon, type IconName } from './icon';
import { serverNow } from '../lib/server-clock';

// The hero punch card (Enterprise hero-card pattern, HRMS inverse surface): live worked time,
// the day's punch steps in the web's dot colours, a bar to 9 h, and ONE red action — the next
// punch. Lunch / Break are the quiet buttons beside it. Used by Home and Dashboard.

const TARGET_MS = 9 * 3600_000;
const WHITE_MUTED = 'rgba(255,255,255,0.62)';
const WHITE_FAINT = 'rgba(255,255,255,0.14)';

const LABEL: Record<PunchField, string> = Object.fromEntries(PUNCH_STEPS.map((s) => [s.field, s.label])) as Record<PunchField, string>;

export function usePunchToday() {
  const me = useUser();
  const query = useQuery({ queryKey: attendanceKeys.today, queryFn: getTodayAttendance });
  const mine = query.data?.find((r) => attendanceUserId(r) === me?._id) ?? null;
  return { ...query, record: mine };
}

export function PunchCard() {
  const c = useColors();
  const toast = useToast();
  const confirm = useConfirm();
  const qc = useQueryClient();
  const { record, isLoading, error, refetch } = usePunchToday();
  const state = punchState(record);
  const working = Boolean(record?.officeIn) && !state.closed;

  // server-aligned, like the web: the punch stamps are the server's, so the timer measures against its clock
  const [now, setNow] = useState(() => serverNow());
  useEffect(() => {
    // before Office In it is the time of day, then the worked time; only a closed day stands still
    if (state.closed) return;
    setNow(serverNow());
    const t = setInterval(() => setNow(serverNow()), 1000);
    return () => clearInterval(t);
  }, [state.closed]);

  const mutation = useMutation({
    mutationFn: (field: PunchField) => punch(field, record),
    onSuccess: (_r, field) => {
      toast(`${LABEL[field]} at ${formatTime(new Date())}`, 'success');
      void qc.invalidateQueries({ queryKey: attendanceKeys.all });
    },
    onError: (e) => {
      toast(e instanceof ApiError || e instanceof Error ? e.message : 'Could not punch', 'danger');
      void qc.invalidateQueries({ queryKey: attendanceKeys.all });
    },
  });

  if (isLoading) return <Skeleton height={300} label="Loading today's attendance" />;
  if (error && !record) return <ErrorBox message={error.message} onRetry={() => void refetch()} />;

  const ms = workedMs(record, now);
  const progress = Math.min(1, ms / TARGET_MS);

  // the one red action
  const primary: PunchField | null = !record?.officeIn
    ? 'officeIn'
    : state.closed
      ? null
      : state.onLunch
        ? 'lunchOut'
        : state.onBreak
          ? 'breakOut'
          : 'officeOut';
  const quiet: PunchField[] = working && !state.onLunch && !state.onBreak ? (['lunchIn', 'breakIn'] as PunchField[]).filter((f) => !state.refusal[f]) : [];

  async function press(field: PunchField) {
    if (field === 'officeOut') {
      const ok = await confirm({
        title: 'Office Out?',
        body: `You have worked ${formatDuration(workedMs(record, serverNow()))} today. This closes your day.`,
        confirmLabel: 'Office Out',
        variant: 'danger',
      });
      if (!ok) return;
    }
    mutation.mutate(field);
  }

  const statusText = !record?.officeIn
    ? 'Not in yet'
    : state.closed
      ? 'Day closed'
      : state.onLunch
        ? 'On lunch'
        : state.onBreak
          ? 'On break'
          : 'Working';

  return (
    <View style={[s.card, { backgroundColor: c.hero }]} accessibilityLabel="Today's punch card">
      <View style={s.row}>
        <Text style={[type.overline, { color: WHITE_MUTED, flex: 1 }]}>Today · {formatDayShort(new Date())}</Text>
        <View style={[s.status, { backgroundColor: WHITE_FAINT }]}>
          <View style={[s.dot, { backgroundColor: working ? PUNCH_COLORS.officeIn : state.closed ? PUNCH_COLORS.officeOut : WHITE_MUTED }]} />
          <Text style={[type.caption, { color: '#ffffff' }]}>{statusText}</Text>
        </View>
      </View>

      <View>
        <Text
          accessibilityLabel={record?.officeIn ? `Worked ${formatDuration(ms)}` : `Time now ${formatTime(now)}`}
          numberOfLines={1}
          adjustsFontSizeToFit
          style={[type.hero, type.tabular, { color: '#ffffff' }]}
        >
          {record?.officeIn ? formatClock(ms) : formatTimeOfDay(now)}
        </Text>
        <Text style={[type.meta, { color: WHITE_MUTED }]}>
          {record?.officeIn ? `Office In at ${formatTime(record.officeIn)} · target 9h 00m` : 'Punch Office In to start your day'}
        </Text>
      </View>

      <View style={[s.track, { backgroundColor: WHITE_FAINT }]} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }}>
        <View style={[s.fill, { width: `${progress * 100}%`, backgroundColor: c.primary }]} />
      </View>

      <View style={s.steps}>
        {PUNCH_STEPS.map((step) => {
          const at = record?.[step.field];
          return (
            <View key={step.field} style={s.step} accessibilityLabel={`${step.label} ${at ? formatTime(at) : 'not punched'}`}>
              <View style={[s.dot, { backgroundColor: at ? PUNCH_COLORS[step.field] : WHITE_FAINT }]} />
              <View>
                <Text style={[type.caption, { color: WHITE_MUTED }]}>{step.label}</Text>
                <Text style={[type.meta, type.tabular, { color: at ? '#ffffff' : WHITE_MUTED }]}>{at ? formatTime(at) : '—'}</Text>
              </View>
            </View>
          );
        })}
      </View>

      {primary ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={LABEL[primary]}
          accessibilityState={{ busy: mutation.isPending, disabled: mutation.isPending }}
          disabled={mutation.isPending}
          onPress={() => void press(primary)}
          style={({ pressed }) => [s.cta, SHADOW_BRAND, { backgroundColor: pressed ? c['primary-hover'] : c.primary }]}
        >
          {mutation.isPending ? <ActivityIndicator color="#ffffff" /> : <Icon name={ICON[primary]} size={20} color="#ffffff" />}
          <Text style={[type.button, { color: '#ffffff', fontFamily: FONT.bold }]}>{LABEL[primary]}</Text>
        </Pressable>
      ) : (
        <View style={[s.closed, { backgroundColor: WHITE_FAINT }]}>
          <Icon name="check" size={18} color="#ffffff" />
          <Text style={[type.bodyMedium, { color: '#ffffff' }]}>
            Day closed · {record?.totalWorkingHours ?? formatDuration(ms)}
          </Text>
        </View>
      )}

      {quiet.length ? (
        <View style={s.row}>
          {quiet.map((f) => (
            <Pressable
              key={f}
              accessibilityRole="button"
              accessibilityLabel={LABEL[f]}
              disabled={mutation.isPending}
              onPress={() => void press(f)}
              style={({ pressed }) => [s.ghost, { borderColor: 'rgba(255,255,255,0.24)' }, pressed && { backgroundColor: WHITE_FAINT }]}
            >
              <Icon name={ICON[f]} size={16} color="#ffffff" />
              <Text style={[type.meta, { color: '#ffffff' }]}>{LABEL[f]}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const ICON: Record<PunchField, IconName> = {
  officeIn: 'clock',
  lunchIn: 'coffee',
  lunchOut: 'coffee',
  breakIn: 'pause',
  breakOut: 'pause',
  officeOut: 'logout',
};

/** Exported for tests and other screens that show a record's punches. */
export type { AttendanceRecord };

const s = StyleSheet.create({
  card: { borderRadius: radius.xl, padding: 20, gap: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: radius.pill, paddingHorizontal: 10, height: 26 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
  steps: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  step: { width: '33.33%', flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  cta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, height: 56, borderRadius: radius.pill },
  closed: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 52, borderRadius: radius.pill },
  ghost: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 44, borderRadius: radius.pill, borderWidth: 1 },
});
