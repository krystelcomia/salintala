import { notFound } from "next/navigation";
import { requireUserPage } from "@/lib/auth";
import { PortalShell } from "@/components/PortalShell";
import { BookDetailsClient } from "@/components/BookDetailsClient";

export default async function BookDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUserPage();
  const { id } = await params;
  const bookId = Number.parseInt(id, 10);
  if (Number.isNaN(bookId)) notFound();

  return (
    <PortalShell user={user}>
      <BookDetailsClient bookId={bookId} currentUserId={user.id} currentUserRole={user.role} />
    </PortalShell>
  );
}
