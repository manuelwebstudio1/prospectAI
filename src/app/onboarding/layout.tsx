import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { privateRobots } from "@/config/seo";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: privateRobots };

export default async function OnboardingLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/onboarding");
  if (user.organizationId && user.onboardingCompleted) redirect("/dashboard");
  return children;
}
