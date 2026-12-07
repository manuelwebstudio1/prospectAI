import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/auth/auth-forms";
import { pageMetadata } from "@/config/seo";

export const metadata: Metadata = pageMetadata({
  title: "Reset your ProspectAI password",
  description: "Request a password reset link for your ProspectAI workspace.",
  path: "/forgot-password",
  index: false,
});

export default function ForgotPasswordPage() {
  return <ForgotPasswordForm />;
}
