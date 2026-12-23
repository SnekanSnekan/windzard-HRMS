import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { API_URL } from '../../src/api/client';
import { fileName, getNotice, noticeKeys, realFiles } from '../../src/api/notices';
import { Icon } from '../../src/components/icon';
import { ScreenFrame } from '../../src/components/screen-frame';
import { IconBubble, Overline } from '../../src/components/ui';
import { formatDateTime } from '../../src/lib/format';
import { useColors } from '../../src/theme/theme';
import { radius, type } from '../../src/theme/type';
import { Badge, Card, EmptyState, ErrorBox, Skeleton, useToast } from '../../src/ui/components';

// One notice: its full text and attached files. The web has no GET for one notice, so it is read
// from the list (src/api/notices.ts getNotice).

/** A stored path becomes a URL on the API host; full URLs open as they are. */
const fileUrl = (path: string) => (/^https?:\/\//.test(path) ? path : path.startsWith('/') && API_URL ? `${API_URL}${path}` : null);

export default function NoticeScreen() {
  const c = useColors();
  const toast = useToast();
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const notice = useQuery({ queryKey: [...noticeKeys.notices, id], queryFn: () => getNotice(id) });

  const open = async (path: string) => {
    const url = fileUrl(path);
    if (!url) return toast('Open this file from the web app', 'info');
    try {
      await Linking.openURL(url);
    } catch {
      toast('Could not open the file', 'danger');
    }
  };

  if (notice.isPending) {
    return (
      <ScreenFrame title="Notice">
        <Skeleton height={220} label="Loading notice" />
      </ScreenFrame>
    );
  }
  if (notice.isError) {
    return (
      <ScreenFrame title="Notice">
        <ErrorBox message={notice.error.message} onRetry={() => void notice.refetch()} />
      </ScreenFrame>
    );
  }
  const n = notice.data;
  if (!n) {
    return (
      <ScreenFrame title="Notice">
        <EmptyState title="Notice not found">It may have been removed.</EmptyState>
      </ScreenFrame>
    );
  }
  const files = realFiles(n.files);

  return (
    <ScreenFrame title={n.name || 'Notice'} subtitle={formatDateTime(n.createdAt)}>
      <Card>
        {n.reason ? <Badge tone="neutral">{n.reason}</Badge> : null}
        <Text selectable style={[type.body, { color: c.ink }]}>
          {n.description || '—'}
        </Text>
      </Card>
      {files.length ? (
        <View style={{ gap: 8 }}>
          <Overline>Files</Overline>
          {files.map((f, i) => (
            <Pressable
              key={`${f}-${i}`}
              accessibilityRole="link"
              accessibilityLabel={`Open ${fileName(f, i)}`}
              onPress={() => void open(f)}
              style={({ pressed }) => [s.file, { backgroundColor: c.surface, borderColor: c.line }, pressed && { opacity: 0.7 }]}
            >
              <IconBubble name="file" size={36} fg={c['accent-ink']} bg={c.accent} />
              <Text style={[type.meta, { color: c.ink, flex: 1 }]} numberOfLines={1}>
                {fileName(f, i)}
              </Text>
              <Icon name="download" size={18} color={c['ink-muted']} />
            </Pressable>
          ))}
        </View>
      ) : null}
    </ScreenFrame>
  );
}

const s = StyleSheet.create({
  file: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: radius.lg, padding: 12 },
});
