import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { createUser, formFieldRules, userKeys, userRights } from '../../src/api/users';
import { ScreenFrame } from '../../src/components/screen-frame';
import { useAccess } from '../../src/lib/session';
import { EmptyState, useToast } from '../../src/ui/components';
import { UserForm } from '../../src/users/user-form';

// Add User — the web's /users/new (HR-EMP:create): POST /api/users/register.

export default function NewUserScreen() {
  const router = useRouter();
  const toast = useToast();
  const qc = useQueryClient();
  const rights = userRights(useAccess());
  const { hidden, locked } = formFieldRules(rights, false);

  const save = useMutation({
    mutationFn: (body: Record<string, unknown>) => createUser(body),
    onSuccess: (res) => {
      void qc.invalidateQueries({ queryKey: userKeys.all });
      toast(res.message ?? 'User added');
      router.back();
    },
    onError: (e: Error) => toast(e.message, 'danger'),
  });

  if (!rights.create) {
    return (
      <ScreenFrame title="Add User">
        <EmptyState title="No access">You don't have permission to add Users.</EmptyState>
      </ScreenFrame>
    );
  }

  return (
    <ScreenFrame title="Add User">
      <UserForm record={null} hidden={hidden} locked={locked} submitting={save.isPending} onSubmit={(body) => save.mutate(body)} />
    </ScreenFrame>
  );
}
