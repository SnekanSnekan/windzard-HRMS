import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { formFieldRules, getUser, updateUser, userKeys, userRights } from '../../../src/api/users';
import { ScreenFrame } from '../../../src/components/screen-frame';
import { FORM_RECORD, formRecordLoading } from '../../../src/lib/query';
import { useAccess } from '../../../src/lib/session';
import { EmptyState, ErrorBox, Skeleton, useToast } from '../../../src/ui/components';
import { UserForm } from '../../../src/users/user-form';

// Edit User — the web's /users/:id/edit (HR-EMP:edit): PUT /api/users/register { _id, … }.

export default function EditUserScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const qc = useQueryClient();
  const rights = userRights(useAccess());
  const { hidden, locked } = formFieldRules(rights, true);

  const user = useQuery({ queryKey: userKeys.one(id), queryFn: () => getUser(id), enabled: rights.edit && Boolean(id), ...FORM_RECORD });

  const save = useMutation({
    mutationFn: (body: Record<string, unknown>) => updateUser(id, body),
    onSuccess: (res) => {
      void qc.invalidateQueries({ queryKey: userKeys.all });
      toast(res.message ?? 'User updated');
      router.back();
    },
    onError: (e: Error) => toast(e.message, 'danger'),
  });

  if (!rights.edit) {
    return (
      <ScreenFrame title="Edit User">
        <EmptyState title="No access">You don't have permission to edit Users.</EmptyState>
      </ScreenFrame>
    );
  }

  return (
    <ScreenFrame title="Edit User">
      {formRecordLoading(user) ? (
        <>
          <Skeleton label="Loading user" />
          <Skeleton height={240} />
        </>
      ) : user.isError ? (
        <ErrorBox message={user.error.message} onRetry={() => void user.refetch()} />
      ) : !user.data ? (
        <EmptyState title="User not found" />
      ) : (
        <UserForm key={user.data._id} record={user.data} hidden={hidden} locked={locked} submitting={save.isPending} onSubmit={(body) => save.mutate(body)} />
      )}
    </ScreenFrame>
  );
}
