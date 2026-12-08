import { env } from "@/lib/env";
import {
  otpEmailTemplate,
  passwordResetEmailTemplate,
  signupConfirmationEmailTemplate,
  paymentConfirmationEmailTemplate,
  subscriptionActivatedEmailTemplate,
  subscriptionExpiryEmailTemplate,
  testEmailTemplate,
  trialEndingEmailTemplate,
  trialExpiryEmailTemplate,
  welcomeEmailTemplate,
  type EmailContent,
} from "@/services/email/templates";

export type EmailKind =
  | "test"
  | "welcome"
  | "otp"
  | "signup_confirmation"
  | "password_reset"
  | "payment_confirmation"
  | "subscription_activation"
  | "trial_ending"
  | "trial_expiry"
  | "subscription_expiry";

export type SendEmailResult = { ok: true; id: string | null } | { ok: false; error: string };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isEmailConfigured() {
  return Boolean(env.resendKey);
}

export function emailFromAddress() {
  return env.resendFrom;
}

function logDelivery(entry: {
  kind: EmailKind;
  to: string;
  subject: string;
  ok: boolean;
  id?: string | null;
  error?: string;
}) {
  const line = JSON.stringify({
    source: "prospectai.email",
    kind: entry.kind,
    to: entry.to,
    subject: entry.subject,
    ok: entry.ok,
    id: entry.id ?? null,
    error: entry.error ?? null,
    at: new Date().toISOString(),
  });
  if (entry.ok) {
    console.info(line);
    return;
  }
  console.error(line);
}

async function deliver(kind: EmailKind, to: string, content: EmailContent): Promise<SendEmailResult> {
  const recipient = to.trim().toLowerCase();
  if (!EMAIL_PATTERN.test(recipient)) {
    const result = { ok: false as const, error: "That email address is not valid." };
    logDelivery({ kind, to: recipient, subject: content.subject, ok: false, error: result.error });
    return result;
  }

  if (!env.resendKey) {
    const result = { ok: false as const, error: "Resend is not configured. Add RESEND_API_KEY." };
    logDelivery({ kind, to: recipient, subject: content.subject, ok: false, error: result.error });
    return result;
  }

  try {
    const { Resend } = await import("resend");
    const resend = new Resend(env.resendKey);
    const { data, error } = await resend.emails.send({
      from: env.resendFrom,
      to: recipient,
      subject: content.subject,
      html: content.html,
      text: content.text,
    });
    if (error) {
      const result = { ok: false as const, error: error.message };
      logDelivery({ kind, to: recipient, subject: content.subject, ok: false, error: result.error });
      return result;
    }
    logDelivery({ kind, to: recipient, subject: content.subject, ok: true, id: data?.id ?? null });
    return { ok: true, id: data?.id ?? null };
  } catch (error) {
    const result = {
      ok: false as const,
      error: error instanceof Error ? error.message : "Email could not be sent.",
    };
    logDelivery({ kind, to: recipient, subject: content.subject, ok: false, error: result.error });
    return result;
  }
}

export async function sendTestEmail(input: { to: string; name: string }) {
  return deliver("test", input.to, testEmailTemplate({ name: input.name, appUrl: env.appUrl }));
}

export async function sendWelcomeEmail(input: { to: string; name: string }) {
  return deliver("welcome", input.to, welcomeEmailTemplate({ name: input.name, appUrl: env.appUrl }));
}

export async function sendOtpEmail(input: { to: string; name: string; code: string }) {
  return deliver("otp", input.to, otpEmailTemplate(input));
}

export async function sendSignupConfirmationEmail(input: { to: string; name: string; confirmUrl: string }) {
  return deliver("signup_confirmation", input.to, signupConfirmationEmailTemplate(input));
}

export async function sendPasswordResetEmail(input: { to: string; name: string; resetUrl: string }) {
  return deliver("password_reset", input.to, passwordResetEmailTemplate(input));
}

export async function sendPaymentConfirmationEmail(input: {
  to: string;
  name: string;
  amountLabel: string;
  planName: string;
}) {
  return deliver(
    "payment_confirmation",
    input.to,
    paymentConfirmationEmailTemplate({ ...input, appUrl: env.appUrl }),
  );
}

export async function sendSubscriptionActivatedEmail(input: { to: string; name: string; planName: string }) {
  return deliver(
    "subscription_activation",
    input.to,
    subscriptionActivatedEmailTemplate({ ...input, appUrl: env.appUrl }),
  );
}

export async function sendTrialEndingEmail(input: { to: string; name: string; daysLeft: number }) {
  return deliver(
    "trial_ending",
    input.to,
    trialEndingEmailTemplate({ ...input, appUrl: env.appUrl }),
  );
}

export async function sendTrialExpiryEmail(input: { to: string; name: string }) {
  return deliver("trial_expiry", input.to, trialExpiryEmailTemplate({ name: input.name, appUrl: env.appUrl }));
}

export async function sendSubscriptionExpiryEmail(input: { to: string; name: string }) {
  return deliver(
    "subscription_expiry",
    input.to,
    subscriptionExpiryEmailTemplate({ name: input.name, appUrl: env.appUrl }),
  );
}
