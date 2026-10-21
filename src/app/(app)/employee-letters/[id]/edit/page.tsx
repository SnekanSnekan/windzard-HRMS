import { EmployeeLetterEditorPage } from "@/features/letters/employee-letter-editor-page";
export default async function Page({ params }: { params: Promise<{ id: string }> }) { const { id } = await params; return <EmployeeLetterEditorPage id={id} />; }
