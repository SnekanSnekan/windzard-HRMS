import { InternshipEditorPage } from "@/features/letters/internship-editor-page";
export default async function Page({ params }: { params: Promise<{ id: string }> }) { const { id } = await params; return <InternshipEditorPage id={id} />; }
