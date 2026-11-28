import React from "react";
import { requireAdminPage } from "@/lib/auth";
import { PortalShell } from "@/components/PortalShell";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdminPage();
  return <PortalShell user={user}>{children}</PortalShell>;
}
