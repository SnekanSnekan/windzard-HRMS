import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { listNotices, noticeKeys, realFiles, type Notice } from '../src/api/notices';
import { Icon } from '../src/components/icon';
import { ScreenFrame } from '../src/components/screen-frame';
import { IconBubble } from '../src/components/ui';
import { formatDate } from '../src/lib/format';
import { useColors } from '../src/theme/theme';
import { radius, type } from '../src/theme/type';
import { Badge, EmptyState, ErrorBox, Skeleton } from '../src/ui/components';

// Notices: every company notice, newest first (GET /api/notices, readable by everyone).

function NoticeCard({ notice, onPress }: { notice: Notice; onPress: () => void }) {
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
    </Pressable>
  );
}

export default function NoticesScreen() {
  const router = useRouter();
  const notices = useQuery({ queryKey: noticeKeys.notices, queryFn: () => listNotices() });

  return (
    <ScreenFrame
      title="Notices"
      subtitle="Company announcements"
      onRefresh={() => void notices.refetch()}
      refreshing={notices.isRefetching}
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
        notices.data.map((n) => (
          <NoticeCard
            key={n._id}
            notice={n}
            onPress={() => router.push({ pathname: '/notices/[id]', params: { id: n._id } })}
          />
        ))
      )}
    </ScreenFrame>
  );
}

const s = StyleSheet.create({
  card: { borderRadius: radius.xl, borderWidth: 1, padding: 16, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  files: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
