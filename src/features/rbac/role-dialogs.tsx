"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/ui/button";
import { Dialog } from "@/ui/dialog";
import { FieldShell, Select, TextArea, TextInput } from "@/ui/form-controls";
import { rbacApi, rbacErrorMessage, useInvalidateRbac, type Role } from "./api";

const BLANK = "blank";

const nameError = (name: string) => {
  const trimmed = name.trim();
  if (!trimmed) return "Enter a role name";
  if (trimmed.length < 3 || trimmed.length > 50) return "Role names must be 3–50 characters";
  return null;
};

/**
 * "New role" (and "Copy"): a name, a description, and where to start from —
 * blank, or a copy of an existing role. Opens the new role in the editor.
 */
export function CreateRoleDialog({
  open,
  onOpenChange,
  roles,
  copyFrom,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  roles: Role[];
  /** Preselects "Start from" (the row menu's Copy). */
  copyFrom?: Role | null;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={copyFrom ? `Copy ${copyFrom.name}` : "New role"} description="Choose a name; you set the permissions next.">
      {open && <CreateRoleForm key={copyFrom?._id ?? BLANK} roles={roles} copyFrom={copyFrom ?? null} onDone={() => onOpenChange(false)} />}
    </Dialog>
  );
}

function CreateRoleForm({ roles, copyFrom, onDone }: { roles: Role[]; copyFrom: Role | null; onDone: () => void }) {
  const router = useRouter();
  const invalidate = useInvalidateRbac();
  const [name, setName] = useState(copyFrom ? `${copyFrom.name} (copy)`.slice(0, 50) : "");
  const [description, setDescription] = useState(copyFrom?.description ?? "");
  const [source, setSource] = useState(copyFrom?._id ?? BLANK);
  const [error, setError] = useState<string | null>(null);

  const create = useMutation({
    mutationFn: () =>
      rbacApi.createRole({
        name: name.trim(),
        description: description.trim() || undefined,
        copyFromRoleId: source === BLANK ? undefined : source,
      }),
    onSuccess: async (response) => {
      toast.success(response.message ?? "Role created");
      await invalidate();
      onDone();
      if (response.data?._id) router.push(`/admin/roles/${response.data._id}`);
    },
    onError: (failure) => setError(rbacErrorMessage(failure)),
  });

  const submit = () => {
    const problem = nameError(name);
    setError(problem);
    if (!problem) create.mutate();
  };

  const options = [{ value: BLANK, label: "Blank (no permissions)" }, ...roles.map((role) => ({ value: role._id, label: `Copy of ${role.name}` }))];

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <FieldShell id="role-name" label="Name" required error={error ?? undefined}>
        <TextInput id="role-name" kind="text" value={name} onValueChange={setName} maxLength={50} autoFocus invalid={Boolean(error)} />
      </FieldShell>
      <FieldShell id="role-description" label="Description">
        <TextArea id="role-description" value={description} onValueChange={setDescription} maxLength={300} placeholder="What this role is for" />
      </FieldShell>
      <FieldShell id="role-source" label="Start from">
        <Select id="role-source" value={source} onValueChange={(value) => setSource(value || BLANK)} options={options} />
      </FieldShell>
      <div className="flex justify-end gap-2 border-t border-line pt-4">
        <Button variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" loading={create.isPending}>
          Create role
        </Button>
      </div>
    </form>
  );
}

/** Rename a custom role (name and description). */
export function RenameRoleDialog({ role, onOpenChange }: { role: Role | null; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={Boolean(role)} onOpenChange={onOpenChange} title="Rename role">
      {role && <RenameRoleForm key={`${role._id}:${role.revision}`} role={role} onDone={() => onOpenChange(false)} />}
    </Dialog>
  );
}

function RenameRoleForm({ role, onDone }: { role: Role; onDone: () => void }) {
  const invalidate = useInvalidateRbac();
  const [name, setName] = useState(role.name);
  const [description, setDescription] = useState(role.description ?? "");
  const [error, setError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: () => rbacApi.updateRole(role._id, { name: name.trim(), description: description.trim(), revision: role.revision }),
    onSuccess: async (response) => {
      toast.success(response.message ?? "Role updated");
      await invalidate();
      onDone();
    },
    onError: async (failure) => {
      setError(rbacErrorMessage(failure));
      // a conflict means our copy is stale: fetch the new revision so a retry can work
      await invalidate();
    },
  });

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        const problem = nameError(name);
        setError(problem);
        if (!problem) save.mutate();
      }}
    >
      <FieldShell id="rename-name" label="Name" required error={error ?? undefined}>
        <TextInput id="rename-name" kind="text" value={name} onValueChange={setName} maxLength={50} autoFocus invalid={Boolean(error)} />
      </FieldShell>
      <FieldShell id="rename-description" label="Description">
        <TextArea id="rename-description" value={description} onValueChange={setDescription} maxLength={300} />
      </FieldShell>
      <div className="flex justify-end gap-2 border-t border-line pt-4">
        <Button variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" loading={save.isPending}>
          Save
        </Button>
      </div>
    </form>
  );
}
