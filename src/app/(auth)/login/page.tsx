import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/auth-forms";
import { pageMetadata } from "@/config/seo";

export const metadata: Metadata = pageMetadata({
  title: "Log in to ProspectAI",
  description: "Sign in to your ProspectAI workspace to run discovery campaigns, research leads, and generate demo websites.",
  path: "/login",
  index: false,
});

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  const safe = next?.startsWith("/oauth/authorize") ? next : undefined;
  return <LoginForm next={safe} />;
}
