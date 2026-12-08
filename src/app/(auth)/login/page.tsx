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
  searchParams: Promise<{ next?: string; confirmed?: string; error?: string }>;
}) {
  const { next, confirmed, error } = await searchParams;
  const safe = next?.startsWith("/oauth/authorize") ? next : undefined;
  const notice =
    confirmed === "1"
      ? "Email confirmed. Log in to open your workspace."
      : error === "confirm"
        ? "That confirmation link is invalid or has expired. Try registering again or log in."
        : undefined;
  return <LoginForm next={safe} notice={notice} errorNotice={error === "confirm"} />;
}
