import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireUserPage } from "@/lib/auth";
import { ReaderClient } from "@/components/ReaderClient";

export default async function ReadBookPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireUserPage();
  const { id } = await params;
  const bookId = Number.parseInt(id, 10);
  if (Number.isNaN(bookId)) notFound();

  return (
    <Suspense fallback={<div className="p-8 text-sm">Binubuksan ang SalinTala Reader...</div>}>
      <ReaderClient bookId={bookId} />
    </Suspense>
  );
}
