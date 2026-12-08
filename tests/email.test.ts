import { describe, expect, it } from "vitest";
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
} from "@/services/email/templates";

describe("ProspectAI email templates", () => {
  it("brands the test email without leaking setup jargon", () => {
    const email = testEmailTemplate({ name: "Kofi", appUrl: "https://prospectai.live" });
    expect(email.subject).toBe("ProspectAI test email");
    expect(email.html).toContain("ProspectAI");
    expect(email.html).toContain("#e85a2a");
    expect(email.html).toContain("Hi Kofi");
    expect(email.text).toContain("test message from ProspectAI");
  });

  it("covers the reusable product templates", () => {
    expect(welcomeEmailTemplate({ name: "Ama", appUrl: "https://prospectai.live" }).subject).toMatch(/Welcome/);
    expect(otpEmailTemplate({ name: "Ama", code: "482911" }).html).toContain("482911");
    expect(passwordResetEmailTemplate({ name: "Ama", resetUrl: "https://prospectai.live/reset" }).html).toContain(
      "/reset",
    );
    expect(
      signupConfirmationEmailTemplate({ name: "Ama", confirmUrl: "https://prospectai.live/auth/confirm" }).html,
    ).toContain("/auth/confirm");
    expect(signupConfirmationEmailTemplate({ name: "Ama", confirmUrl: "https://prospectai.live/auth/confirm" }).subject).toMatch(
      /Confirm/,
    );
    expect(
      paymentConfirmationEmailTemplate({
        name: "Ama",
        amountLabel: "GH₵150",
        planName: "Professional",
        appUrl: "https://prospectai.live",
      }).text,
    ).toContain("GH₵150");
    expect(
      subscriptionActivatedEmailTemplate({ name: "Ama", planName: "Starter", appUrl: "https://prospectai.live" })
        .subject,
    ).toContain("Starter");
    expect(trialEndingEmailTemplate({ name: "Ama", daysLeft: 3, appUrl: "https://prospectai.live" }).subject).toMatch(
      /trial/i,
    );
    expect(trialExpiryEmailTemplate({ name: "Ama", appUrl: "https://prospectai.live" }).subject).toMatch(/trial/i);
    expect(subscriptionExpiryEmailTemplate({ name: "Ama", appUrl: "https://prospectai.live" }).subject).toMatch(
      /expired/i,
    );
  });
});
