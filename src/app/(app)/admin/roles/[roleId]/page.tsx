import { RoleEditorPage } from "@/features/rbac/role-editor-page";

export default async function Page({ params }: { params: Promise<{ roleId: string }> }) {
  const { roleId } = await params;
  return <RoleEditorPage roleId={roleId} />;
}
