import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServiceClient, createSupabaseServerClient } from "@/lib/supabase/server";
import { mutateLocalWorkspace, readLocalWorkspace } from "@/lib/dev/local-workspace";
import {
  sendPaymentConfirmationEmail,
  sendSubscriptionActivatedEmail,
  sendSubscriptionExpiryEmail,
  sendTrialEndingEmail,
  sendTrialExpiryEmail,
  sendWelcomeEmail,
} from "@/services/email/send";
import type { NotificationRecord } from "@/services/workspace/types";

export type BillingNoticeType =
  | "trial_started"
  | "trial_ending_3d"
  | "trial_ending_1d"
  | "trial_expired"
  | "usage_75"
  | "usage_90"
  | "usage_100"
  | "payment_successful"
  | "subscription_activated"
  | "subscription_expired";

const COPY: Record<BillingNoticeType, { title: string; body: string; href: string }> = {
  trial_started: {
    title: "Your 7-day free trial has started",
    body: "Prospect, research, and generate demos during the trial. Upgrade any time from Billing.",
    href: "/dashboard/billing",
  },
  trial_ending_3d: {
    title: "Trial ending in 3 days",
    body: "Choose a paid plan so discovery and website generation keep running after the trial.",
    href: "/dashboard/billing",
  },
  trial_ending_1d: {
    title: "Trial ends tomorrow",
    body: "Your workspace data stays, but restricted AI operations pause when the trial expires.",
    href: "/dashboard/billing",
  },
  trial_expired: {
    title: "Your free trial has ended",
    body: "Upgrade to keep running prospecting, research, and website generation.",
    href: "/dashboard/billing",
  },
  usage_75: {
    title: "You have used 75% of this month’s credits",
    body: "Usage is high. Review remaining credits and consider upgrading if you need more capacity.",
    href: "/dashboard/billing",
  },
  usage_90: {
    title: "Urgent: 90% of monthly credits used",
    body: "Restricted operations will pause at 100%. Upgrade or wait for the next period.",
    href: "/dashboard/billing",
  },
  usage_100: {
    title: "Monthly usage limit reached",
    body: "Additional prospecting, research, and demo generation are blocked until you upgrade or the period resets.",
    href: "/dashboard/billing",
  },
  payment_successful: {
    title: "Payment received",
    body: "Moolre confirmed your payment. Your plan is being activated.",
    href: "/dashboard/billing",
  },
  subscription_activated: {
    title: "Subscription activated",
    body: "Your paid ProspectAI plan is active and monthly credits have been applied.",
    href: "/dashboard/billing",
  },
  subscription_expired: {
    title: "Subscription expired",
    body: "Your paid period ended. Renew from Billing to restore restricted operations.",
    href: "/dashboard/billing",
  },
};

async function billingClient() {
  return (await createSupabaseServiceClient()) ?? (await createSupabaseServerClient());
}

async function workspaceMembers(
  organizationId: string,
): Promise<Array<{ id: string; email: string | null; fullName: string }>> {
  if (!isSupabaseConfigured()) {
    return [{ id: "local", email: null, fullName: "there" }];
  }
  const supabase = await billingClient();
  const { data } = (await supabase
    ?.from("profiles")
    .select("id, email, full_name")
    .eq("organization_id", organizationId)) ?? { data: [] };
  return (data ?? []).map((row) => ({
    id: String(row.id),
    email: (row.email as string | null) ?? null,
    fullName: (row.full_name as string | null)?.trim() || "there",
  }));
}

async function sendProductEmail(
  input: {
    type: BillingNoticeType;
    planName?: string;
    amountLabel?: string;
    daysLeft?: number;
  },
  to: string,
  name: string,
) {
  try {
    if (input.type === "trial_started") {
      await sendWelcomeEmail({ to, name });
      return;
    }
    if (input.type === "trial_ending_3d") {
      await sendTrialEndingEmail({ to, name, daysLeft: input.daysLeft ?? 3 });
      return;
    }
    if (input.type === "trial_ending_1d") {
      await sendTrialEndingEmail({ to, name, daysLeft: input.daysLeft ?? 1 });
      return;
    }
    if (input.type === "trial_expired") {
      await sendTrialExpiryEmail({ to, name });
      return;
    }
    if (input.type === "payment_successful") {
      await sendPaymentConfirmationEmail({
        to,
        name,
        amountLabel: input.amountLabel ?? "your payment",
        planName: input.planName ?? "ProspectAI",
      });
      return;
    }
    if (input.type === "subscription_activated") {
      await sendSubscriptionActivatedEmail({ to, name, planName: input.planName ?? "ProspectAI" });
      return;
    }
    if (input.type === "subscription_expired") {
      await sendSubscriptionExpiryEmail({ to, name });
    }
  } catch {
    /* in-app notice still recorded */
  }
}

export async function notifyOnce(input: {
  organizationId: string;
  type: BillingNoticeType;
  dedupeKey: string;
  email?: string | null;
  extraBody?: string;
  planName?: string;
  amountLabel?: string;
  daysLeft?: number;
}): Promise<{ created: number }> {
  const copy = COPY[input.type];
  const body = input.extraBody ? `${copy.body} ${input.extraBody}` : copy.body;
  const members = await workspaceMembers(input.organizationId);
  const now = new Date().toISOString();

  if (!isSupabaseConfigured()) {
    const created = await mutateLocalWorkspace((workspace) => {
      workspace.notifications ??= [];
      if (workspace.notifications.some((item) => item.type === input.type && item.dedupe_key === input.dedupeKey)) {
        return 0;
      }
      workspace.notifications.unshift({
        id: crypto.randomUUID(),
        organization_id: input.organizationId,
        user_id: members[0]?.id ?? "local",
        type: input.type,
        title: copy.title,
        body,
        href: copy.href,
        read_at: null,
        dedupe_key: input.dedupeKey,
        created_at: now,
      });
      return 1;
    });
    if (created && input.email) {
      await sendProductEmail(input, input.email, "there");
    }
    return { created };
  }

  const supabase = await billingClient();
  if (!supabase) return { created: 0 };

  let created = 0;
  for (const member of members) {
    const { error } = await supabase.from("notifications").insert({
      organization_id: input.organizationId,
      user_id: member.id,
      type: input.type,
      title: copy.title,
      body,
      href: copy.href,
      dedupe_key: input.dedupeKey,
    });
    if (error?.code === "23505") continue;
    if (error) throw new Error(error.message);
    created += 1;
    if (member.email) await sendProductEmail(input, member.email, member.fullName);
  }
  return { created };
}

export async function listUserNotifications(userId: string, limit = 20): Promise<NotificationRecord[]> {
  if (!isSupabaseConfigured()) {
    const workspace = await readLocalWorkspace();
    return (workspace.notifications ?? []).slice(0, limit);
  }
  const supabase = await createSupabaseServerClient();
  const { data } = (await supabase
    ?.from("notifications")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit)) ?? { data: [] };
  return (data ?? []) as NotificationRecord[];
}

export async function markNotificationRead(userId: string, id: string) {
  const now = new Date().toISOString();
  if (!isSupabaseConfigured()) {
    await mutateLocalWorkspace((workspace) => {
      const item = (workspace.notifications ?? []).find((row) => row.id === id);
      if (item) item.read_at = now;
    });
    return;
  }
  const supabase = await createSupabaseServerClient();
  await supabase?.from("notifications").update({ read_at: now }).eq("id", id).eq("user_id", userId);
}
