import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { AgentWorkspace } from "@/components/agent/agent-workspace";

export const metadata: Metadata = { title: "AI Agent" };
export const dynamic = "force-dynamic";

export default async function AgentPage() {
  const user = await getCurrentUser();
  if (!user?.organizationId) redirect("/login");
  return <AgentWorkspace />;
}
