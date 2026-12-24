import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { rbacApi, rbacKeys, roleNameError, type Role } from '../api/rbac';
import { useColors } from '../theme/theme';
import { type } from '../theme/type';
import { Button, Sheet, TextField, useToast } from '../ui/components';
import { SelectField } from './form-parts';

// The web's role dialogs (src/features/rbac/role-dialogs.tsx) as bottom sheets:
// "New role" / "Copy <role>" and "Rename role".

const BLANK = '__blank__';

export function CreateRoleSheet({
  open,
  onClose,
  roles,
  copyFrom,
}: {
  open: boolean;
  onClose: () => void;
  roles: readonly Role[];
  copyFrom?: Role | null;
}) {
  return (
    <Sheet open={open} title={copyFrom ? `Copy ${copyFrom.name}` : 'New role'} onClose={onClose}>
      {open ? <CreateRoleForm key={copyFrom?._id ?? BLANK} roles={roles} copyFrom={copyFrom ?? null} onDone={onClose} /> : null}
    </Sheet>
  );
}

function CreateRoleForm({ roles, copyFrom, onDone }: { roles: readonly Role[]; copyFrom: Role | null; onDone: () => void }) {
  const c = useColors();
  const router = useRouter();
  const toast = useToast();
  const qc = useQueryClient();
  const [name, setName] = useState(copyFrom ? `${copyFrom.name} (copy)`.slice(0, 50) : '');
  const [description, setDescription] = useState(copyFrom?.description ?? '');
  const [source, setSource] = useState(copyFrom?._id ?? BLANK);
  const [error, setError] = useState<string | undefined>();

  const create = useMutation({
    mutationFn: () =>
      rbacApi.createRole({
        name: name.trim(),
        description: description.trim() || undefined,
        copyFromRoleId: source === BLANK ? undefined : source,
      }),
    onSuccess: async (res) => {
      toast(res.message ?? 'Role created');
      await qc.invalidateQueries({ queryKey: rbacKeys.all });
      onDone();
      if (res.data?._id) router.push({ pathname: '/admin/roles/[id]', params: { id: res.data._id } });
    },
    onError: (e: Error) => setError(e.message),
  });

  const options = [{ value: BLANK, label: 'Blank (no permissions)' }, ...roles.map((r) => ({ value: r._id, label: `Copy of ${r.name}` }))];

  return (
    <View style={{ gap: 14 }}>
      <Text style={[type.meta, { color: c['ink-muted'] }]}>Choose a name; you set the permissions next.</Text>
      <TextField label="Name" required value={name} onChangeText={setName} maxLength={50} error={error} />
      <TextField
        label="Description"
        value={description}
        onChangeText={setDescription}
        maxLength={300}
        multiline
        placeholder="What this role is for"
      />
      <SelectField label="Start from" value={source} options={options} onChange={(v) => setSource(v || BLANK)} />
      <Button
        label="Create role"
        busy={create.isPending}
        onPress={() => {
          const problem = roleNameError(name);
          setError(problem);
          if (!problem) create.mutate();
        }}
      />
      <Button label="Cancel" variant="outline" onPress={onDone} />
    </View>
  );
}

export function RenameRoleSheet({ role, onClose }: { role: Role | null; onClose: () => void }) {
  return (
    <Sheet open={Boolean(role)} title="Rename role" onClose={onClose}>
      {role ? <RenameRoleForm key={`${role._id}:${role.revision}`} role={role} onDone={onClose} /> : null}
    </Sheet>
  );
}

function RenameRoleForm({ role, onDone }: { role: Role; onDone: () => void }) {
  const toast = useToast();
  const qc = useQueryClient();
  const [name, setName] = useState(role.name);
  const [description, setDescription] = useState(role.description ?? '');
  const [error, setError] = useState<string | undefined>();

  const save = useMutation({
    mutationFn: () => rbacApi.updateRole(role._id, { name: name.trim(), description: description.trim(), revision: role.revision }),
    onSuccess: async (res) => {
      toast(res.message ?? 'Role updated');
      await qc.invalidateQueries({ queryKey: rbacKeys.all });
      onDone();
    },
    onError: async (e: Error) => {
      setError(e.message);
      // a conflict means our copy is stale: fetch the new revision so a retry can work
      await qc.invalidateQueries({ queryKey: rbacKeys.all });
    },
  });

  return (
    <View style={{ gap: 14 }}>
      <TextField label="Name" required value={name} onChangeText={setName} maxLength={50} error={error} />
      <TextField label="Description" value={description} onChangeText={setDescription} maxLength={300} multiline />
      <Button
        label="Save"
        busy={save.isPending}
        onPress={() => {
          const problem = roleNameError(name);
          setError(problem);
          if (!problem) save.mutate();
        }}
      />
      <Button label="Cancel" variant="outline" onPress={onDone} />
    </View>
  );
}
