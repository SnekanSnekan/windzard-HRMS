import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';
import type { DashEvent, DashNotice, PersonRef, Task } from '../api/dashboard';
import { Icon, type IconName } from '../components/icon';
import { Avatar, Mark } from '../components/ui';
import { useColors, useTones } from '../theme/theme';
import { FONT, type } from '../theme/type';
import { Card, Sheet } from '../ui/components';
import { DatePickerSheet, monthLabel as monthName } from '../ui/date-picker-sheet';
import {
  bucketSeries,
  bySource,
  formatDate,
  formatDayMonth,
  formatNumber,
  formatPercent,
  initialsOf,
  isDropped,
  isFollowUp,
  isInterview,
  isJoined,
  isPending,
  monthLabel,
  percent,
  shortName,
  type Group,
  PERIOD_OPTIONS,
  isMonthPeriod,
  type Period,
} from './metrics';

// The web dashboard's cards (src/features/dashboard/components/*), one column for a phone.
// Same labels, numbers and rules; the web's hover tooltips become taps or always-shown values.

const go = (router: ReturnType<typeof useRouter>, href: string) => router.navigate(href as never);

/* ---------- small shared bits ---------- */

export function Delta({ value, plain = false }: { value: number | null | undefined; plain?: boolean }) {
  const tones = useTones();
  if (value === null || value === undefined) return null;
  const t = value >= 0 ? tones.success : tones.brand;
  return (
    <View style={[s.delta, !plain && { backgroundColor: t.bg, paddingHorizontal: 8 }]}>
      <Text style={[s.deltaText, { color: t.fg }]}>
        {value >= 0 ? '↗' : '↘'} {formatPercent(Math.abs(value))}
      </Text>
    </View>
  );
}

function PersonAvatar({ person, size = 28 }: { person?: PersonRef | null; size?: number }) {
  return <Avatar initials={initialsOf(person)} size={size} />;
}

function Monogram({ label, active = false }: { label: string; active?: boolean }) {
  const c = useColors();
  return (
    <View style={[s.mono, { backgroundColor: active ? c.primary : c.accent }]}>
      <Text style={[s.monoText, { color: active ? '#ffffff' : c.primary }]}>{label.slice(0, 2).toUpperCase()}</Text>
    </View>
  );
}

function Pill({ children, dark = false }: { children: string; dark?: boolean }) {
  const c = useColors();
  return (
    <View style={[s.pill, { backgroundColor: dark ? c.hero : c.muted }]}>
      <Text style={[s.pillText, { color: dark ? '#ffffff' : c['ink-2'] }]}>{children}</Text>
    </View>
  );
}

/* ---------- header (chip row + period filter) ---------- */

export function DashboardHeader({
  people,
  period,
  onPeriodChange,
  rangeLabel,
  canSeeUsers,
}: {
  people: PersonRef[];
  period: Period;
  onPeriodChange: (period: Period) => void;
  rangeLabel: string;
  canSeeUsers: boolean;
}) {
  const c = useColors();
  const router = useRouter();
  const [selectOpen, setSelectOpen] = useState(false);
  const [monthOpen, setMonthOpen] = useState(false);
  const pickingMonth = isMonthPeriod(period);
  const periodLabel = pickingMonth
    ? monthName(period.slice(6))
    : (PERIOD_OPTIONS.find((o) => o.value === period)?.label ?? 'All time');
  const choices = [
    ...PERIOD_OPTIONS.map((o) => ({
      key: o.value as string,
      label: o.label,
      selected: period === o.value,
      onPress: () => {
        setSelectOpen(false);
        onPeriodChange(o.value);
      },
    })),
    {
      key: 'month',
      label: pickingMonth ? `Pick a month (${periodLabel})` : 'Pick a month',
      selected: pickingMonth,
      onPress: () => {
        setSelectOpen(false);
        // iOS cannot open a second modal while the first is still closing
        setTimeout(() => setMonthOpen(true), 350);
      },
    },
  ];
  return (
    <View style={{ gap: 14 }}>
      <View style={s.chipRow}>
        <Pressable
          onPress={() => go(router, canSeeUsers ? '/users' : '/tasks')}
          accessibilityRole="link"
          accessibilityLabel={canSeeUsers ? 'Users' : 'Tasks'}
          style={[s.iconChip, { borderColor: c.line }]}
        >
          <Icon name="plus" size={16} color={c['ink-2']} />
        </Pressable>
        {people.map((p) => (
          <View key={p._id} style={[s.personChip, { borderColor: c.line }]}>
            <PersonAvatar person={p} size={28} />
            <Text style={[type.meta, { color: c.ink }]}>{shortName(p)}</Text>
          </View>
        ))}
        <View style={[s.iconChip, { borderColor: c.line }]}>
          <Mark height={16} />
        </View>
        <Pressable
          onPress={() => go(router, '/tasks')}
          accessibilityRole="link"
          accessibilityLabel="Filter tasks"
          style={[s.iconChip, { borderColor: c.line, marginLeft: 'auto' }]}
        >
          <Icon name="list" size={15} color={c['ink-2']} />
        </Pressable>
      </View>

      <View style={s.periodBar}>
        {/* All time has no dates to show; the select already says it */}
        {period === 'all' ? null : (
          <View style={[s.rangePill, { backgroundColor: c.muted, flexShrink: 1 }]}>
            <Text numberOfLines={1} style={[type.meta, { color: c['ink-2'] }]}>
              {rangeLabel}
            </Text>
          </View>
        )}
        <Pressable
          onPress={() => setSelectOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={`Period: ${periodLabel}`}
          style={[s.periodSelect, { backgroundColor: c.surface, borderColor: c.line }]}
        >
          <Icon name="calendar" size={16} color={c['ink-2']} />
          <Text style={[type.meta, { color: c.ink }]}>{periodLabel}</Text>
          <View style={{ transform: [{ rotate: '90deg' }] }}>
            <Icon name="chevron" size={14} color={c['ink-2']} />
          </View>
        </Pressable>
      </View>
      <Sheet open={selectOpen} title="Select period" onClose={() => setSelectOpen(false)}>
        <View accessibilityRole="radiogroup">
          {choices.map((o) => (
            <Pressable
              key={o.key}
              onPress={o.onPress}
              accessibilityRole="radio"
              accessibilityState={{ checked: o.selected }}
              style={[s.periodOption, o.selected && { backgroundColor: c.accent }]}
            >
              <Text style={[type.bodyMedium, { color: o.selected ? c.primary : c.ink }]}>{o.label}</Text>
              {o.selected ? <Icon name="check" size={18} color={c.primary} /> : null}
            </Pressable>
          ))}
        </View>
      </Sheet>
      <DatePickerSheet
        open={monthOpen}
        title="Pick a month"
        mode="month"
        value={pickingMonth ? period.slice(6) : ''}
        onPick={(m) => {
          setMonthOpen(false);
          onPeriodChange(`month:${m}`);
        }}
        onClose={() => setMonthOpen(false)}
      />
    </View>
  );
}

/* ---------- headline ---------- */

function Sparkline({ values, color }: { values: number[]; color: string }) {
  if (values.length < 2) return null;
  const max = Math.max(...values, 1);
  const min = Math.min(...values);
  const span = Math.max(max - min, 1);
  const pts = values.map((v, i) => [(i / (values.length - 1)) * 200, 8 + (1 - (v - min) / span) * 44] as const);
  const line = pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  return (
    <Svg viewBox="0 0 200 60" preserveAspectRatio="none" style={s.spark} pointerEvents="none">
      <Defs>
        <LinearGradient id="spark-fill" x1="0" x2="0" y1="0" y2="1">
          <Stop offset="0" stopColor={color} stopOpacity={0.28} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Path d={`${line} L200,60 L0,60 Z`} fill="url(#spark-fill)" />
      <Path d={line} fill="none" stroke={color} strokeOpacity={0.55} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function Headline({
  label,
  value,
  delta,
  badge,
  footnote,
  isLoading,
  trend,
}: {
  label: string;
  value: number;
  delta: number | null;
  badge: string | null;
  footnote: ReactNode;
  isLoading: boolean;
  trend: number[];
}) {
  const c = useColors();
  return (
    <View style={[s.headline, { backgroundColor: c.surface, borderColor: c.line }]}>
      <Sparkline values={trend} color={c.primary} />
      <View style={[s.headIconOuter, { backgroundColor: c.surface }]}>
        <View style={[s.headIconInner, { backgroundColor: c.primary }]}>
          <Icon name="task" size={20} color="#ffffff" />
        </View>
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[type.bodyMedium, { color: c['ink-2'] }]}>{label}</Text>
        <View style={s.headValueRow}>
          <Text style={[s.headValue, { color: isLoading ? c.subtle : c.ink }]}>{isLoading ? '—' : formatNumber(value)}</Text>
          <Delta value={delta} />
          {badge ? (
            <View style={[s.delta, { backgroundColor: c.accent, paddingHorizontal: 8 }]}>
              <Text style={[s.deltaText, { color: c.primary }]}>{badge}</Text>
            </View>
          ) : null}
        </View>
        <Text style={[type.caption, { color: c['ink-muted'], marginTop: 6 }]}>{footnote}</Text>
      </View>
    </View>
  );
}

/* ---------- KPI row ---------- */

export type Kpi = { label: string; value: string; delta?: number | null; sub?: string; highlight?: boolean; href?: string };
export type LeaderTile = { title: string; href: string; value?: string; person?: PersonRef; name?: string };

const KPI_LOOK: Record<string, { icon: IconName; tone: 'info' | 'success' | 'red' }> = {
  Employees: { icon: 'users', tone: 'info' },
  Present: { icon: 'calendarCheck', tone: 'red' },
  Joined: { icon: 'check', tone: 'info' },
  Interviews: { icon: 'calendar', tone: 'red' },
  'Join rate': { icon: 'chart', tone: 'success' },
};

function KpiTile({ kpi }: { kpi: Kpi }) {
  const c = useColors();
  const tones = useTones();
  const router = useRouter();
  const look = KPI_LOOK[kpi.label] ?? { icon: 'chart' as IconName, tone: 'info' as const };
  const tone = kpi.highlight ? 'red' : look.tone;
  const chip = tone === 'red' ? { bg: c.primary, fg: '#ffffff' } : tones[tone];
  return (
    <Pressable
      disabled={!kpi.href}
      onPress={() => kpi.href && go(router, kpi.href)}
      accessibilityRole={kpi.href ? 'link' : undefined}
      style={[
        s.kpi,
        { backgroundColor: kpi.highlight ? c.accent : c.surface, borderColor: kpi.highlight ? c.primary : c.line },
      ]}
    >
      <View style={s.kpiHead}>
        <View style={[s.kpiChip, { backgroundColor: chip.bg }]}>
          <Icon name={look.icon} size={13} color={chip.fg} />
        </View>
        <Text style={[type.caption, { color: c['ink-2'], flex: 1 }]} numberOfLines={1}>
          {kpi.label}
        </Text>
      </View>
      <Text style={[s.kpiValue, { color: kpi.highlight ? c.primary : c.ink }]}>{kpi.value}</Text>
      <View style={s.kpiSub}>
        {kpi.delta !== undefined ? <Delta value={kpi.delta} plain /> : null}
        {kpi.sub ? (
          <Text style={[type.caption, { color: c['ink-2'], fontSize: 11 }]} numberOfLines={1}>
            {kpi.sub}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

export function Leader({ leader }: { leader: LeaderTile }) {
  const c = useColors();
  const tones = useTones();
  const router = useRouter();
  const empty = leader.value === undefined;
  return (
    <Pressable
      disabled={empty}
      onPress={() => go(router, leader.href)}
      accessibilityRole={empty ? undefined : 'link'}
      style={[s.leader, { backgroundColor: c.surface, borderColor: c.line }]}
    >
      <View style={s.kpiHead}>
        <View style={[s.leaderChip, { backgroundColor: empty ? c.muted : tones.info.bg }]}>
          <Icon name="flash" size={14} color={empty ? c['ink-muted'] : tones.info.fg} />
        </View>
        <Text style={[type.caption, { color: c['ink-2'] }]}>{leader.title}</Text>
      </View>
      <Text style={[s.kpiValue, { color: empty ? c.subtle : c.ink }]}>{empty ? '-' : leader.value}</Text>
      {empty ? (
        <Text style={[type.meta, { color: c['ink-muted'] }]}>Nothing in this period</Text>
      ) : (
        <View style={s.leaderName}>
          {leader.person ? <PersonAvatar person={leader.person} size={22} /> : null}
          <Text style={[type.meta, { color: c.ink, flex: 1 }]} numberOfLines={1}>
            {leader.name}
          </Text>
          <Icon name="chevron" size={14} color={c['ink-muted']} />
        </View>
      )}
    </Pressable>
  );
}

export function KpiRow({ kpis }: { kpis: Kpi[] }) {
  return (
    <View style={s.kpiRow}>
      {kpis.map((k) => (
        <KpiTile key={k.label} kpi={k} />
      ))}
    </View>
  );
}

/* ---------- share strip ---------- */

export type ShareItem = { key: string; label: string; person?: PersonRef; count: number; tasks?: Task[] };

const WEEK = 7 * 24 * 60 * 60 * 1000;

function topClient(tasks: Task[]) {
  const counts = new Map<string, number>();
  tasks.forEach((t) => {
    const name = t.client?.clientName?.trim();
    if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
  });
  const best = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  return best ? `${best[0]} (${best[1]})` : '-';
}

function SharePanel({ item, total }: { item: ShareItem; total: number }) {
  const c = useColors();
  const router = useRouter();
  const tasks = item.tasks ?? [];
  const share = formatPercent(percent(item.count, total), 2);
  const stats = item.person
    ? [
        { label: 'Total tasks', value: formatNumber(tasks.length) },
        { label: 'Pending', value: formatNumber(tasks.filter(isPending).length) },
        { label: 'Follow-up', value: formatNumber(tasks.filter(isFollowUp).length) },
        { label: 'Task share', value: share },
      ]
    : [
        { label: 'Total tasks', value: formatNumber(tasks.length) },
        { label: 'Task share', value: share },
        { label: 'This week', value: formatNumber(tasks.filter((t) => Date.now() - new Date(t.createdAt).getTime() <= WEEK).length) },
        { label: 'Top client', value: topClient(tasks) },
      ];
  return (
    <View style={[s.panelBox, { backgroundColor: c.surface, borderColor: c.line }]}>
      <Text style={[type.caption, { color: c.ink, fontFamily: FONT.semibold }]} numberOfLines={1}>
        {item.label}
      </Text>
      <View style={s.panelGrid}>
        {stats.map((st) => (
          <View key={st.label} style={s.panelCell}>
            <Text style={[type.meta, { color: c.ink, fontFamily: FONT.semibold }]} numberOfLines={1}>
              {st.value}
            </Text>
            <Text style={[type.caption, { color: c['ink-muted'], fontSize: 11 }]}>{st.label}</Text>
          </View>
        ))}
      </View>
      {!item.person ? (
        <Pressable onPress={() => go(router, '/tasks')} accessibilityRole="link">
          <Text style={[type.caption, { color: c.primary }]}>View tasks</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function ShareStrip({ items, total }: { items: ShareItem[]; total: number }) {
  const c = useColors();
  const router = useRouter();
  const [open, setOpen] = useState<string[]>([]);
  const canExpand = items.some((i) => i.tasks);
  const allOpen = canExpand && items.length > 0 && items.every((i) => open.includes(i.key));
  const toggle = (key: string) => setOpen((cur) => (cur.includes(key) ? cur.filter((v) => v !== key) : [...cur, key]));

  return (
    <View style={{ gap: 8 }}>
      <View style={s.shareGrid}>
        {items.map((item) => (
          <Pressable
            key={item.key}
            disabled={!canExpand || !item.tasks}
            onPress={() => toggle(item.key)}
            accessibilityRole="button"
            accessibilityState={{ expanded: open.includes(item.key) }}
            accessibilityLabel={`${item.label}: ${formatNumber(item.count)} tasks`}
            style={[s.sharePill, { backgroundColor: c.surface, borderColor: open.includes(item.key) ? c.primary : c.line }]}
          >
            {item.person ? (
              <PersonAvatar person={item.person} size={26} />
            ) : (
              <Text style={[type.meta, { color: c.ink, flexShrink: 1 }]} numberOfLines={1}>
                {item.label.charAt(0).toUpperCase() + item.label.slice(1)}
              </Text>
            )}
            <Text style={[type.meta, { color: c.ink, fontFamily: FONT.semibold }]}>{formatNumber(item.count)}</Text>
            <Text style={[type.caption, { color: c['ink-muted'], marginLeft: 'auto' }]}>{formatPercent(percent(item.count, total), 2)}</Text>
          </Pressable>
        ))}
        {items.length === 0 ? <Text style={[type.meta, { color: c['ink-muted'], padding: 8 }]}>No tasks in this period.</Text> : null}
      </View>
      {items.filter((i) => open.includes(i.key)).map((i) => (
        <SharePanel key={i.key} item={i} total={total} />
      ))}
      <Pressable
        onPress={() => (canExpand ? setOpen(allOpen ? [] : items.map((i) => i.key)) : go(router, '/tasks'))}
        accessibilityRole="button"
        style={[s.details, { backgroundColor: c.hero }]}
      >
        <Text style={[type.meta, { color: '#ffffff', fontFamily: FONT.semibold }]}>Details</Text>
      </Pressable>
    </View>
  );
}

/* ---------- client list + sources ---------- */

function CardHeader({ icon, label, href }: { icon: IconName; label: string; href: string }) {
  const c = useColors();
  const router = useRouter();
  return (
    <View style={s.cardHead}>
      <View style={s.cardHeadLabel}>
        <Icon name={icon} size={14} color={c['ink-2']} />
        <Text style={[type.caption, { color: c['ink-2'] }]}>{label}</Text>
      </View>
      <Pressable onPress={() => go(router, href)} accessibilityRole="link" style={[s.filters, { backgroundColor: c.surface, borderColor: c.line }]}>
        <Text style={[type.caption, { color: c.ink }]}>Filters</Text>
        <Icon name="list" size={12} color={c.ink} />
      </Pressable>
    </View>
  );
}

export function ClientList({
  clients,
  total,
  selected,
  onSelect,
}: {
  clients: Group<unknown>[];
  total: number;
  selected: string | null;
  onSelect: (key: string) => void;
}) {
  const c = useColors();
  return (
    <View style={[s.well, { backgroundColor: c.muted }]}>
      <CardHeader icon="list" label="Clients" href="/clients" />
      {clients.slice(0, 4).map((client) => {
        const active = client.key === selected;
        return (
          <Pressable
            key={client.key}
            onPress={() => onSelect(client.key)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            style={[s.clientRow, { backgroundColor: c.surface, borderColor: active ? c.primary : 'transparent' }]}
          >
            <Monogram label={client.label} active={active} />
            <Text style={[type.meta, { color: c.ink, flex: 1 }]} numberOfLines={1}>
              {client.label}
            </Text>
            <Text style={[type.meta, { color: c.ink, fontFamily: FONT.semibold }]}>{formatNumber(client.tasks.length)}</Text>
            <Pill>{formatPercent(percent(client.tasks.length, total), 0)}</Pill>
          </Pressable>
        );
      })}
      {clients.length === 0 ? (
        <View style={[s.clientRow, { backgroundColor: c.surface, borderColor: 'transparent', justifyContent: 'center', paddingVertical: 20 }]}>
          <Text style={[type.meta, { color: c['ink-muted'] }]}>No client tasks yet.</Text>
        </View>
      ) : null}
    </View>
  );
}

export function SourceBars({ sources }: { sources: Group<null>[] }) {
  const c = useColors();
  const top = sources.slice(0, 5);
  const max = Math.max(1, ...top.map((x) => x.tasks.length));
  return (
    <View style={[s.well, { backgroundColor: c.muted }]}>
      <CardHeader icon="chart" label="Sources" href="/tasks" />
      <View style={s.bars} accessibilityLabel="Candidates by source">
        {top.map((src, i) => (
          <View key={src.key} style={s.barCol}>
            <Text style={[type.caption, { color: c['ink-2'], fontSize: 10, textAlign: 'center' }]} numberOfLines={1}>
              {formatNumber(src.tasks.length)}
            </Text>
            <View
              style={[
                s.bar,
                {
                  height: `${Math.max(22, (src.tasks.length / max) * 100) * 0.85}%`,
                  backgroundColor: i === 0 ? c.surface : c.canvas,
                  borderColor: c.line,
                  borderWidth: i === 0 ? 0 : 1,
                },
              ]}
            >
              <Monogram label={src.label} />
            </View>
          </View>
        ))}
        {top.length === 0 ? <Text style={[type.meta, { color: c['ink-muted'], margin: 'auto' }]}>No sources recorded.</Text> : null}
      </View>
      {top.length ? (
        <Text style={[type.caption, { color: c['ink-muted'] }]} numberOfLines={2}>
          {top.map((x) => x.label).join(' · ')}
        </Text>
      ) : null}
      <View>
        <Text style={[type.caption, { color: c['ink-2'] }]}>Candidates count</Text>
        <Text style={[type.caption, { color: c.ink, fontFamily: FONT.semibold }]}>by source</Text>
      </View>
    </View>
  );
}

/* ---------- client value (weekly bars) ---------- */

const METRICS = [
  { id: 'tasks', label: 'Tasks' },
  { id: 'joined', label: 'Joined' },
  { id: 'rate', label: 'Rate' },
] as const;
type MetricId = (typeof METRICS)[number]['id'];

export function ClientTrend({ name, tasks }: { name: string; tasks: Task[] }) {
  const c = useColors();
  const [metric, setMetric] = useState<MetricId>('tasks');
  const weeks = bucketSeries(tasks, 12, 7);
  const valueOf = (w: (typeof weeks)[number]) =>
    metric === 'tasks' ? w.tasks : metric === 'joined' ? w.joined : Math.round(percent(w.joined, w.tasks));
  const values = weeks.map(valueOf);
  const format = (v: number) => (metric === 'rate' ? `${v}%` : formatNumber(v));
  const step = Math.max(1, Math.ceil(Math.max(1, ...values) / 3));
  const scaleMax = step * 3;
  const ticks = [scaleMax, step * 2, step];
  const labelled = new Set(
    values
      .map((value, index) => ({ value, index }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 2)
      .filter((x) => x.value > 0)
      .map((x) => x.index),
  );
  const totalTasks = weeks.reduce((sum, w) => sum + w.tasks, 0);
  const totalJoined = weeks.reduce((sum, w) => sum + w.joined, 0);
  const months = 3;
  const CHART = 144;

  return (
    <View style={[s.well, { backgroundColor: c.muted, padding: 0, overflow: 'hidden' }]}>
      <View style={[s.trendHead, { padding: 12 }]}>
        <View style={s.cardHeadLabel}>
          <View style={[s.trendIcon, { backgroundColor: c.surface, borderColor: c.line }]}>
            <Icon name="briefcase" size={14} color={c.primary} />
          </View>
          <View>
            <Text style={[type.caption, { color: c['ink-muted'] }]}>Client value</Text>
            <Text style={[type.meta, { color: c.ink, fontFamily: FONT.semibold }]} numberOfLines={1}>
              {name}
            </Text>
          </View>
        </View>
        <View style={[s.tabs, { backgroundColor: c.surface, borderColor: c.line }]} accessibilityRole="tablist">
          {METRICS.map((m) => (
            <Pressable
              key={m.id}
              onPress={() => setMetric(m.id)}
              accessibilityRole="tab"
              accessibilityState={{ selected: metric === m.id }}
              style={[s.tab, metric === m.id && { backgroundColor: c.hero }]}
            >
              <Text style={[type.caption, { color: metric === m.id ? '#ffffff' : c['ink-2'] }]}>{m.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={[s.trendSummary, { backgroundColor: c.primary }]}>
        <Text style={s.sumLabel}>Average monthly</Text>
        <View style={s.sumRow}>
          <View>
            <Text style={s.sumLabel}>Tasks</Text>
            <Text style={s.sumBig}>{formatNumber(Math.round(totalTasks / months))}</Text>
          </View>
          <View>
            <Text style={s.sumLabel}>Joined</Text>
            <Text style={s.sumMid}>
              {formatNumber(Math.round(totalJoined / months))}{' '}
              <Text style={s.sumLabel}>
                {totalJoined}/{totalTasks}
              </Text>
            </Text>
          </View>
          <View>
            <Text style={s.sumLabel}>Join rate</Text>
            <Text style={s.sumMid}>{formatPercent(percent(totalJoined, totalTasks), 0)}</Text>
          </View>
        </View>
      </View>

      <View style={{ paddingHorizontal: 12, paddingTop: 28, paddingBottom: 12 }}>
        <View style={{ height: CHART }}>
          {ticks.map((tick) => (
            <View key={tick} pointerEvents="none" style={[s.tick, { bottom: (tick / scaleMax) * CHART }]}>
              <View style={[s.tickLine, { backgroundColor: c.line }]} />
              <Text style={[s.tickText, { color: c.subtle }]}>{format(tick)}</Text>
            </View>
          ))}
          <View style={[s.weekBars, { paddingRight: 36 }]} accessibilityLabel={`${name}: ${metric} per week`}>
            {weeks.map((w, i) => {
              const v = values[i] ?? 0;
              const h = Math.max(3, (v / scaleMax) * 100);
              return (
                <View key={w.range.start.toISOString()} style={s.weekCol}>
                  {labelled.has(i) ? (
                    <View style={[s.valuePill, { backgroundColor: c.primary }]}>
                      <Text style={s.valuePillText}>{format(v)}</Text>
                    </View>
                  ) : null}
                  <View
                    style={[
                      s.weekBar,
                      {
                        height: `${h}%`,
                        backgroundColor: i % 3 === 1 ? c.subtle : c.canvas,
                        borderColor: c.line,
                        borderWidth: i % 3 === 1 ? 0 : 1,
                      },
                    ]}
                  />
                </View>
              );
            })}
          </View>
        </View>
        <View style={[s.weekLabels, { paddingRight: 36 }]}>
          {weeks.map((w, i) => {
            const m = monthLabel(w.range.start);
            const first = i === 0 || monthLabel(weeks[i - 1]!.range.start) !== m;
            return (
              <View key={w.range.start.toISOString()} style={s.weekLabel}>
                <View style={[s.dot, { backgroundColor: first ? c.primary : c.subtle }]} />
                <Text style={[s.tickText, { color: c['ink-muted'], textAlign: 'center' }]}>{first ? m : ''}</Text>
              </View>
            );
          })}
        </View>
      </View>
    </View>
  );
}

/* ---------- announcements ---------- */

function ListCard({
  title,
  icon,
  href,
  linkLabel,
  empty,
  isEmpty,
  children,
}: {
  title: string;
  icon: IconName;
  href?: string;
  linkLabel: string;
  empty: string;
  isEmpty: boolean;
  children: ReactNode;
}) {
  const c = useColors();
  const router = useRouter();
  return (
    <Card style={{ gap: 8 }}>
      <View style={s.cardHead}>
        <View style={s.cardHeadLabel}>
          <View style={[s.annIcon, { backgroundColor: c.accent }]}>
            <Icon name={icon} size={14} color={c.primary} />
          </View>
          <Text style={[type.meta, { color: c.ink, fontFamily: FONT.semibold }]}>{title}</Text>
        </View>
        {href ? (
          <Pressable onPress={() => go(router, href)} accessibilityRole="link" hitSlop={6}>
            <Text style={[type.caption, { color: c['ink-2'] }]}>{linkLabel} ↗</Text>
          </Pressable>
        ) : null}
      </View>
      {isEmpty ? <Text style={[type.meta, { color: c['ink-muted'], textAlign: 'center', paddingVertical: 20 }]}>{empty}</Text> : children}
    </Card>
  );
}

const realFiles = (files?: string[]) => (files ?? []).filter((f) => f && f !== 'required' && f !== 'true' && /^https?:\/\//.test(f));

export function Announcements({ notices, events, canManage }: { notices: DashNotice[]; events: DashEvent[]; canManage: boolean }) {
  const c = useColors();
  return (
    <View style={{ gap: 12 }}>
      <ListCard
        title="Latest Openings"
        icon="megaphone"
        href={canManage ? '/notices' : undefined}
        linkLabel="View All Notices"
        empty="No openings posted."
        isEmpty={notices.length === 0}
      >
        {notices.slice(0, 3).map((n, i) => (
          <View key={n._id} style={[s.annRow, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.line }]}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[type.meta, { color: c.ink }]} numberOfLines={1}>
                {n.name}
              </Text>
              <Text style={[type.caption, { color: c['ink-muted'] }]} numberOfLines={1}>
                {n.reason || n.description}
              </Text>
            </View>
            {realFiles(n.files)
              .slice(0, 3)
              .map((f, k) => (
                <Pressable
                  key={f}
                  onPress={() => void Linking.openURL(f)}
                  accessibilityRole="link"
                  accessibilityLabel={`Attachment ${k + 1}`}
                  style={[s.clip, { backgroundColor: c.muted }]}
                >
                  <Icon name="link" size={12} color={c['ink-2']} />
                </Pressable>
              ))}
            <Text style={[type.caption, { color: c.subtle, fontSize: 11 }]}>{formatDate(n.createdAt)}</Text>
          </View>
        ))}
      </ListCard>

      <ListCard
        title="Upcoming Events"
        icon="calendar"
        href={canManage ? '/events' : undefined}
        linkLabel="View All Events"
        empty="No events scheduled."
        isEmpty={events.length === 0}
      >
        {events.slice(0, 3).map((e, i) => {
          const d = e.eventDate ? new Date(e.eventDate) : null;
          return (
            <View key={e._id} style={[s.annRow, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.line }]}>
              <View style={[s.dateBox, { backgroundColor: c.muted }]}>
                <Text style={[type.meta, { color: c.ink, fontFamily: FONT.semibold, lineHeight: 16 }]}>{d ? d.getDate() : '–'}</Text>
                <Text style={[s.dateMonth, { color: c['ink-muted'] }]}>{d ? monthLabel(d).toUpperCase() : ''}</Text>
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[type.meta, { color: c.ink }]} numberOfLines={1}>
                  {e.name}
                </Text>
                <Text style={[type.caption, { color: c['ink-muted'] }]} numberOfLines={1}>
                  {e.reason || e.description}
                </Text>
              </View>
            </View>
          );
        })}
      </ListCard>
    </View>
  );
}

/* ---------- recruiter board ---------- */

function TasksDynamic({ tasks }: { tasks: Task[] }) {
  const c = useColors();
  const series = bucketSeries(tasks, 28, 3);
  const [sel, setSel] = useState<number | null>(null);
  const max = Math.max(1, ...series.map((p) => p.tasks));
  const x = (i: number) => (i / (series.length - 1)) * 100;
  const y = (v: number) => 90 - (v / max) * 78;
  const path = series.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.tasks)}`).join(' ');
  const peak = series.reduce((best, p, i) => (p.tasks > series[best]!.tasks ? i : best), 0);
  const [w, setW] = useState(0);
  const active = sel === null ? null : series[sel];
  return (
    <View>
      <View style={s.wLabels}>
        {['W1', 'W3', 'W5', 'W7', 'W9', 'W11'].map((l) => (
          <Text key={l} style={[s.tickText, { color: c.subtle }]}>
            {l}
          </Text>
        ))}
      </View>
      {active ? (
        <Text style={[type.caption, { color: c.ink, marginBottom: 4 }]}>
          {formatDayMonth(active.range.start)}: {formatNumber(active.tasks)} tasks
        </Text>
      ) : null}
      <Pressable
        onLayout={(e) => setW(e.nativeEvent.layout.width)}
        onPress={(e) => {
          if (!w) return;
          const ratio = Math.min(1, Math.max(0, e.nativeEvent.locationX / w));
          setSel(Math.round(ratio * (series.length - 1)));
        }}
        accessibilityLabel={`Tasks every 3 days over the last 12 weeks, peak ${series[peak]!.tasks}`}
        style={{ height: 96 }}
      >
        <Svg viewBox="0 0 100 100" preserveAspectRatio="none" width="100%" height="100%">
          {[0, 1, 2, 3, 4, 5].map((col) => (
            <Line key={col} x1={col * 20} x2={col * 20} y1={0} y2={100} stroke={c.line} strokeDasharray="2 4" strokeWidth={0.4} />
          ))}
          <Path d={path} fill="none" stroke={c.primary} strokeWidth={1.2} strokeLinejoin="round" strokeLinecap="round" />
          {sel !== null ? <Line x1={x(sel)} x2={x(sel)} y1={0} y2={100} stroke={c.subtle} strokeWidth={0.4} /> : null}
          <Circle cx={x(peak)} cy={y(series[peak]!.tasks)} r={1.6} fill={c.ink} />
          {active && sel !== null ? <Circle cx={x(sel)} cy={y(active.tasks)} r={2} fill={c.primary} /> : null}
        </Svg>
      </Pressable>
      <View style={[s.gradBar, { backgroundColor: c.primary }]} />
    </View>
  );
}

function SourceTile({ group, total, size }: { group?: Group<null>; total: number; size: 'lg' | 'md' | 'sm' }) {
  const c = useColors();
  if (!group) return <View style={[s.srcTile, { backgroundColor: c.canvas, borderColor: c.line, flex: 1 }]} />;
  const share = formatPercent(percent(group.tasks.length, total));
  const count = formatNumber(group.tasks.length);
  if (size === 'sm') {
    return (
      <View style={[s.srcSm, { backgroundColor: c.surface, borderColor: c.line }]}>
        <View style={[s.dot, { backgroundColor: c['ink-2'], width: 8, height: 8, borderRadius: 4 }]} />
        <Text style={[type.caption, { color: c.ink, flex: 1 }]} numberOfLines={1}>
          {group.label}
        </Text>
        <Text style={[type.caption, { color: c.ink, fontFamily: FONT.semibold }]}>{share}</Text>
        <Text style={[type.caption, { color: c.subtle }]}>{count}</Text>
      </View>
    );
  }
  return (
    <View style={[s.srcTile, { backgroundColor: c.surface, borderColor: c.line, flex: 1 }]}>
      <View style={s.cardHeadLabel}>
        <View style={[s.mono, { width: 20, height: 20, backgroundColor: c.accent }]}>
          <Text style={[s.monoText, { color: c.primary, fontSize: 9 }]}>{group.label.slice(0, 2).toUpperCase()}</Text>
        </View>
        <Text style={[type.caption, { color: c.ink, flex: 1 }]} numberOfLines={1}>
          {group.label}
        </Text>
      </View>
      <Text style={size === 'lg' ? [s.kpiValue, { color: c.ink, fontSize: 24 }] : [type.caption, { color: c.ink }]}>
        {share} <Text style={[type.caption, { color: c.subtle }]}>{count}</Text>
      </Text>
    </View>
  );
}

function RecruiterDetail({ group, badges, history }: { group: Group<PersonRef>; badges: string[]; history: Task[] }) {
  const c = useColors();
  const router = useRouter();
  const sources = bySource(group.tasks);
  const total = group.tasks.length;
  const joined = group.tasks.filter(isJoined).length;
  const restCount = sources.slice(4).reduce((sum, x) => sum + x.tasks.length, 0);
  return (
    <View style={{ gap: 14, paddingHorizontal: 12, paddingBottom: 14 }}>
      {badges.length ? (
        <View style={s.badges}>
          {badges.map((b) => (
            <View key={b} style={[s.badge, { backgroundColor: c.surface, borderColor: c.line }]}>
              <Text style={[type.caption, { color: c.ink }]}>{b}</Text>
            </View>
          ))}
        </View>
      ) : null}
      <View style={s.cardHead}>
        <Text style={[type.meta, { color: c.ink, fontFamily: FONT.semibold }]}>Work with sources</Text>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          <View style={[s.badge, { borderColor: c.accent }]}>
            <Text style={[type.caption, { color: c.primary, fontFamily: FONT.semibold }]}>✓ {formatNumber(joined)}</Text>
          </View>
          <View style={[s.badge, { backgroundColor: c.primary, borderColor: c.primary }]}>
            <Text style={[type.caption, { color: '#ffffff', fontFamily: FONT.semibold }]}>{formatNumber(total)} tasks</Text>
          </View>
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 8, minHeight: 128 }}>
        <SourceTile group={sources[0]} total={total} size="lg" />
        <View style={{ flex: 1, gap: 8 }}>
          <SourceTile group={sources[1]} total={total} size="md" />
          <SourceTile group={sources[2]} total={total} size="md" />
        </View>
      </View>
      {sources[3] ? <SourceTile group={sources[3]} total={total} size="sm" /> : null}
      {restCount > 0 ? (
        <View style={[s.srcSm, { backgroundColor: c.surface, borderColor: c.line }]}>
          <Text style={[type.caption, { color: c.ink, flex: 1 }]}>Other</Text>
          <Text style={[type.caption, { color: c.ink, fontFamily: FONT.semibold }]}>{formatPercent(percent(restCount, total))}</Text>
          <Text style={[type.caption, { color: c.subtle }]}>{formatNumber(restCount)}</Text>
        </View>
      ) : null}
      <View>
        <View style={[s.cardHead, { marginBottom: 4 }]}>
          <Text style={[type.meta, { color: c.ink, fontFamily: FONT.semibold }]}>Tasks dynamic</Text>
          <Pressable onPress={() => go(router, '/tasks')} accessibilityRole="link" accessibilityLabel="Open tasks" hitSlop={8}>
            <Icon name="arrow" size={15} color={c['ink-2']} />
          </Pressable>
        </View>
        <TasksDynamic tasks={history} />
      </View>
    </View>
  );
}

export function RecruiterBoard({ recruiters, allTasks }: { recruiters: Group<PersonRef>[]; allTasks: Task[] }) {
  const c = useColors();
  const [openKey, setOpenKey] = useState<string | null>(null);
  const expanded = openKey ?? recruiters[1]?.key ?? recruiters[0]?.key ?? null;
  const count = (g: Group<PersonRef>, test: (t: Task) => boolean) => g.tasks.filter(test).length;
  const leaderBy = (test: (t: Task) => boolean) => [...recruiters].sort((a, b) => count(b, test) - count(a, test))[0]?.key;
  const leaders = { tasks: recruiters[0]?.key, joined: leaderBy(isJoined), interviews: leaderBy(isInterview) };
  const badgesFor = (key: string) =>
    [
      leaders.tasks === key && 'Most tasks 💪',
      leaders.joined === key && 'Top closer 🔥',
      leaders.interviews === key && 'Interview lead 👏',
    ].filter(Boolean) as string[];

  return (
    <View style={{ gap: 8 }}>
      <View style={[s.boardRow, { paddingVertical: 0 }]}>
        <Text style={[s.colHead, { color: c['ink-muted'], flex: 1.6 }]}>Recruiter</Text>
        <Text style={[s.colHead, { color: c['ink-muted'], flex: 0.6 }]}>Tasks</Text>
        <Text style={[s.colHead, { color: c['ink-muted'], flex: 1.4 }]}>W/L</Text>
        <View style={{ width: 20 }} />
      </View>
      {recruiters.slice(0, 6).map((g) => {
        const total = g.tasks.length;
        const joined = count(g, isJoined);
        const dropped = count(g, isDropped);
        const open = expanded === g.key;
        return (
          <View key={g.key} style={[s.boardItem, { backgroundColor: open ? c.accent : c.surface, borderColor: open ? c.accent : c.line }]}>
            <Pressable onPress={() => setOpenKey(open ? '' : g.key)} accessibilityRole="button" accessibilityState={{ expanded: open }} style={s.boardRow}>
              <View style={[s.cardHeadLabel, { flex: 1.6, minWidth: 0 }]}>
                <PersonAvatar person={g.meta} size={26} />
                <Text style={[type.meta, { color: c.ink, flex: 1 }]} numberOfLines={1}>
                  {shortName(g.meta)}
                </Text>
              </View>
              <Text style={[type.meta, { color: c.ink, flex: 0.6 }]}>{formatNumber(total)}</Text>
              <View style={[s.cardHeadLabel, { flex: 1.4 }]}>
                <Text style={[type.caption, { color: c.ink, width: 32 }]}>{formatPercent(percent(joined, total), 0)}</Text>
                <Pill dark>{String(joined)}</Pill>
                <Text style={[type.caption, { color: c['ink-2'] }]}>{dropped}</Text>
              </View>
              <View style={[s.chev, open && { backgroundColor: c.primary }]}>
                <View style={{ transform: [{ rotate: open ? '-90deg' : '90deg' }] }}>
                  <Icon name="chevron" size={12} color={open ? '#ffffff' : c['ink-muted']} />
                </View>
              </View>
            </Pressable>
            {open ? <RecruiterDetail group={g} badges={badgesFor(g.key)} history={allTasks.filter((t) => t.assignedTo?._id === g.key)} /> : null}
          </View>
        );
      })}
      {recruiters.length === 0 ? (
        <View style={[s.boardItem, { backgroundColor: c.surface, borderColor: c.line, paddingVertical: 36, alignItems: 'center' }]}>
          <Text style={[type.meta, { color: c['ink-muted'] }]}>No assigned tasks in this period.</Text>
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  delta: { borderRadius: 999, paddingVertical: 2 },
  deltaText: { fontFamily: FONT.semibold, fontSize: 11, lineHeight: 15 },
  mono: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  monoText: { fontFamily: FONT.bold, fontSize: 10 },
  pill: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  pillText: { fontFamily: FONT.semibold, fontSize: 11, lineHeight: 15 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  iconChip: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  personChip: { height: 36, borderRadius: 18, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 4, paddingRight: 14 },
  periodBar: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  periodSelect: { marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 14, borderRadius: 22, borderWidth: 1 },
  periodOption: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48, paddingHorizontal: 12, borderRadius: 12 },
  rangePill: { borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  headline: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 16, borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  spark: { position: 'absolute', right: 0, top: 0, bottom: 0, width: '45%', height: '100%' },
  headIconOuter: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#e6494c',
    shadowOpacity: 0.35,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  headIconInner: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  headValueRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 4 },
  headValue: { fontFamily: FONT.semibold, fontSize: 40, lineHeight: 44, letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
  kpiRow: { flexDirection: 'row', gap: 8 },
  kpi: { flex: 1, minWidth: 0, gap: 8, borderRadius: 16, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 12 },
  kpiHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  kpiChip: { width: 24, height: 24, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  kpiValue: { fontFamily: FONT.semibold, fontSize: 20, lineHeight: 24, fontVariant: ['tabular-nums'] },
  kpiSub: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 16 },
  leader: { gap: 8, borderRadius: 16, borderWidth: 1, padding: 14 },
  leaderChip: { width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  leaderName: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  shareGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  sharePill: {
    flexBasis: '48%',
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 999,
    borderWidth: 1,
    paddingVertical: 4,
    paddingLeft: 4,
    paddingRight: 12,
    minHeight: 36,
  },
  panelBox: { gap: 6, borderRadius: 16, borderWidth: 1, padding: 10 },
  panelGrid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 6 },
  panelCell: { width: '50%', paddingRight: 8 },
  details: { borderRadius: 999, paddingVertical: 10, alignItems: 'center' },
  well: { gap: 10, borderRadius: 20, padding: 10 },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardHeadLabel: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  filters: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 6 },
  clientRow: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 12, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 10 },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: 144, paddingHorizontal: 4 },
  barCol: { flex: 1, height: '100%', justifyContent: 'flex-end', gap: 4 },
  bar: { borderRadius: 12, alignItems: 'center', paddingTop: 8 },
  trendHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
  trendIcon: { width: 32, height: 32, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  tabs: { flexDirection: 'row', borderRadius: 999, borderWidth: 1, padding: 2 },
  tab: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 },
  trendSummary: { borderTopRightRadius: 28, paddingVertical: 14, paddingHorizontal: 16, gap: 8 },
  sumRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  sumLabel: { fontFamily: FONT.regular, fontSize: 11, lineHeight: 15, color: 'rgba(255,255,255,0.75)' },
  sumBig: { fontFamily: FONT.semibold, fontSize: 18, lineHeight: 24, color: '#ffffff' },
  sumMid: { fontFamily: FONT.semibold, fontSize: 14, lineHeight: 20, color: '#ffffff' },
  tick: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', alignItems: 'center', gap: 6 },
  tickLine: { height: 1, flex: 1 },
  tickText: { fontFamily: FONT.regular, fontSize: 10, lineHeight: 13, width: 30, textAlign: 'right' },
  weekBars: { flexDirection: 'row', alignItems: 'flex-end', gap: 4, height: '100%' },
  weekCol: { flex: 1, height: '100%', justifyContent: 'flex-end', alignItems: 'center' },
  weekBar: { width: '100%', borderTopLeftRadius: 8, borderTopRightRadius: 8 },
  valuePill: { borderRadius: 999, paddingHorizontal: 5, paddingVertical: 1, marginBottom: 3 },
  valuePillText: { fontFamily: FONT.semibold, fontSize: 9, lineHeight: 12, color: '#ffffff' },
  weekLabels: { flexDirection: 'row', gap: 4, marginTop: 8 },
  weekLabel: { flex: 1, alignItems: 'center', gap: 4 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  annIcon: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  annRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  clip: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  dateBox: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  dateMonth: { fontFamily: FONT.medium, fontSize: 9, lineHeight: 11 },
  wLabels: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  gradBar: { height: 4, borderRadius: 2, marginTop: 8, opacity: 0.8 },
  srcTile: { justifyContent: 'space-between', gap: 10, borderRadius: 16, borderWidth: 1, padding: 12 },
  srcSm: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 999, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 6 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  badge: { borderRadius: 999, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 3 },
  boardItem: { borderRadius: 16, borderWidth: 1 },
  boardRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 10 },
  colHead: { fontFamily: FONT.regular, fontSize: 11, lineHeight: 15 },
  chev: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});
