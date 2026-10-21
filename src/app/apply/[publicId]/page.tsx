import { ApplyPage } from "@/features/jobs/apply-page";

export const metadata = {
  title: "Apply — Windzard Technologies",
  description: "Apply for an open role at Windzard Technologies Private Limited",
};

export default async function Page({ params }: { params: Promise<{ publicId: string }> }) {
  const { publicId } = await params;
  return <ApplyPage publicId={publicId} />;
}
