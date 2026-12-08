import { emailLayout, escapeHtml, paragraph } from "@/services/email/layout";

export type EmailContent = {
  subject: string;
  html: string;
  text: string;
};

function branded(input: {
  subject: string;
  preview: string;
  heading: string;
  paragraphs: string[];
  ctaLabel?: string;
  ctaHref?: string;
  extraHtml?: string;
}): EmailContent {
  return {
    subject: input.subject,
    html: emailLayout({
      preview: input.preview,
      heading: input.heading,
      bodyHtml: `${input.paragraphs.map(paragraph).join("")}${input.extraHtml ?? ""}`,
      ctaLabel: input.ctaLabel,
      ctaHref: input.ctaHref,
    }),
    text: [
      input.heading,
      "",
      ...input.paragraphs,
      input.ctaHref ? `${input.ctaLabel ?? "Open"}: ${input.ctaHref}` : "",
    ]
      .filter((line) => line !== "")
      .join("\n"),
  };
}

export function testEmailTemplate(input: { name: string; appUrl: string }): EmailContent {
  return branded({
    subject: "ProspectAI test email",
    preview: "Your Resend connection is working.",
    heading: "Resend is connected",
    paragraphs: [
      `Hi ${input.name},`,
      "This is a test message from ProspectAI. If you can read this, your domain and API key are sending mail correctly.",
    ],
    ctaLabel: "Open ProspectAI",
    ctaHref: input.appUrl,
  });
}

export function welcomeEmailTemplate(input: { name: string; appUrl: string }): EmailContent {
  return branded({
    subject: "Welcome to ProspectAI",
    preview: "Your workspace is ready. You have 7 days free.",
    heading: "Welcome to ProspectAI",
    paragraphs: [
      `Hi ${input.name},`,
      "Your workspace is ready. You have 7 days to find businesses, research them, and generate demo websites.",
      "Nothing is sent to prospects until you choose to follow up.",
    ],
    ctaLabel: "Open your dashboard",
    ctaHref: `${input.appUrl}/dashboard`,
  });
}

export function otpEmailTemplate(input: { name: string; code: string }): EmailContent {
  return branded({
    subject: "Your ProspectAI verification code",
    preview: "Use this code to verify your email.",
    heading: "Verify your email",
    paragraphs: [
      `Hi ${input.name},`,
      "Use this one-time code to verify your email. It expires in 10 minutes. If you did not request it, you can ignore this message.",
    ],
    extraHtml: `<p style="margin:20px 0;font-size:28px;letter-spacing:6px;font-weight:700;color:#1c1917;">${escapeHtml(input.code)}</p>`,
  });
}

export function signupConfirmationEmailTemplate(input: { name: string; confirmUrl: string }): EmailContent {
  return branded({
    subject: "Confirm your ProspectAI email",
    preview: "Confirm your email to open your workspace.",
    heading: "Confirm your email",
    paragraphs: [
      `Hi ${input.name},`,
      "Confirm your email to finish creating your ProspectAI workspace. This link expires in 24 hours.",
      "If you did not create an account, you can ignore this email.",
    ],
    ctaLabel: "Confirm email",
    ctaHref: input.confirmUrl,
  });
}

export function passwordResetEmailTemplate(input: { name: string; resetUrl: string }): EmailContent {
  return branded({
    subject: "Reset your ProspectAI password",
    preview: "Choose a new password for your workspace.",
    heading: "Reset your password",
    paragraphs: [
      `Hi ${input.name},`,
      "We received a request to reset your ProspectAI password. This link expires in 60 minutes.",
      "If you did not ask for a reset, you can ignore this email.",
    ],
    ctaLabel: "Choose a new password",
    ctaHref: input.resetUrl,
  });
}

export function paymentConfirmationEmailTemplate(input: {
  name: string;
  amountLabel: string;
  planName: string;
  appUrl: string;
}): EmailContent {
  return branded({
    subject: "Payment received — ProspectAI",
    preview: `We received your payment for ${input.planName}.`,
    heading: "Payment received",
    paragraphs: [
      `Hi ${input.name},`,
      `We received ${input.amountLabel} for your ${input.planName} plan. Your workspace stays active while we apply the plan.`,
    ],
    ctaLabel: "View billing",
    ctaHref: `${input.appUrl}/dashboard/billing`,
  });
}

export function subscriptionActivatedEmailTemplate(input: {
  name: string;
  planName: string;
  appUrl: string;
}): EmailContent {
  return branded({
    subject: `${input.planName} is now active`,
    preview: "Your paid ProspectAI plan is active.",
    heading: "Your plan is active",
    paragraphs: [
      `Hi ${input.name},`,
      `Your ${input.planName} plan is active and this month’s credits are ready to use.`,
    ],
    ctaLabel: "Open your dashboard",
    ctaHref: `${input.appUrl}/dashboard`,
  });
}

export function trialEndingEmailTemplate(input: { name: string; daysLeft: number; appUrl: string }): EmailContent {
  const when = input.daysLeft <= 1 ? "tomorrow" : `in ${input.daysLeft} days`;
  return branded({
    subject: `Your ProspectAI trial ends ${when}`,
    preview: "Upgrade to keep discovering businesses and generating demos.",
    heading: `Your trial ends ${when}`,
    paragraphs: [
      `Hi ${input.name},`,
      "Your 7-day trial is almost over. Choose a plan so discovery, research, and demo websites keep running. Your workspace data is kept either way.",
    ],
    ctaLabel: "Choose a plan",
    ctaHref: `${input.appUrl}/dashboard/billing`,
  });
}

export function trialExpiryEmailTemplate(input: { name: string; appUrl: string }): EmailContent {
  return branded({
    subject: "Your ProspectAI trial has ended",
    preview: "Upgrade to keep discovering businesses and generating demos.",
    heading: "Your free trial has ended",
    paragraphs: [
      `Hi ${input.name},`,
      "Your 7-day trial has ended. Your workspace data is kept. Choose a plan to keep discovering businesses, researching leads, and generating demo websites.",
    ],
    ctaLabel: "Choose a plan",
    ctaHref: `${input.appUrl}/dashboard/billing`,
  });
}

export function subscriptionExpiryEmailTemplate(input: { name: string; appUrl: string }): EmailContent {
  return branded({
    subject: "Your ProspectAI subscription has expired",
    preview: "Renew to restore discovery, research, and demo generation.",
    heading: "Your subscription has expired",
    paragraphs: [
      `Hi ${input.name},`,
      "Your paid period has ended. Existing leads and demos stay in your workspace. Renew to restore discovery, research, and website generation.",
    ],
    ctaLabel: "Renew your plan",
    ctaHref: `${input.appUrl}/dashboard/billing`,
  });
}
