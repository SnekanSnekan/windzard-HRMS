import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SelectField, useUserOptions } from '../../src/admin/form-parts';
import {
  ENTITY_TYPE_LABELS,
  auditSentence,
  diffGrants,
  moduleMap,
  rbacApi,
  rbacKeys,
  snapshotGrants,
  type AuditEntry,
  type AuditFilters,
  type ModuleDef,
} from '../../src/api/rbac';
import { Icon } from '../../src/components/icon';
import { ScreenFrame } from '../../src/components/screen-frame';
import { canAny } from '../../src/lib/can';
import { formatDateTime } from '../../src/lib/format';
import { useAccess } from '../../src/lib/session';
import { useColors } from '../../src/theme/theme';
import { FONT, radius, type } from '../../src/theme/type';
import { Button, Card, EmptyState, ErrorBox, Skeleton } from '../../src/ui/components';
import { DateInput, DatePickerSheet, dayLabel } from '../../src/ui/date-picker-sheet';

// Audit log (web /admin/audit, AD-AUD:view): every role, permission and assignment change.
// The web's filters (dates, who, change type, role, user) and 20-a-page paging; tap a row
// for its before / after. CSV export is web-only.

const PAGE_SIZE = 20;
const ALL = '';

type Filters = { from: string; to: string; actor: string; type: string; role: string; user: string };
const EMPTY: Filters = { from: '', to: '', actor: '', type: '', role: '', user: '' };

const onBehalfName = (e: AuditEntry) =>
  e.onBehalfOf && typeof e.onBehalfOf === 'object' ? e.onBehalfOf.name : e.onBehalfOf ? String(e.onBehalfOf) : null;

export default function AuditScreen() {
  const c = useColors();
  const access = useAccess();
  const canView = canAny(access, ['AD-AUD:view']);
  const canSeeRoles = canAny(access, ['AD-ROL:view']);
  const canSeeCatalogue = canAny(access, ['AD-ROL:view', 'AD-USR:view']);

  const [filters, setFilters] = useState<Filters>(EMPTY);
  const [page, setPage] = useState(1);
  const [showFilters, setShowFilters] = useState(false);
  const [picking, setPicking] = useState<'from' | 'to' | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());

  const req: AuditFilters = {
    from: filters.from || undefined,
    to: filters.to || undefined,
    actorId: filters.actor || undefined,
    entityType: filters.type || undefined,
    roleId: filters.role || undefined,
    userId: filters.user || undefined,
    page,
    limit: PAGE_SIZE,
  };

  const q = useQuery({ queryKey: rbacKeys.audit(req), queryFn: () => rbacApi.audit(req), enabled: canView, placeholderData: keepPreviousData });
  const rolesQ = useQuery({ queryKey: rbacKeys.roles(), queryFn: rbacApi.roles, enabled: canView && canSeeRoles });
  const catQ = useQuery({ queryKey: rbacKeys.catalogue(), queryFn: rbacApi.catalogue, enabled: canView && canSeeCatalogue, staleTime: 5 * 60_000 });
  const { users } = useUserOptions(canView);

  const mods = useMemo(() => moduleMap(catQ.data), [catQ.data]);
  const roleNames = useMemo(() => new Map((rolesQ.data ?? []).map((r) => [r._id, r.name])), [rolesQ.data]);
  const userOptions = useMemo(
    () => [
      { value: ALL, label: 'Anyone' },
      ...users.map((u) => ({ value: String(u._id), label: [u.firstName, u.lastName].filter(Boolean).join(' ') || u.email || u._id })),
    ],
    [users],
  );
  const roleOptions = useMemo(() => [{ value: ALL, label: 'Any role' }, ...(rolesQ.data ?? []).map((r) => ({ value: r._id, label: r.name }))], [rolesQ.data]);
  const typeOptions = [{ value: ALL, label: 'All changes' }, ...Object.entries(ENTITY_TYPE_LABELS).map(([value, label]) => ({ value, label }))];

  const set = (key: keyof Filters) => (value: string) => {
    setFilters((f) => ({ ...f, [key]: value }));
    setPage(1);
  };
  const hasFilters = Object.values(filters).some(Boolean);
  const activeCount = Object.values(filters).filter(Boolean).length;
  const toggle = (id: string) =>
    setExpanded((cur) => {
      const next = new Set(cur);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const rows = q.data?.rows ?? [];
  const total = q.data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const sentence = (e: AuditEntry) =>
    mods.size || e.entityType === 'user_roles' || e.entityType === 'role'
      ? auditSentence(e, mods, roleNames)
      : `${e.operation} ${ENTITY_TYPE_LABELS[e.entityType] ?? e.entityType} ${e.entityName ?? ''}`.trim();

  return (
    <ScreenFrame
      title="Audit log"
      subtitle="Every role, permission and assignment change"
      onRefresh={canView ? () => void q.refetch() : undefined}
      refreshing={q.isRefetching}
    >
      {!canView ? (
        <EmptyState title="No access">You don't have permission to view the audit log.</EmptyState>
      ) : (
        <>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Button
                label={showFilters ? 'Hide filters' : activeCount ? `Filters (${activeCount})` : 'Filters'}
                variant="outline"
                singleLine
                onPress={() => setShowFilters((v) => !v)}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Button
                label="Clear Filters"
                variant="outline"
                singleLine
                disabled={!hasFilters}
                onPress={() => {
                  setFilters(EMPTY);
                  setPage(1);
                }}
              />
            </View>
          </View>

          {showFilters ? (
            <Card>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <DateInput label="From" value={filters.from ? dayLabel(filters.from) : ''} placeholder="Any date" onPress={() => setPicking('from')} />
                </View>
                <View style={{ flex: 1 }}>
                  <DateInput label="To" value={filters.to ? dayLabel(filters.to) : ''} placeholder="Any date" onPress={() => setPicking('to')} />
                </View>
              </View>
              <SelectField label="Who made the change" value={filters.actor} options={userOptions} onChange={set('actor')} placeholder="Anyone" />
              <SelectField label="Change type" value={filters.type} options={typeOptions} onChange={set('type')} placeholder="All changes" searchable={false} />
              {canSeeRoles ? (
                <SelectField label="Role" value={filters.role} options={roleOptions} onChange={set('role')} placeholder="Any role" />
              ) : null}
              <SelectField
                label="User whose roles changed"
                value={filters.user}
                options={[{ value: ALL, label: 'Any user' }, ...userOptions.slice(1)]}
                onChange={set('user')}
                placeholder="Any user"
              />
            </Card>
          ) : null}

          <Text style={[type.meta, { color: c['ink-muted'] }]} accessibilityLiveRegion="polite">
            {q.isPending ? 'Loading…' : `${total} record${total === 1 ? '' : 's'}`}
          </Text>

          {q.isPending ? (
            <>
              <Skeleton />
              <Skeleton />
              <Skeleton />
            </>
          ) : q.isError ? (
            <ErrorBox message={q.error.message} onRetry={() => void q.refetch()} />
          ) : !rows.length ? (
            <EmptyState title={hasFilters ? 'No changes match your filters.' : 'No changes recorded yet.'} />
          ) : (
            rows.map((e) => {
              const open = expanded.has(e._id);
              const via = onBehalfName(e);
              return (
                <Pressable
                  key={e._id}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: open }}
                  onPress={() => toggle(e._id)}
                  style={[st.row, { backgroundColor: c.surface, borderColor: c.line }]}
                >
                  <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
                    <View style={{ flex: 1, gap: 3 }}>
                      <Text style={[type.body, { color: c.ink }]}>{sentence(e)}</Text>
                      <Text style={[type.caption, { color: c['ink-muted'] }]}>
                        {[ENTITY_TYPE_LABELS[e.entityType] ?? e.entityType, e.actor?.name ?? 'System', e.createdAt ? formatDateTime(e.createdAt) : null]
                          .filter(Boolean)
                          .join(' · ')}
                      </Text>
                      {via ? <Text style={[type.caption, { color: c['ink-muted'] }]}>via Switch user by {via}</Text> : null}
                      {e.reason ? <Text style={[type.meta, { color: c['ink-2'] }]}>Reason: {e.reason}</Text> : null}
                    </View>
                    <View style={{ transform: [{ rotate: open ? '90deg' : '0deg' }] }}>
                      <Icon name="chevron" size={16} color={c['ink-muted']} />
                    </View>
                  </View>
                  {open ? <AuditDetail entry={e} mods={mods} /> : null}
                </Pressable>
              );
            })
          )}

          {total > PAGE_SIZE ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Button label="Previous" variant="outline" singleLine disabled={page <= 1 || q.isFetching} onPress={() => setPage((p) => Math.max(1, p - 1))} />
              </View>
              <Text style={[type.meta, { color: c['ink-2'] }]}>
                Page {page} of {pageCount}
              </Text>
              <View style={{ flex: 1 }}>
                <Button label="Next" variant="outline" singleLine disabled={page >= pageCount || q.isFetching} onPress={() => setPage((p) => Math.min(pageCount, p + 1))} />
              </View>
            </View>
          ) : null}
        </>
      )}

      <DatePickerSheet
        open={picking !== null}
        title={picking === 'to' ? 'To' : 'From'}
        value={picking === 'to' ? filters.to : filters.from}
        min={picking === 'to' ? filters.from || undefined : undefined}
        onPick={(v) => {
          if (picking) set(picking)(v);
          setPicking(null);
        }}
        onClose={() => setPicking(null)}
      />
    </ScreenFrame>
  );
}

function AuditDetail({ entry, mods }: { entry: AuditEntry; mods: Map<string, ModuleDef> }) {
  const c = useColors();
  const permissions = entry.entityType === 'role_permissions' && mods.size;
  const diff = permissions ? diffGrants(snapshotGrants(entry.before, mods) ?? {}, snapshotGrants(entry.after, mods) ?? {}, mods) : null;
  const block = (label: string, value: unknown) => (
    <View style={{ gap: 4 }}>
      <Text style={[type.caption, { color: c['ink-muted'], fontFamily: FONT.medium }]}>{label}</Text>
      <Text style={[st.code, { color: c['ink-2'], backgroundColor: c.muted }]}>{value ? JSON.stringify(value, null, 2) : '-'}</Text>
    </View>
  );
  return (
    <View style={{ gap: 10, marginTop: 10 }}>
      {diff ? (
        <>
          {diff.granted.map((ch) => (
            <Text key={`g${ch.module}`} style={[type.meta, { color: c.ink }]}>
              + {mods.get(ch.module)?.name ?? ch.module}: {ch.actions.join(', ')}
            </Text>
          ))}
          {diff.removed.map((ch) => (
            <Text key={`r${ch.module}`} style={[type.meta, { color: c.ink }]}>
              − {mods.get(ch.module)?.name ?? ch.module}: {ch.actions.join(', ')}
            </Text>
          ))}
          {!diff.granted.length && !diff.removed.length ? <Text style={[type.meta, { color: c['ink-muted'] }]}>No change</Text> : null}
        </>
      ) : (
        <>
          {block('Before', entry.before)}
          {block('After', entry.after)}
        </>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  row: { borderWidth: 1, borderRadius: radius.md, padding: 14 },
  code: { fontFamily: FONT.regular, fontSize: 12, padding: 10, borderRadius: radius.md },
});
