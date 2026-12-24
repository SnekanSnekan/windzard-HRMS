"use client";

import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { http } from "@/lib/http";
import { notify } from "@/lib/toast";
import { resourceKey, useResourceDoc } from "@/features/resources/use-resource";
import { Button } from "@/ui/button";
import { Page } from "@/ui/page";
import { sections } from "./fields";
import { formFieldRules, useUserRecordAccess } from "./user-access";
import { UserForm } from "./user-form";
import { useNewUserRoles } from "./new-user-roles";
import { rbacErrorMessage } from "@/features/rbac/api";
import type { UserDoc } from "./user-model";

const LIST = "/api/users/allusers";
const REGISTER = "/api/users/register";

const sectionFieldNames = (id: string) => sections.find((section) => section.id === id)?.fields.map((field) => field.name) ?? [];

/** Add needs HR-EMP:create, Edit HR-EMP:edit; the salary, document and status fields follow HR-PAY, HR-DOC and AD-USR. */
export function UserEditorPage({ id }: { id?: string }) {
  const rights = useUserRecordAccess();
  if (rights.isLoading || !(id ? rights.edit : rights.create)) return null;
  return <UserEditor id={id} rights={rights} />;
}

function UserEditor({ id, rights }: { id?: string; rights: ReturnType<typeof useUserRecordAccess> }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  // one request for the record being edited, instead of the whole user list
  const { data: record, isLoading, isError } = useResourceDoc<UserDoc>("/api/users", id);
  const { hidden, locked } = formFieldRules(rights, sectionFieldNames, Boolean(id));
  // Add User only: the roles to give the new account (see ./new-user-roles.tsx)
  const newRoles = useNewUserRoles();
  const save = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      id ? http.put(REGISTER, { ...body, _id: id }) : http.post(REGISTER, body),
    onSuccess: async (response: { message?: string }) => {
      notify.success(response.message);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: resourceKey(LIST) }),
        queryClient.invalidateQueries({ queryKey: resourceKey("/api/users") }),
      ]);
    },
    onError: notify.error,
  });
  const back = () => router.push("/allusers");
  return (
    <Page
      title={id ? "Edit User" : "Add User"}
      actions={<Button type="button" variant="outline" onClick={back}><ArrowLeft size={15} /> Back to Users</Button>}
      className="min-w-0"
    >
      {id && isLoading ? <p className="text-sm text-muted">Loading user…</p> :
       id && (isError || !record) ? <p role="alert" className="text-sm text-muted">User not found or unable to load user.</p> :
       <UserForm key={id ?? "new"} record={record ?? null} onCancel={back} submitting={save.isPending}
         hiddenFields={hidden} lockedFields={locked}
         basicExtra={id ? undefined : newRoles.section}
         reviewExtra={id ? undefined : newRoles.review}
         onSubmit={async (body) => {
           if (!id && newRoles.validate()) throw new Error("roles");
           const response = (await save.mutateAsync(body)) as { data?: { _id?: string } | null };
           const newId = id ? undefined : response.data?._id;
           if (newId) {
             try {
               await newRoles.apply(newId);
             } catch (failure) {
               // the user exists; only the roles did not take, so open their record to fix it on the Access tab
               notify.error(new Error(`User created, but the roles were not saved: ${rbacErrorMessage(failure)}`));
               router.push(`/allusers/${newId}`);
               return;
             }
           }
           back();
         }} />}
    </Page>
  );
}
