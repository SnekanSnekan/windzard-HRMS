import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '../src/api/client';
import { useTeamToday } from '../src/api/team';
import { refName } from '../src/api/types';
import { Icon, type IconName } from '../src/components/icon';
import { NextHoliday } from '../src/components/home-parts';
import { PunchCard } from '../src/components/punch-card';
import { ScreenFrame } from '../src/components/screen-frame';
import { IconBubble, StatTile } from '../src/components/ui';
import { canPerm } from '../src/lib/can';
import { formatDayShort, greeting } from '../src/lib/format';
import { useAccess, useUser } from '../src/lib/session';
import { useColors } from '../src/theme/theme';
import { radius, type } from '../src/theme/type';
import { Skeleton } from '../src/ui/components';

// Approvers' landing: today across the team (hero), what waits for a decision, quick links, and
// their own punch card.

const WHITE_MUTED = 'rgba(255,255,255,0.62)';
const WHITE_FAINT = 'rgba(255,255,255,0.12)';

type Decidable = { _id: string; approvalStatus?: string; status?: string };
const undecided = (v: string | undefined) => !v || v === 'inprocessing';

function usePendingCount(path: string, field: 'approvalStatus' | 'status', enabled: boolean) {
  return useQuery({
    queryKey: ['pending', path],
    queryFn: async () => ((await api.get<Decidable[]>(path)).data ?? []).filter((r) => undecided(r[field])).length,
    enabled,
    retry: 0,
  });
}

export default function DashboardScreen() {
  const c = useColors();
  const router = useRouter();
  const qc = useQueryClient();
  const user = useUser();
  const access = useAccess();
  const team = useTeamToday();
  const [refreshing, setRefreshing] = useState(false);

  const leave = usePendingCount('/api/leave-requests', 'approvalStatus', canPerm(access, 'LV-REQ:approve'));
  const payslip = usePendingCount('/api/payslip-requests', 'status', canPerm(access, 'PY-REQ:approve'));

  const present = team.members.filter((m) => m.state === 'in' || m.state === 'closed').length;
  const onLeave = team.members.filter((m) => m.state === 'leave').length;
  const notIn = team.members.length - present - onLeave;
  const total = team.members.length || 1;

  async function refresh() {
    setRefreshing(true);
    await qc.invalidateQueries();
    setRefreshing(false);
  }

  const subtitle = [refName(user?.designation), refName(user?.department)].filter(Boolean).join(' · ');
  const count = (q: { data?: number; error: unknown; isLoading: boolean }) => (q.isLoading ? '…' : q.error ? '—' : String(q.data ?? 0));

  return (
    <ScreenFrame
      title={`${greeting()}, ${user?.firstName ?? ''}`.trim()}
      subtitle={subtitle || undefined}
      back={false}
      onRefresh={() => void refresh()}
      refreshing={refreshing}
    >
      {team.isLoading ? (
        <Skeleton height={180} label="Loading today's team" />
      ) : (
        <Pressable accessibilityRole="button" accessibilityLabel={`Team today: ${present} present, ${notIn} not in, ${onLeave} on leave. Open Team`} onPress={() => router.navigate('/team')}>
          <View style={[s.hero, { backgroundColor: c.hero }]}>
            <View style={s.row}>
              <Text style={[type.overline, { color: WHITE_MUTED, flex: 1 }]}>Team today · {formatDayShort(new Date())}</Text>
              <Icon name="chevron" size={18} color={WHITE_MUTED} />
            </View>
            <View style={s.row}>
              <Text style={[type.hero, { color: '#ffffff' }]}>{present}</Text>
              <Text style={[type.bodyMedium, { color: WHITE_MUTED }]}>of {team.members.length} in the office</Text>
            </View>
            <View style={[s.bar, { backgroundColor: WHITE_FAINT }]}>
              <View style={{ width: `${(present / total) * 100}%`, backgroundColor: c.primary }} />
              <View style={{ width: `${(onLeave / total) * 100}%`, backgroundColor: 'rgba(255,255,255,0.45)' }} />
            </View>
            <View style={s.counts}>
              <HeroCount label="Present" value={present} />
              <HeroCount label="Not in" value={notIn} />
              <HeroCount label="On leave" value={onLeave} />
            </View>
          </View>
        </Pressable>
      )}

      <View style={s.tiles}>
        {canPerm(access, 'LV-REQ:approve') ? <StatTile label="Leave" value={count(leave)} caption="Waiting for you" icon="calendar" /> : null}
        {canPerm(access, 'PY-REQ:approve') ? <StatTile label="Payslip" value={count(payslip)} caption="Requests waiting" icon="rupee" /> : null}
      </View>

      <View style={s.links}>
        <QuickLink icon="check" label="Approvals" onPress={() => router.navigate('/approvals')} />
        <QuickLink icon="users" label="Team" onPress={() => router.navigate('/team')} />
        <QuickLink icon="clock" label="My attendance" onPress={() => router.navigate('/attendance')} />
      </View>

      <Text accessibilityRole="header" style={[type.section, { color: c.ink }]}>
        My day
      </Text>
      <PunchCard />
      <NextHoliday />
    </ScreenFrame>
  );
}

function HeroCount({ label, value }: { label: string; value: number }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={[type.number, { color: '#ffffff' }]}>{value}</Text>
      <Text style={[type.caption, { color: WHITE_MUTED }]}>{label}</Text>
    </View>
  );
}

function QuickLink({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [s.link, { backgroundColor: c.surface, borderColor: c.line }, pressed && { opacity: 0.7 }]}
    >
      <IconBubble name={icon} size={36} fg={c['accent-ink']} bg={c.accent} />
      <Text style={[type.meta, { color: c.ink, textAlign: 'center' }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  hero: { borderRadius: radius.xl, padding: 20, gap: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  bar: { flexDirection: 'row', height: 6, borderRadius: 3, overflow: 'hidden' },
  counts: { flexDirection: 'row', gap: 10 },
  tiles: { flexDirection: 'row', gap: 10 },
  links: { flexDirection: 'row', gap: 10 },
  link: { flex: 1, alignItems: 'center', gap: 8, borderRadius: radius.lg, borderWidth: 1, paddingVertical: 14, paddingHorizontal: 8 },
});
