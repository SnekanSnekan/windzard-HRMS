import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { CreateRoleSheet, RenameRoleSheet } from '../../../src/admin/role-sheets';
import { rbacApi, rbacKeys, type Role } from '../../../src/api/rbac';
import { Icon } from '../../../src/components/icon';
import { ScreenFrame } from '../../../src/components/screen-frame';
import { canAny } from '../../../src/lib/can';
import { formatDateTime } from '../../../src/lib/format';
import { useAccess } from '../../../src/lib/session';
import { useColors } from '../../../src/theme/theme';
import { type } from '../../../src/theme/type';
import { Badge, Button, EmptyState, ErrorBox, ListItem, Sheet, Skeleton, TextField, useConfirm, useToast } from '../../../src/ui/components';
import { HeaderPill } from '../../../src/ui/request-parts';

// Roles (web /admin/roles, AD-ROL:view). Tap a role to open its permissions; the ⋯ button holds
// Copy (AD-ROL:create), Rename and Delete (AD-ROL:edit / :delete, custom roles only).

const updatedLine = (r: Role) =>
  [r.updatedBy?.name ?? (r.isSystem ? 'System' : null), r.updatedAt ? formatDateTime(r.updatedAt) : null].filter(Boolean).join(' · ');

export default function RolesScreen() {
  const c = useColors();
  const router = useRouter();
  const access = useAccess();
  const toast = useToast();
  const confirm = useConfirm();
  const qc = useQueryClient();
  const canView = canAny(access, ['AD-ROL:view']);
  const canCreate = canAny(access, ['AD-ROL:create']);
  const canEdit = canAny(access, ['AD-ROL:edit']);
  const canDelete = canAny(access, ['AD-ROL:delete']);

  const q = useQuery({ queryKey: rbacKeys.roles(), queryFn: rbacApi.roles, enabled: canView });
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState<{ open: boolean; copyFrom: Role | null }>({ open: false, copyFrom: null });
  const [renaming, setRenaming] = useState<Role | null>(null);
  const [menu, setMenu] = useState<Role | null>(null);

  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return (q.data ?? []).filter((r) => !needle || r.name.toLowerCase().includes(needle) || r.description?.toLowerCase().includes(needle));
  }, [q.data, search]);

  const remove = useMutation({
    mutationFn: (r: Role) => rbacApi.deleteRole(r._id, r.revision),
    onSuccess: async (res) => {
      toast(res.message ?? 'Role deleted');
      await qc.invalidateQueries({ queryKey: rbacKeys.all });
    },
    onError: async (e: Error) => {
      toast(e.message, 'danger');
      await qc.invalidateQueries({ queryKey: rbacKeys.all });
    },
  });

  const open = (r: Role) => router.push({ pathname: '/admin/roles/[id]', params: { id: r._id } });
  const hasMenu = (r: Role) => canCreate || (!r.isSystem && (canEdit || canDelete));

  async function askDelete(r: Role) {
    setMenu(null);
    const ok = await confirm({
      title: `Delete ${r.name}?`,
      body:
        r.userCount > 0
          ? `${r.userCount} user${r.userCount === 1 ? ' holds' : 's hold'} this role — reassign them first.`
          : 'The role is removed for good. This is recorded in the audit log.',
      confirmLabel: 'Delete',
      variant: 'danger',
    });
    if (ok) remove.mutate(r);
  }

  return (
    <ScreenFrame
      title="Roles"
      subtitle="Who can see and do what"
      headerRight={canCreate ? <HeaderPill label="New" onPress={() => setCreating({ open: true, copyFrom: null })} /> : undefined}
      onRefresh={canView ? () => void q.refetch() : undefined}
      refreshing={q.isRefetching}
    >
      {!canView ? (
        <EmptyState title="No access">You don't have permission to view roles.</EmptyState>
      ) : q.isPending ? (
        <>
          <Skeleton />
          <Skeleton />
          <Skeleton />
        </>
      ) : q.isError ? (
        <ErrorBox message={q.error.message} onRetry={() => void q.refetch()} />
      ) : (
        <>
          <TextField label="Search roles" value={search} onChangeText={setSearch} placeholder="Name or description" />
          {!rows.length ? (
            <EmptyState title={search ? 'No matching roles' : 'No roles yet.'} />
          ) : (
            rows.map((r) => (
              <ListItem
                key={r._id}
                title={r.name}
                subtitle={r.description || 'No description'}
                meta={[`${r.userCount} user${r.userCount === 1 ? '' : 's'}`, updatedLine(r)].filter(Boolean).join(' · ')}
                onPress={() => open(r)}
                right={
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Badge tone={r.isSystem ? 'neutral' : 'brand'}>{r.isSystem ? 'System' : 'Custom'}</Badge>
                    {hasMenu(r) ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Actions for ${r.name}`}
                        hitSlop={10}
                        onPress={() => setMenu(r)}
                      >
                        <Icon name="menu" size={18} color={c['ink-muted']} />
                      </Pressable>
                    ) : null}
                  </View>
                }
              />
            ))
          )}
        </>
      )}

      <Sheet open={Boolean(menu)} title={menu?.name ?? ''} onClose={() => setMenu(null)}>
        {menu ? (
          <View style={{ gap: 10 }}>
            <Button label="Open" variant="outline" onPress={() => { const r = menu; setMenu(null); open(r); }} />
            {canCreate ? (
              <Button label="Copy" variant="outline" onPress={() => { const r = menu; setMenu(null); setCreating({ open: true, copyFrom: r }); }} />
            ) : null}
            {canEdit && !menu.isSystem ? (
              <Button label="Rename" variant="outline" onPress={() => { const r = menu; setMenu(null); setRenaming(r); }} />
            ) : null}
            {canDelete && !menu.isSystem ? (
              <Button label="Delete" variant="danger" busy={remove.isPending} onPress={() => void askDelete(menu)} />
            ) : null}
            {menu.isSystem ? (
              <Text style={[type.meta, { color: c['ink-muted'] }]}>Built-in roles can't be renamed or deleted.</Text>
            ) : null}
          </View>
        ) : null}
      </Sheet>

      <CreateRoleSheet
        open={creating.open}
        onClose={() => setCreating({ open: false, copyFrom: null })}
        roles={q.data ?? []}
        copyFrom={creating.copyFrom}
      />
      <RenameRoleSheet role={renaming} onClose={() => setRenaming(null)} />
    </ScreenFrame>
  );
}
