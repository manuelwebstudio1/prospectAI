"use server";

import { redirect } from "next/navigation";
import { CANONICAL_SITE_URL } from "@/config/seo";
import { allowDevAuthFallback, env, isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient, createSupabaseServiceClient } from "@/lib/supabase/server";
import { forgotPasswordSchema, loginSchema, registerSchema } from "@/lib/validation/auth";
import { DEV_USER, setDevSession } from "@/lib/auth/dev-session";
import { applyPlatformRole, isPlatformAdmin } from "@/lib/auth/roles";
import { ensureCustomerWorkspace } from "@/services/workspace/provision";
import { ensureWorkspaceTrial } from "@/services/billing/grant-trial";
import { AUTH_WINDOW_MS, HOUR_MS, rateLimit } from "@/lib/security/rate-limit";
import { clientIp } from "@/lib/security/request";

export type ActionState = { error?: string; success?: string } | null;

const GENERIC_LOGIN = "Invalid email or password.";
const RESET_NOTICE = "If an account exists, a reset link is on its way.";
const RATE_LIMIT_NOTICE = "Too many attempts. Wait a few minutes and try again.";

function authOrigin() {
  const url = env.appUrl.replace(/\/$/, "");
  try {
    const host = new URL(url).hostname.toLowerCase();
    if (host === "localhost" || host === "127.0.0.1" || host === "www.prospectai.live") {
      return CANONICAL_SITE_URL;
    }
  } catch {
    return CANONICAL_SITE_URL;
  }
  return url;
}

function alreadyRegistered(message: string) {
  const lower = message.toLowerCase();
  return lower.includes("already") || lower.includes("registered") || lower.includes("exists");
}

function confirmUrlFromLink(
  origin: string,
  properties?: { hashed_token?: string; verification_type?: string; action_link?: string } | null,
) {
  const hashedToken = properties?.hashed_token;
  const verificationType = properties?.verification_type || "signup";
  if (hashedToken) {
    return `${origin}/auth/confirm?token_hash=${encodeURIComponent(hashedToken)}&type=${encodeURIComponent(verificationType)}`;
  }
  return properties?.action_link ?? null;
}

async function findAuthUserByEmail(admin: NonNullable<Awaited<ReturnType<typeof createSupabaseServiceClient>>>, email: string) {
  const normalized = email.trim().toLowerCase();
  const { data: profile } = await admin.from("profiles").select("id").ilike("email", normalized).maybeSingle();
  if (profile?.id) {
    const { data } = await admin.auth.admin.getUserById(profile.id);
    if (data.user) return data.user;
  }
  const { data } = await admin.auth.admin.listUsers({ perPage: 200 });
  return data.users.find((user) => user.email?.toLowerCase() === normalized) ?? null;
}

function publicLoginError(message: string) {
  const lower = message.toLowerCase();
  if (lower.includes("confirm") || lower.includes("not verified")) {
    return "Confirm your email before signing in. Check your inbox for the link.";
  }
  if (lower.includes("rate") || lower.includes("too many")) return RATE_LIMIT_NOTICE;
  return GENERIC_LOGIN;
}

function safeOAuthNext(raw: unknown) {
  const value = String(raw ?? "");
  if (!value.startsWith("/oauth/authorize")) return null;
  if (value.includes("://") || value.startsWith("//")) return null;
  return value;
}

async function sendProspectAiSignupConfirmation(input: {
  email: string;
  password: string;
  fullName: string;
  companyName?: string;
  origin: string;
}): Promise<"sent" | "exists" | "unavailable" | "send_failed"> {
  const { isEmailConfigured, sendSignupConfirmationEmail } = await import("@/services/email/send");
  if (!isEmailConfigured()) return "unavailable";

  const admin = await createSupabaseServiceClient();
  if (!admin) return "unavailable";

  const signup = await admin.auth.admin.generateLink({
    type: "signup",
    email: input.email,
    password: input.password,
    options: {
      data: {
        full_name: input.fullName,
        company_name: input.companyName ?? "",
      },
      redirectTo: `${input.origin}/dashboard`,
    },
  });

  let properties = signup.data.properties;
  if (signup.error) {
    if (!alreadyRegistered(signup.error.message)) {
      console.error("[auth] signup link failed", signup.error.message);
      return "unavailable";
    }

    const existing = await findAuthUserByEmail(admin, input.email);
    if (existing?.email_confirmed_at) return "exists";

    const retry = await admin.auth.admin.generateLink({
      type: "magiclink",
      email: input.email,
      options: { redirectTo: `${input.origin}/dashboard` },
    });
    if (retry.error) {
      console.error("[auth] confirmation resend failed", retry.error.message);
      return "exists";
    }
    properties = retry.data.properties;
  }

  const confirmUrl = confirmUrlFromLink(input.origin, properties);
  if (!confirmUrl) return "send_failed";

  const sent = await sendSignupConfirmationEmail({
    to: input.email,
    name: input.fullName,
    confirmUrl,
  });
  return sent.ok ? "sent" : "send_failed";
}

async function enforceAuthRateLimit(kind: string, extraKey?: string): Promise<ActionState> {
  const ip = await clientIp();
  const ipLimit = rateLimit(`auth:${kind}:ip:${ip}`, kind === "login" ? 8 : 5, kind === "login" ? AUTH_WINDOW_MS : HOUR_MS);
  if (!ipLimit.ok) return { error: RATE_LIMIT_NOTICE };
  if (extraKey) {
    const perAccount = rateLimit(
      `auth:${kind}:id:${extraKey.toLowerCase()}`,
      kind === "login" ? 5 : 3,
      kind === "login" ? AUTH_WINDOW_MS : HOUR_MS,
    );
    if (!perAccount.ok) return { error: RATE_LIMIT_NOTICE };
  }
  return null;
}

export async function loginAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? GENERIC_LOGIN };
  }

  const limited = await enforceAuthRateLimit("login", parsed.data.email);
  if (limited) return limited;

  if (!isSupabaseConfigured()) {
    if (!allowDevAuthFallback()) {
      return { error: "Authentication is not configured." };
    }
    const role = applyPlatformRole("user", parsed.data.email, { emailVerified: false });
    const session = {
      ...DEV_USER,
      email: parsed.data.email,
      fullName: parsed.data.email.split("@")[0].replace(/\./g, " "),
      platformRole: role,
    };
    await setDevSession(session);
    if (session.organizationId) {
      await ensureWorkspaceTrial({
        organizationId: session.organizationId,
        userId: session.id,
        email: session.email,
      });
    }
    redirect(safeOAuthNext(formData.get("next")) ?? (isPlatformAdmin({ platformRole: role }) ? "/admin" : "/dashboard"));
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { error: "Authentication is not configured." };

  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { error: publicLoginError(error.message) };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: GENERIC_LOGIN };
  if (!user.email_confirmed_at) {
    await supabase.auth.signOut();
    return { error: "Confirm your email before signing in. Check your inbox for the link." };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("platform_role, email, full_name, onboarding_completed, organization_id")
    .eq("id", user.id)
    .maybeSingle();
  const role = applyPlatformRole(profile?.platform_role, profile?.email ?? parsed.data.email, {
    emailVerified: Boolean(user.email_confirmed_at),
  });
  const oauthNext = safeOAuthNext(formData.get("next"));
  if (oauthNext) redirect(oauthNext);
  if (isPlatformAdmin({ platformRole: role })) redirect("/admin");

  const provisioned = await ensureCustomerWorkspace({
    userId: user.id,
    email: profile?.email ?? user.email,
    fullName:
      profile?.full_name ||
      (user.user_metadata?.full_name as string | undefined) ||
      parsed.data.email.split("@")[0],
  });
  if (provisioned.error) return { error: provisioned.error };
  redirect("/dashboard");
}

export async function registerAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = registerSchema.safeParse({
    fullName: formData.get("fullName"),
    companyName: String(formData.get("companyName") ?? "").trim() || undefined,
    email: formData.get("email"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the form and try again." };
  }

  const limited = await enforceAuthRateLimit("register", parsed.data.email);
  if (limited) return limited;

  if (!isSupabaseConfigured()) {
    if (!allowDevAuthFallback()) {
      return { error: "Authentication is not configured." };
    }
    const session = {
      ...DEV_USER,
      email: parsed.data.email,
      fullName: parsed.data.fullName,
      organizationName: parsed.data.companyName?.trim() || `${parsed.data.fullName.split(" ")[0]}'s workspace`,
      onboardingCompleted: true,
    };
    await setDevSession(session);
    if (session.organizationId) {
      await ensureWorkspaceTrial({
        organizationId: session.organizationId,
        userId: session.id,
        email: session.email,
      });
    }
    redirect("/dashboard");
  }

  const origin = authOrigin();
  const confirmation = await sendProspectAiSignupConfirmation({
    email: parsed.data.email,
    password: parsed.data.password,
    fullName: parsed.data.fullName,
    companyName: parsed.data.companyName,
    origin,
  });
  if (confirmation === "sent") {
    return {
      success: "Check your email to confirm your account, then log in to open your workspace.",
    };
  }
  if (confirmation === "exists") {
    return {
      success: "This email already has an account. Log in instead.",
    };
  }
  if (confirmation === "send_failed") {
    return { error: "Your account was created, but the confirmation email could not be sent. Try again in a few minutes." };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { error: "Authentication is not configured." };

  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: {
        full_name: parsed.data.fullName,
        company_name: parsed.data.companyName ?? "",
      },
      emailRedirectTo: `${origin}/auth/confirm`,
    },
  });
  if (error) {
    const lower = error.message.toLowerCase();
    if (lower.includes("already") || lower.includes("registered")) {
      return { success: "If this email is new, we sent a confirmation link. Otherwise log in." };
    }
    return { error: error.message };
  }

  if (!data.session) {
    return {
      success: "Check your email to confirm your account, then log in to open your workspace.",
    };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Account created, but the session did not start. Please log in." };

  const provisioned = await ensureCustomerWorkspace({
    userId: user.id,
    email: user.email,
    fullName: parsed.data.fullName,
    companyName: parsed.data.companyName,
  });
  if (provisioned.error) return { error: provisioned.error };

  redirect("/dashboard");
}

export async function forgotPasswordAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = forgotPasswordSchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  const limited = await enforceAuthRateLimit("reset", parsed.data.email);
  if (limited) return limited;

  if (!isSupabaseConfigured()) {
    return {
      success: allowDevAuthFallback()
        ? "Development mode: password reset requires Supabase Auth. Add NEXT_PUBLIC_SUPABASE_URL to enable email recovery."
        : RESET_NOTICE,
    };
  }

  const origin = authOrigin();
  try {
    const admin = await createSupabaseServiceClient();
    if (admin) {
      const { data } = await admin.auth.admin.generateLink({
        type: "recovery",
        email: parsed.data.email,
        options: { redirectTo: `${origin}/login` },
      });
      const resetUrl = data?.properties?.action_link;
      if (resetUrl) {
        const { data: profile } = await admin
          .from("profiles")
          .select("full_name")
          .eq("email", parsed.data.email)
          .maybeSingle();
        const { sendPasswordResetEmail } = await import("@/services/email/send");
        await sendPasswordResetEmail({
          to: parsed.data.email,
          name: profile?.full_name?.trim() || parsed.data.email.split("@")[0] || "there",
          resetUrl,
        });
      }
      return { success: RESET_NOTICE };
    }

    const supabase = await createSupabaseServerClient();
    if (!supabase) return { success: RESET_NOTICE };
    await supabase.auth.resetPasswordForEmail(parsed.data.email, {
      redirectTo: `${origin}/login`,
    });
  } catch (error) {
    console.error("[auth] password reset failed", error instanceof Error ? error.message : "unknown");
  }

  return { success: RESET_NOTICE };
}

export async function completeOnboardingAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const payload = {
    fullName: String(formData.get("fullName") ?? ""),
    companyName: String(formData.get("companyName") ?? ""),
    country: String(formData.get("country") ?? ""),
    businessType: String(formData.get("businessType") ?? ""),
    primaryIndustry: String(formData.get("primaryIndustry") ?? ""),
    intendedUse: String(formData.get("intendedUse") ?? ""),
  };

  if (payload.fullName.length < 2 || payload.companyName.length < 2) {
    return { error: "Name and company are required." };
  }

  if (!isSupabaseConfigured()) {
    if (!allowDevAuthFallback()) {
      return { error: "Authentication is not configured." };
    }
    const session = {
      ...DEV_USER,
      fullName: payload.fullName,
      organizationName: payload.companyName,
      onboardingCompleted: true,
    };
    await setDevSession(session);
    if (session.organizationId) {
      await ensureWorkspaceTrial({
        organizationId: session.organizationId,
        userId: session.id,
        email: session.email,
      });
    }
    redirect("/dashboard");
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { error: "Database is not configured." };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "You need to be signed in." };

  const provisioned = await ensureCustomerWorkspace({
    userId: user.id,
    email: user.email,
    ...payload,
  });
  if (provisioned.error) return { error: provisioned.error };

  redirect("/dashboard");
}
