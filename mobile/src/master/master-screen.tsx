import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { api, qs } from '../api/client';
import { Icon } from '../components/icon';
import { ScreenFrame } from '../components/screen-frame';
import { IconBubble } from '../components/ui';
import { useColors } from '../theme/theme';
import { FONT, radius, type } from '../theme/type';
import { EmptyState, ErrorBox, ListItem, Skeleton } from '../ui/components';
import { HeaderPill } from '../ui/request-parts';
import { MasterFormSheet, masterKey, useMasterAccess } from './form-sheet';
import type { MasterConfig, Row } from './types';

// One master-data page (the web's ResourcePage for a master config): search on the server (q),
// pull to refresh, "Add" in the header for module:create, and a tap on a row opens it for
// module:edit (with Delete for module:delete). Read-only rows for everyone else.

const LIMIT = 100; // the server's cap per page; master lists are short

export function MasterScreen({ config }: { config: MasterConfig }) {
  const c = useColors();
  const { canCreate, canEdit } = useMasterAccess(config.module);
  const [typed, setTyped] = useState('');
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState<Row | null | undefined>(undefined); // undefined = closed, null = new

  useEffect(() => {
    const t = setTimeout(() => setQ(typed.trim()), 300);
    return () => clearTimeout(t);
  }, [typed]);

  const list = useQuery({
    queryKey: [...masterKey(config.endpoint), q],
    queryFn: async () => {
      const res = await api.get<Row[]>(`${config.endpoint}${qs({ page: 1, limit: LIMIT, q, sort: config.sort })}`);
      return { rows: res.data ?? [], total: res.total ?? res.data?.length ?? 0 };
    },
  });

  const rows = list.data?.rows ?? [];
  const total = list.data?.total ?? 0;

  return (
    <ScreenFrame
      title={config.title}
      subtitle={config.subtitle}
      onRefresh={() => void list.refetch()}
      refreshing={list.isRefetching}
      headerRight={canCreate ? <HeaderPill label="Add" onPress={() => setEditing(null)} /> : undefined}
    >
      <View style={[s.search, { borderColor: c.line, backgroundColor: c.surface }]}>
        <TextInput
          value={typed}
          onChangeText={setTyped}
          placeholder={config.searchPlaceholder ?? `Search ${config.title.toLowerCase()}`}
          placeholderTextColor={c['ink-muted']}
          accessibilityLabel={`Search ${config.title}`}
          returnKeyType="search"
          style={[s.input, { color: c.ink }]}
        />
      </View>

      {list.isPending ? (
        <>
          <Skeleton height={64} label={`Loading ${config.title.toLowerCase()}`} />
          <Skeleton height={64} />
          <Skeleton height={64} />
        </>
      ) : list.isError ? (
        <ErrorBox message={list.error.message} onRetry={() => void list.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState title={q ? 'No matches' : `No ${config.title.toLowerCase()} yet`}>
          {q ? 'Try another search.' : canCreate ? 'Use Add to create the first one.' : 'Records will show here.'}
        </EmptyState>
      ) : (
        <>
          <Text style={[type.caption, { color: c['ink-muted'] }]}>
            {total > rows.length ? `Showing ${rows.length} of ${total}` : `${total} ${total === 1 ? 'record' : 'records'}`}
          </Text>
          {rows.map((row) => (
            <ListItem
              key={row._id}
              title={config.rowTitle(row) || '—'}
              subtitle={config.rowSubtitle?.(row)}
              meta={config.rowMeta?.(row)}
              left={<IconBubble name={config.icon} size={36} fg={c['accent-ink']} bg={c.accent} />}
              right={canEdit ? <Icon name="chevron" size={16} color={c['ink-muted']} /> : undefined}
              {...(canEdit ? { onPress: () => setEditing(row), accessibilityLabel: `Edit ${config.rowTitle(row)}` } : {})}
            />
          ))}
        </>
      )}

      <MasterFormSheet config={config} open={editing !== undefined} record={editing ?? null} onClose={() => setEditing(undefined)} />
    </ScreenFrame>
  );
}

const s = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 16, height: 48 },
  input: { flex: 1, fontFamily: FONT.regular, fontSize: 15 },
});
