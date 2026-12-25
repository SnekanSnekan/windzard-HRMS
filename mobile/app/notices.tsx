import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { listNotices, noticeKeys, realFiles, type Notice } from '../src/api/notices';
import { Icon } from '../src/components/icon';
import { ScreenFrame } from '../src/components/screen-frame';
import { IconBubble } from '../src/components/ui';
import { formatDate } from '../src/lib/format';
import { noticesConfig } from '../src/master/configs';
import { MasterFormSheet, useMasterAccess } from '../src/master/form-sheet';
import type { Row as MasterRow } from '../src/master/types';
import { useColors } from '../src/theme/theme';
import { radius, type } from '../src/theme/type';
import { Badge, EmptyState, ErrorBox, Skeleton } from '../src/ui/components';
import { Pager, usePagedRows } from '../src/ui/pagination';
import { HeaderPill } from '../src/ui/request-parts';

// Notices: every company notice, newest first (GET /api/notices, readable by everyone).
// CM-NTC:create adds one (header "Add"); CM-NTC:edit shows Edit on each card (update / delete).
// Files are not offered on the phone; an edit keeps the stored ones.

function NoticeCard({ notice, onPress, onEdit }: { notice: Notice; onPress: () => void; onEdit?: (() => void) | undefined }) {
  const c = useColors();
  const files = realFiles(notice.files).length;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${notice.name ?? 'Notice'}, ${formatDate(notice.createdAt)}`}
      onPress={onPress}
      style={({ pressed }) => [s.card, { backgroundColor: c.surface, borderColor: c.line }, pressed && { opacity: 0.75 }]}
    >
      <View style={s.row}>
        <IconBubble name="megaphone" size={40} fg={c['accent-ink']} bg={c.accent} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[type.item, { color: c.ink }]} numberOfLines={2}>
            {notice.name || 'Notice'}
          </Text>
          <Text style={[type.caption, { color: c['ink-muted'] }]}>{formatDate(notice.createdAt)}</Text>
        </View>
        <Icon name="chevron" size={18} color={c['ink-muted']} />
      </View>
      {notice.description ? (
        <Text style={[type.body, { color: c['ink-2'] }]} numberOfLines={3}>
          {notice.description}
        </Text>
      ) : null}
      {notice.reason || files ? (
        <View style={s.row}>
          {notice.reason ? <Badge tone="neutral">{notice.reason}</Badge> : null}
          <View style={{ flex: 1 }} />
          {files ? (
            <View style={s.files}>
              <Icon name="file" size={14} color={c['ink-muted']} />
              <Text style={[type.caption, { color: c['ink-muted'] }]}>
                {files} {files === 1 ? 'file' : 'files'}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}
      {onEdit ? (
        <View style={[s.manage, { borderTopColor: c.line }]}>
          <Pressable
            onPress={onEdit}
            accessibilityRole="button"
            accessibilityLabel={`Edit ${notice.name ?? 'notice'}`}
            hitSlop={8}
            style={({ pressed }) => [s.editBtn, pressed && { opacity: 0.6 }]}
          >
            <Icon name="settings" size={14} color={c['accent-ink']} />
            <Text style={[type.meta, { color: c['accent-ink'] }]}>Edit</Text>
          </Pressable>
        </View>
      ) : null}
    </Pressable>
  );
}

export default function NoticesScreen() {
  const router = useRouter();
  const notices = useQuery({ queryKey: noticeKeys.notices, queryFn: () => listNotices() });
  const list = usePagedRows(notices.data ?? []);
  const { canCreate, canEdit } = useMasterAccess(noticesConfig.module);
  const [editing, setEditing] = useState<MasterRow | null | undefined>(undefined); // undefined = closed, null = new

  return (
    <ScreenFrame
      title="Notices"
      subtitle="Company announcements"
      onRefresh={() => void notices.refetch()}
      refreshing={notices.isRefetching}
      titleRight={canCreate ? <HeaderPill label="Add" onPress={() => setEditing(null)} /> : undefined}
    >
      {notices.isPending ? (
        <>
          <Skeleton height={140} label="Loading notices" />
          <Skeleton height={140} />
          <Skeleton height={140} />
        </>
      ) : notices.isError ? (
        <ErrorBox message={notices.error.message} onRetry={() => void notices.refetch()} />
      ) : notices.data.length === 0 ? (
        <EmptyState title="No notices">Company notices will show here.</EmptyState>
      ) : (
        <>
          {list.rows.map((n) => (
            <NoticeCard
              key={n._id}
              notice={n}
              onPress={() => router.push({ pathname: '/notices/[id]', params: { id: n._id } })}
              onEdit={canEdit ? () => setEditing(n as unknown as MasterRow) : undefined}
            />
          ))}
          <Pager {...list.pager} />
        </>
      )}
      <MasterFormSheet config={noticesConfig} open={editing !== undefined} record={editing ?? null} onClose={() => setEditing(undefined)} />
    </ScreenFrame>
  );
}

const s = StyleSheet.create({
  card: { borderRadius: radius.xl, borderWidth: 1, padding: 16, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  files: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  manage: { flexDirection: 'row', justifyContent: 'flex-end', borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10 },
  editBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
