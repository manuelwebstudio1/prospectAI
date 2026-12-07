import type { Metadata } from "next";
import { requirePlatformAdmin } from "@/lib/auth/session";
import { AdminShell } from "@/components/admin/admin-shell";
import { privateRobots } from "@/config/seo";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: privateRobots };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePlatformAdmin();
  return <AdminShell user={user}>{children}</AdminShell>;
}
