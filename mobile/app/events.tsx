import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { listEvents, noticeKeys, type CompanyEvent } from '../src/api/notices';
import { Icon } from '../src/components/icon';
import { ScreenFrame } from '../src/components/screen-frame';
import { formatTime } from '../src/lib/format';
import { eventsConfig } from '../src/master/configs';
import { MasterFormSheet, useMasterAccess } from '../src/master/form-sheet';
import type { Row as MasterRow } from '../src/master/types';
import { useColors } from '../src/theme/theme';
import { radius, type } from '../src/theme/type';
import { EmptyState, ErrorBox, Segmented, Skeleton } from '../src/ui/components';
import { Pager, usePagedRows } from '../src/ui/pagination';
import { HeaderPill } from '../src/ui/request-parts';

// Events: upcoming (soonest first) and past (latest first), each with a date tile in the soft
// brand tint (the Enterprise design system's date-strip pattern). GET /api/events.
// CM-NTC:create adds one (header "Add"); CM-NTC:edit opens a card to update or delete it.
// Files are not offered on the phone; an edit keeps the stored ones.

type Tab = 'upcoming' | 'past';
const TABS = [
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'past', label: 'Past' },
] as const;

const when = (e: CompanyEvent) => (e.eventDate ? new Date(e.eventDate).getTime() : Number.NaN);

function part(iso: string, opts: Intl.DateTimeFormatOptions) {
  return new Date(iso).toLocaleDateString('en-IN', { ...opts, timeZone: 'Asia/Kolkata' });
}

function EventCard({ event, onPress }: { event: CompanyEvent; onPress?: (() => void) | undefined }) {
  const c = useColors();
  const date = event.eventDate;
  const body = (
    <View
      accessible={!onPress}
      accessibilityLabel={`${event.name ?? 'Event'}${date ? `, ${part(date, { weekday: 'long', day: 'numeric', month: 'long' })} at ${formatTime(date)}` : ''}`}
      style={[s.card, { backgroundColor: c.surface, borderColor: c.line }]}
    >
      <View style={[s.tile, { backgroundColor: c.accent }]}>
        <Text style={[type.overline, { color: c['accent-ink'] }]}>{date ? part(date, { month: 'short' }) : '—'}</Text>
        <Text style={[type.number, { color: c['accent-ink'], fontSize: 26, lineHeight: 30 }]}>
          {date ? part(date, { day: '2-digit' }) : '–'}
        </Text>
        <Text style={[type.caption, { color: c['accent-ink'] }]}>{date ? part(date, { weekday: 'short' }) : ''}</Text>
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={[type.item, { color: c.ink }]} numberOfLines={2}>
          {event.name || 'Event'}
        </Text>
        {date ? (
          <View style={s.line}>
            <Icon name="clock" size={14} color={c['ink-muted']} />
            <Text style={[type.meta, { color: c['ink-2'] }]}>{formatTime(date)}</Text>
          </View>
        ) : null}
        {event.reason ? (
          <View style={s.line}>
            <Icon name="pin" size={14} color={c['ink-muted']} />
            <Text style={[type.meta, { color: c['ink-2'], flex: 1 }]}>{event.reason}</Text>
          </View>
        ) : null}
        {event.description ? (
          <Text style={[type.meta, { color: c['ink-muted'] }]} numberOfLines={3}>
            {event.description}
          </Text>
        ) : null}
      </View>
      {onPress ? <Icon name="chevron" size={16} color={c['ink-muted']} /> : null}
    </View>
  );
  return onPress ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Edit ${event.name ?? 'event'}`}
      onPress={onPress}
      style={({ pressed }) => pressed && { opacity: 0.7 }}
    >
      {body}
    </Pressable>
  ) : (
    body
  );
}

export default function EventsScreen() {
  const [tab, setTab] = useState<Tab>('upcoming');
  const { canCreate, canEdit } = useMasterAccess(eventsConfig.module);
  const [editing, setEditing] = useState<MasterRow | null | undefined>(undefined); // undefined = closed, null = new
  const events = useQuery({ queryKey: noticeKeys.events, queryFn: () => listEvents() });

  const now = Date.now();
  const rows = (events.data ?? []).filter((e) => !Number.isNaN(when(e)));
  const upcoming = rows.filter((e) => when(e) >= now).sort((a, b) => when(a) - when(b));
  const past = rows.filter((e) => when(e) < now).sort((a, b) => when(b) - when(a));
  const shown = tab === 'upcoming' ? upcoming : past;
  const list = usePagedRows(shown, tab);

  return (
    <ScreenFrame
      title="Events"
      subtitle="Celebrations and company events"
      onRefresh={() => void events.refetch()}
      refreshing={events.isRefetching}
      titleRight={canCreate ? <HeaderPill label="Add" onPress={() => setEditing(null)} /> : undefined}
    >
      <Segmented options={TABS} value={tab} onChange={setTab} />
      {events.isPending ? (
        <>
          <Skeleton height={110} label="Loading events" />
          <Skeleton height={110} />
        </>
      ) : events.isError ? (
        <ErrorBox message={events.error.message} onRetry={() => void events.refetch()} />
      ) : shown.length === 0 ? (
        <EmptyState title={tab === 'upcoming' ? 'No upcoming events' : 'No past events'}>
          {tab === 'upcoming' ? 'New events will show here.' : 'Events that have taken place will show here.'}
        </EmptyState>
      ) : (
        <>
          {list.rows.map((e) => (
            <EventCard key={e._id} event={e} onPress={canEdit ? () => setEditing(e as unknown as MasterRow) : undefined} />
          ))}
          <Pager {...list.pager} />
        </>
      )}
      <MasterFormSheet config={eventsConfig} open={editing !== undefined} record={editing ?? null} onClose={() => setEditing(undefined)} />
    </ScreenFrame>
  );
}

const s = StyleSheet.create({
  card: { flexDirection: 'row', gap: 14, borderRadius: radius.xl, borderWidth: 1, padding: 14 },
  tile: { width: 64, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center', paddingVertical: 10, gap: 0 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
