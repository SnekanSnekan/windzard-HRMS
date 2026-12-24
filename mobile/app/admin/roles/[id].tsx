import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CreateRoleSheet, RenameRoleSheet } from '../../../src/admin/role-sheets';
import {
  MIN_REASON,
  changeCount,
  cleanGrants,
  diffGrants,
  everyGrant,
  groupModules,
  has,
  isConflict,
  isReasonRequired,
  moduleMap,
  rbacApi,
  rbacKeys,
  toggleAction,
  toggleRow,
  touchesSensitive,
  type Action,
  type Catalogue,
  type GrantsDiff,
  type Matrix,
  type ModuleDef,
  type Role,
} from '../../../src/api/rbac';
import { Icon } from '../../../src/components/icon';
import { ScreenFrame } from '../../../src/components/screen-frame';
import { SectionTitle } from '../../../src/components/ui';
import { canAny } from '../../../src/lib/can';
import { formatDateTime } from '../../../src/lib/format';
import { useAccess } from '../../../src/lib/session';
import { useColors } from '../../../src/theme/theme';
import { FONT, radius, type } from '../../../src/theme/type';
import { Badge, Button, Card, EmptyState, ErrorBox, Sheet, Skeleton, TextField, useConfirm, useToast } from '../../../src/ui/components';

// One role (web /admin/roles/[id], AD-ROL:view). The permission matrix grouped by module group;
// each module is a card with a toggle per action it supports. Edit (AD-ROL:edit, not Admin)
// turns the toggles on; "Review & save" PUTs /api/roles/[id]/permissions with the revision,
// asking for a reason when a sensitive module changes. Copy to customise (system roles,
// AD-ROL:create) and Rename (custom roles, AD-ROL:edit) follow the web.

type Draft = { grants: Matrix; revision: number };

export default function RoleScreen() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const c = useColors();
  const access = useAccess();
  const confirm = useConfirm();
  const canView = canAny(access, ['AD-ROL:view']);
  const canEdit = canAny(access, ['AD-ROL:edit']);
  const canCreate = canAny(access, ['AD-ROL:create']);

  const roleQ = useQuery({ queryKey: rbacKeys.role(id), queryFn: () => rbacApi.role(id), enabled: canView && !!id });
  const catQ = useQuery({ queryKey: rbacKeys.catalogue(), queryFn: rbacApi.catalogue, enabled: canView, staleTime: 5 * 60_000 });
  const rolesQ = useQuery({ queryKey: rbacKeys.roles(), queryFn: rbacApi.roles, enabled: canCreate });
  const role = roleQ.data;
  const mods = useMemo(() => moduleMap(catQ.data), [catQ.data]);

  const baseline = useMemo(
    () => (role?.superAdmin ? everyGrant(mods) : cleanGrants(role?.grants, mods)),
    [role?.grants, role?.superAdmin, mods],
  );
  const [draft, setDraft] = useState<Draft | null>(null);
  const current = draft?.grants ?? baseline;
  const diff = useMemo(() => diffGrants(baseline, current, mods), [baseline, current, mods]);
  const changes = changeCount(diff);
  const dirty = changes > 0;

  const [editing, setEditing] = useState(false);
  const [search, setSearch] = useState('');
  const [reviewing, setReviewing] = useState(false);
  const [copying, setCopying] = useState(false);
  const [renaming, setRenaming] = useState<Role | null>(null);

  const editableRole = Boolean(role) && !role?.superAdmin && canEdit;
  const readOnly = !editableRole || !editing;
  const groups = useMemo(() => groupModules(search, catQ.data?.modules ?? []), [search, catQ.data]);

  const edit = (next: Matrix) => {
    if (!role) return;
    setDraft((d) => ({ grants: next, revision: d?.revision ?? role.revision }));
  };

  async function stopEditing() {
    if (dirty) {
      const ok = await confirm({ title: 'Discard your unsaved changes?', confirmLabel: 'Discard', variant: 'warning' });
      if (!ok) return;
    }
    setDraft(null);
    setEditing(false);
  }

  const reload = async () => {
    setDraft(null);
    setReviewing(false);
    setEditing(false);
    await Promise.all([roleQ.refetch(), rolesQ.refetch()]);
  };

  const loading = roleQ.isPending || catQ.isPending;
  const error = roleQ.error ?? catQ.error;

  return (
    <ScreenFrame
      title={role?.name ?? 'Role'}
      subtitle="Role"
      onRefresh={canView && !dirty ? () => void Promise.all([roleQ.refetch(), catQ.refetch()]) : undefined}
      refreshing={roleQ.isRefetching}
      footer={
        !readOnly ? (
          <View style={{ gap: 8 }}>
            <Text style={[type.meta, { color: c['ink-2'], textAlign: 'center' }]} accessibilityLiveRegion="polite">
              {dirty ? `${changes} change${changes === 1 ? '' : 's'}` : 'No changes'}
            </Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Button label="Discard" variant="outline" singleLine disabled={!dirty} onPress={() => setDraft(null)} />
              </View>
              <View style={{ flex: 1 }}>
                <Button label="Review & save" singleLine disabled={!dirty} onPress={() => setReviewing(true)} />
              </View>
            </View>
          </View>
        ) : undefined
      }
    >
      {!canView ? (
        <EmptyState title="No access">You don't have permission to view roles.</EmptyState>
      ) : loading ? (
        <>
          <Skeleton height={120} label="Loading role" />
          <Skeleton />
          <Skeleton />
        </>
      ) : error || !role ? (
        <ErrorBox
          message={error?.message ?? 'Role not found. It may have been deleted.'}
          onRetry={() => void Promise.all([roleQ.refetch(), catQ.refetch()])}
        />
      ) : (
        <>
          <Card>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <Text style={[type.item, { color: c.ink, flexShrink: 1 }]}>{role.name}</Text>
              <Badge tone={role.isSystem ? 'neutral' : 'brand'}>{role.isSystem ? 'System' : 'Custom'}</Badge>
            </View>
            <Text style={[type.body, { color: c['ink-2'] }]}>{role.description || 'No description'}</Text>
            {role.updatedBy || role.updatedAt ? (
              <Text style={[type.meta, { color: c['ink-muted'] }]}>
                Last changed{role.updatedBy ? ` by ${role.updatedBy.name}` : ''}
                {role.updatedAt ? ` · ${formatDateTime(role.updatedAt)}` : ''}
              </Text>
            ) : null}
            <Text style={[type.meta, { color: c['ink-muted'] }]}>
              {role.userCount} user{role.userCount === 1 ? '' : 's'}
            </Text>
            {(role.isSystem && canCreate) || (!role.isSystem && canEdit) ? (
              <View style={{ flexDirection: 'row', gap: 10 }}>
                {role.isSystem && canCreate ? (
                  <View style={{ flex: 1 }}>
                    <Button label="Copy to customise" variant="outline" singleLine onPress={() => setCopying(true)} />
                  </View>
                ) : null}
                {!role.isSystem && canEdit ? (
                  <View style={{ flex: 1 }}>
                    <Button label="Rename" variant="outline" singleLine onPress={() => setRenaming(role)} />
                  </View>
                ) : null}
              </View>
            ) : null}
          </Card>

          {role.superAdmin ? (
            <Notice icon="shield">Admin always has every permission, including modules added later. It can't be edited.</Notice>
          ) : !canEdit ? (
            <Notice icon="lock">You can view this role but not change it.</Notice>
          ) : role.isSystem ? (
            <Notice icon="shield">{`Every user has the ${role.name} role, so changes here apply to everyone. It can't be renamed or deleted.`}</Notice>
          ) : null}

          <TextField label="Search modules" value={search} onChangeText={setSearch} placeholder="Module name or key" />
          {editableRole ? (
            editing ? (
              <Button label="Cancel editing" variant="outline" onPress={() => void stopEditing()} />
            ) : (
              <Button label="Edit permissions" icon={(fg) => <Icon name="lock" size={16} color={fg} />} onPress={() => setEditing(true)} />
            )
          ) : null}

          {!groups.length ? <EmptyState title="No modules match" /> : null}
          {groups.map((g) => (
            <View key={g.group} style={{ gap: 10 }}>
              <SectionTitle>{g.group}</SectionTitle>
              {g.modules.map((m) => (
                <ModuleCard
                  key={m.key}
                  def={m}
                  catalogue={catQ.data}
                  grants={current}
                  baseline={readOnly ? undefined : baseline}
                  onChange={readOnly ? undefined : edit}
                />
              ))}
            </View>
          ))}
        </>
      )}

      {reviewing && draft && role ? (
        <ReviewSheet
          role={role}
          draft={draft}
          diff={diff}
          mods={mods}
          catalogue={catQ.data}
          onClose={() => setReviewing(false)}
          onReload={reload}
          onSaved={() => {
            setDraft(null);
            setReviewing(false);
            setEditing(false);
          }}
        />
      ) : null}
      {role ? <CreateRoleSheet open={copying} onClose={() => setCopying(false)} roles={rolesQ.data ?? [role]} copyFrom={role} /> : null}
      <RenameRoleSheet role={renaming} onClose={() => setRenaming(null)} />
    </ScreenFrame>
  );
}

function Notice({ icon, children }: { icon: 'lock' | 'shield'; children: string }) {
  const c = useColors();
  return (
    <View style={[st.notice, { backgroundColor: c.muted }]}>
      <Icon name={icon} size={16} color={c.primary} />
      <Text style={[type.meta, { color: c['ink-2'], flex: 1 }]}>{children}</Text>
    </View>
  );
}

const actionLabel = (cat: Catalogue | undefined, a: Action) => cat?.actions.find((x) => x.key === a)?.label ?? a;

function ModuleCard({
  def,
  catalogue,
  grants,
  baseline,
  onChange,
}: {
  def: ModuleDef;
  catalogue: Catalogue | undefined;
  grants: Matrix;
  baseline?: Matrix | undefined;
  onChange?: ((next: Matrix) => void) | undefined;
}) {
  const c = useColors();
  const held = grants[def.key]?.length ?? 0;
  const all = held >= def.actions.length;
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={[type.item, { color: c.ink, flexShrink: 1 }]}>{def.name}</Text>
            {def.sensitive ? <Icon name="lock" size={13} color={c.primary} /> : null}
          </View>
          <Text style={[type.caption, { color: c['ink-muted'] }]}>
            {def.key}
            {def.description ? ` · ${def.description}` : ''}
          </Text>
        </View>
        {onChange ? (
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: all }}
            accessibilityLabel={`All actions on ${def.name}`}
            hitSlop={8}
            onPress={() => onChange(toggleRow(grants, def, !all))}
          >
            <Text style={[type.meta, { color: c.primary, fontFamily: FONT.semibold }]}>{all ? 'Clear' : 'All'}</Text>
          </Pressable>
        ) : null}
      </View>
      <View style={st.actions}>
        {def.actions.map((a) => {
          const on = has(grants, def.key, a);
          const changed = baseline ? on !== has(baseline, def.key, a) : false;
          return (
            <Pressable
              key={a}
              disabled={!onChange}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on, disabled: !onChange }}
              accessibilityLabel={`${actionLabel(catalogue, a)} on ${def.name}`}
              onPress={() => onChange?.(toggleAction(grants, def, a, !on))}
              style={[
                st.toggle,
                {
                  backgroundColor: on ? c.primary : c.surface,
                  borderColor: changed ? c.destructive : on ? c.primary : c.line,
                  borderWidth: changed ? 2 : 1,
                },
              ]}
            >
              {on ? <Icon name="check" size={13} color="#ffffff" /> : null}
              <Text style={[type.meta, { color: on ? '#ffffff' : c.ink }]}>{actionLabel(catalogue, a)}</Text>
            </Pressable>
          );
        })}
      </View>
    </Card>
  );
}

function ReviewSheet({
  role,
  draft,
  diff,
  mods,
  catalogue,
  onClose,
  onReload,
  onSaved,
}: {
  role: Role;
  draft: Draft;
  diff: GrantsDiff;
  mods: Map<string, ModuleDef>;
  catalogue: Catalogue | undefined;
  onClose: () => void;
  onReload: () => Promise<unknown>;
  onSaved: () => void;
}) {
  const c = useColors();
  const toast = useToast();
  const qc = useQueryClient();
  const [reason, setReason] = useState('');
  const [forceReason, setForceReason] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);
  const needsReason = touchesSensitive(diff, mods) || forceReason;
  const reasonShort = needsReason && reason.trim().length < MIN_REASON;

  const save = useMutation({
    mutationFn: () => rbacApi.savePermissions(role._id, { revision: draft.revision, grants: draft.grants, reason: reason.trim() || undefined }),
    onSuccess: async (res) => {
      toast(res.message ?? 'Permissions saved');
      if (res.data) qc.setQueryData(rbacKeys.role(role._id), res.data);
      onSaved();
      await qc.invalidateQueries({ queryKey: rbacKeys.all });
    },
    onError: (e: Error) => {
      if (isConflict(e)) setConflict(true);
      if (isReasonRequired(e)) setForceReason(true);
      setError(e.message);
    },
  });

  const describe = (m: string, actions: Action[]) =>
    `${mods.get(m)?.name ?? m}: ${actions.map((a) => actionLabel(catalogue, a)).join(', ')}`;

  return (
    <Sheet open title={`Save changes to ${role.name}?`} onClose={onClose}>
      <View style={{ gap: 12 }}>
        <Text style={[type.meta, { color: c['ink-muted'] }]}>Everyone holding this role gets the new permissions straight away.</Text>
        {diff.granted.length ? (
          <View style={{ gap: 4 }}>
            <Text style={[type.caption, { color: c['ink-muted'], fontFamily: FONT.medium }]}>Granted</Text>
            {diff.granted.map((ch) => (
              <Text key={ch.module} style={[type.meta, { color: c.ink }]}>
                + {describe(ch.module, ch.actions)}
                {mods.get(ch.module)?.sensitive ? '  (sensitive)' : ''}
              </Text>
            ))}
          </View>
        ) : null}
        {diff.removed.length ? (
          <View style={{ gap: 4 }}>
            <Text style={[type.caption, { color: c['ink-muted'], fontFamily: FONT.medium }]}>Removed</Text>
            {diff.removed.map((ch) => (
              <Text key={ch.module} style={[type.meta, { color: c.ink }]}>
                − {describe(ch.module, ch.actions)}
                {mods.get(ch.module)?.sensitive ? '  (sensitive)' : ''}
              </Text>
            ))}
          </View>
        ) : null}
        {needsReason && !conflict ? (
          <TextField
            label="Reason"
            required
            multiline
            maxLength={500}
            value={reason}
            onChangeText={setReason}
            placeholder="Why is this change needed?"
            hint={`Sensitive permissions changed — the reason is kept in the audit log (at least ${MIN_REASON} characters).`}
          />
        ) : null}
        {error ? <ErrorBox message={error} /> : null}
        {conflict ? (
          <>
            <Button label="Reload (discard my changes)" onPress={() => void onReload()} />
            <Button label="Keep editing" variant="outline" onPress={onClose} />
          </>
        ) : (
          <>
            <Button
              label="Save"
              busy={save.isPending}
              onPress={() => {
                if (reasonShort) {
                  setError(`Give a reason of at least ${MIN_REASON} characters.`);
                  return;
                }
                setError(null);
                save.mutate();
              }}
            />
            <Button label="Cancel" variant="outline" onPress={onClose} />
          </>
        )}
      </View>
    </Sheet>
  );
}

const st = StyleSheet.create({
  notice: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', padding: 12, borderRadius: radius.md },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999 },
});
