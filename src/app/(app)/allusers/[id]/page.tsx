import { UserDetailsPage } from "@/features/users/user-details-page";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <UserDetailsPage id={id} />;
}
