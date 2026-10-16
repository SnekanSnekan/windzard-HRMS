import { UserEditorPage } from "@/features/users/user-editor-page";
export default async function Page({ params }: { params: Promise<{ id: string }> }) { const { id } = await params; return <UserEditorPage id={id} />; }
