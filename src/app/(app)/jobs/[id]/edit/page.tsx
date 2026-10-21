import { JobEditorPage } from "@/features/jobs/job-editor-page";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <JobEditorPage id={id} />;
}
