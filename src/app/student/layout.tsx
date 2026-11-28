import React from "react";
import { requireStudentPage } from "@/lib/auth";
import { PortalShell } from "@/components/PortalShell";

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const user = await requireStudentPage();
  return <PortalShell user={user}>{children}</PortalShell>;
}
