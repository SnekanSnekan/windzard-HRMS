import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  getJob,
  jobApplicationStatuses,
  jobKeys,
  listApplicants,
  MAX_APPLICATION_STATUSES,
  saveApplicationStatuses,
} from '../../../src/api/jobs';
import { Icon } from '../../../src/components/icon';
import { ScreenFrame } from '../../../src/components/screen-frame';
import { applicantTone } from '../../../src/jobs/parts';
import { canAny } from '../../../src/lib/can';
import { formatDate } from '../../../src/lib/format';
import { useAccess } from '../../../src/lib/session';
import { useColors } from '../../../src/theme/theme';
import { type } from '../../../src/theme/type';
import { Badge, Button, Chip, EmptyState, ErrorBox, ListItem, Sheet, Skeleton, TextField, useToast } from '../../../src/ui/components';

// A job's applicants — the web's /jobs/[id]/applicants (RC-CAN:view): search, filter by this
// job's own statuses, and open one. RC-JOB:edit can also edit the status list itself
// (PUT /api/jobs/:id/statuses — order matters: the first is where a new application starts).

export default function ApplicantsScreen() {
  const c = useColors();
  const router = useRouter();
  const toast = useToast();
  const qc = useQueryClient();
  const access = useAccess();
  const { id = '', role } = useLocalSearchParams<{ id: string; role?: string }>();
  const canView = canAny(access, ['RC-CAN:view']);
  const canEditStatuses = canAny(access, ['RC-JOB:edit']);
  const job = useQuery({ queryKey: jobKeys.one(id), queryFn: () => getJob(id) });
  const statuses = jobApplicationStatuses(job.data);

  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setQ(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  const list = useInfiniteQuery({
    queryKey: jobKeys.applicants(id, q, status),
    queryFn: ({ pageParam }) => listApplicants(id, q, status, pageParam),
    initialPageParam: 1,
    getNextPageParam: (last, pages) => (pages.reduce((n, p) => n + p.rows.length, 0) < last.total ? last.page + 1 : undefined),
    enabled: canView,
  });
  const rows = list.data?.pages.flatMap((p) => p.rows) ?? [];
  const total = list.data?.pages[0]?.total ?? 0;

  // the status-list editor
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<string[]>([]);
  const [newName, setNewName] = useState('');
  const save = useMutation({
    mutationFn: () => saveApplicationStatuses(id, draft),
    onSuccess: (message) => {
      void qc.invalidateQueries({ queryKey: jobKeys.all });
      toast(message ?? 'Applicant statuses updated successfully');
      setEditing(false);
    },
    onError: (e: Error) => toast(e.message, 'danger'),
  });
  const addStatus = () => {
    const name = newName.trim();
    if (!name) return;
    if (draft.some((x) => x.toLowerCase() === name.toLowerCase())) return toast('Each status name can be used only once', 'danger');
    if (draft.length >= MAX_APPLICATION_STATUSES) return toast(`A job can have at most ${MAX_APPLICATION_STATUSES} statuses`, 'danger');
    setDraft((d) => [...d, name]);
    setNewName('');
  };
  const move = (i: number, by: number) =>
    setDraft((d) => {
      const j = i + by;
      if (j < 0 || j >= d.length) return d;
      const next = [...d];
      [next[i], next[j]] = [next[j]!, next[i]!];
      return next;
    });

  if (!canView) {
    return (
      <ScreenFrame title="Applicants">
        <EmptyState title="No access">You don't have permission to view applicants.</EmptyState>
      </ScreenFrame>
    );
  }

  return (
    <ScreenFrame
      title="Applicants"
      subtitle={job.data?.role || role || undefined}
      onRefresh={() => void list.refetch()}
      refreshing={list.isRefetching}
    >
      <TextField label="Search" value={search} onChangeText={setSearch} placeholder="Name, phone, email, skills" autoCapitalize="none" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips} style={s.chipRow}>
        <Chip label="All statuses" selected={!status} onPress={() => setStatus('')} />
        {statuses.map((name) => (
          <Chip key={name} label={name} selected={status === name} onPress={() => setStatus(name)} />
        ))}
        {canEditStatuses ? (
          <Chip
            label="Edit statuses"
            onPress={() => {
              setDraft(statuses);
              setNewName('');
              setEditing(true);
            }}
          />
        ) : null}
      </ScrollView>

      {list.isPending ? (
        <>
          <Skeleton label="Loading applicants" />
          <Skeleton />
        </>
      ) : list.isError ? (
        <ErrorBox message={list.error.message} onRetry={() => void list.refetch()} />
      ) : !rows.length ? (
        <EmptyState title="No applicants">{q || status ? 'Nothing matches your filters.' : 'Applications from the shared link appear here.'}</EmptyState>
      ) : (
        <View style={{ gap: 10 }}>
          <Text style={[type.meta, { color: c['ink-muted'] }]}>
            {total} applicant{total === 1 ? '' : 's'}
            {q || status ? ' match your filters' : ''}
          </Text>
          {rows.map((a) => (
            <ListItem
              key={a._id}
              title={a.fullName || 'Nil'}
              subtitle={[a.phone, a.email].filter(Boolean).join(' · ') || undefined}
              meta={[a.experience, a.location, a.createdAt ? `Applied ${formatDate(a.createdAt)}` : ''].filter(Boolean).join(' · ') || undefined}
              right={<Badge tone={applicantTone(a.status)}>{a.status || 'Applied'}</Badge>}
              onPress={() => router.push({ pathname: '/jobs/applicant/[appId]', params: { appId: a._id } })}
              accessibilityLabel={`${a.fullName ?? 'Applicant'}, ${a.status ?? 'Applied'}`}
            />
          ))}
          {list.hasNextPage ? (
            <Button label="Load more" variant="outline" busy={list.isFetchingNextPage} onPress={() => void list.fetchNextPage()} />
          ) : null}
        </View>
      )}

      <Sheet open={editing} title="Applicant statuses" onClose={() => setEditing(false)}>
        <Text style={[type.caption, { color: c['ink-muted'] }]}>
          A new application starts with the first status. A status still given to an applicant cannot be removed.
        </Text>
        <ScrollView style={{ maxHeight: 300 }}>
          {draft.map((name, i) => (
            <View key={name} style={[s.statusRow, { borderColor: c.line }]}>
              <Text style={[type.bodyMedium, { color: c.ink, flex: 1 }]}>{name}</Text>
              <Pressable accessibilityLabel={`Move ${name} up`} hitSlop={6} onPress={() => move(i, -1)} style={{ transform: [{ rotate: '-90deg' }] }}>
                <Icon name="chevron" size={18} color={i === 0 ? c.line : c['ink-2']} />
              </Pressable>
              <Pressable accessibilityLabel={`Move ${name} down`} hitSlop={6} onPress={() => move(i, 1)} style={{ transform: [{ rotate: '90deg' }] }}>
                <Icon name="chevron" size={18} color={i === draft.length - 1 ? c.line : c['ink-2']} />
              </Pressable>
              <Pressable
                accessibilityLabel={`Remove ${name}`}
                hitSlop={6}
                disabled={draft.length <= 1}
                onPress={() => setDraft((d) => d.filter((x) => x !== name))}
              >
                <Icon name="x" size={18} color={draft.length <= 1 ? c.line : c.destructive} />
              </Pressable>
            </View>
          ))}
        </ScrollView>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
          <View style={{ flex: 1 }}>
            <TextField label="New status" value={newName} onChangeText={setNewName} maxLength={40} />
          </View>
          <View style={{ width: 90, paddingBottom: 2 }}>
            <Button label="Add" variant="outline" onPress={addStatus} />
          </View>
        </View>
        <Button label="Save statuses" busy={save.isPending} disabled={!draft.length} onPress={() => save.mutate()} />
      </Sheet>
    </ScreenFrame>
  );
}

const s = StyleSheet.create({
  chipRow: { marginHorizontal: -16, flexGrow: 0 },
  chips: { gap: 8, paddingHorizontal: 16 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
});
