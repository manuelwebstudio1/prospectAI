import type { Metadata } from "next";
import { RegisterForm } from "@/components/auth/auth-forms";
import { pageMetadata } from "@/config/seo";

export const metadata: Metadata = pageMetadata({
  title: "Create a ProspectAI Workspace",
  description:
    "Create a ProspectAI workspace and start a 7-day trial. Discover businesses without websites and generate unofficial demo sites for client acquisition.",
  path: "/register",
});

export default function RegisterPage() {
  return <RegisterForm />;
}
