import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServiceClient, createSupabaseServerClient } from "@/lib/supabase/server";
import { mutateLocalWorkspace, readLocalWorkspace } from "@/lib/dev/local-workspace";
import { getPlan, type PlanSlug } from "@/config/plans";
import { addDaysIso } from "@/services/billing/entitlement";
import { notifyOnce } from "@/services/billing/notifications";
import { activatePaidPlan, listPayments } from "@/services/workspace/billing-store";
import { listCreditBalances } from "@/services/workspace/billing-store";
import type { LocalSubscriptionRecord, PaymentRecord } from "@/services/workspace/types";

async function billingClient() {
  return (await createSupabaseServiceClient()) ?? (await createSupabaseServerClient());
}

export type AdminSubscriptionRow = {
  organization_id: string;
  organization_name: string;
  plan_slug: string;
  status: string;
  billing_interval: string;
  trial_starts_at: string | null;
  trial_ends_at: string | null;
  current_period_end: string | null;
  creditsUsed: number;
  creditsTotal: number;
  creditsRemaining: number;
  usagePercent: number;
};

export async function listAdminSubscriptionRows(): Promise<AdminSubscriptionRow[]> {
  if (!isSupabaseConfigured()) {
    const workspace = await readLocalWorkspace();
    if (!workspace.subscription) return [];
    const credits = await listCreditBalances(workspace.subscription.organization_id);
    let used = 0;
    let total = 0;
    for (const bucket of Object.values(credits)) {
      if (bucket.allocated < 0) continue;
      total += bucket.allocated;
      used += Math.max(0, bucket.allocated - Math.max(0, bucket.remaining));
    }
    return [
      {
        organization_id: workspace.subscription.organization_id,
        organization_name: "My Workspace",
        plan_slug: workspace.subscription.plan_slug,
        status: workspace.subscription.status,
        billing_interval: workspace.subscription.billing_interval,
        trial_starts_at: workspace.subscription.trial_starts_at,
        trial_ends_at: workspace.subscription.trial_ends_at,
        current_period_end: workspace.subscription.current_period_end,
        creditsUsed: used,
        creditsTotal: total,
        creditsRemaining: Math.max(0, total - used),
        usagePercent: total ? Math.round((used / total) * 100) : 0,
      },
    ];
  }

  const supabase = await billingClient();
  const { data } = (await supabase
    ?.from("subscriptions")
    .select(
      "organization_id, status, billing_interval, trial_starts_at, trial_ends_at, current_period_end, organizations(name), subscription_plans(slug)",
    )
    .order("updated_at", { ascending: false })
    .limit(300)) ?? { data: [] };

  const rows: AdminSubscriptionRow[] = [];
  for (const row of data ?? []) {
    const org = Array.isArray(row.organizations) ? row.organizations[0] : row.organizations;
    const plan = Array.isArray(row.subscription_plans) ? row.subscription_plans[0] : row.subscription_plans;
    const credits = await listCreditBalances(row.organization_id);
    let used = 0;
    let total = 0;
    for (const bucket of Object.values(credits)) {
      if (bucket.allocated < 0) continue;
      total += bucket.allocated;
      used += Math.max(0, bucket.allocated - Math.max(0, bucket.remaining));
    }
    rows.push({
      organization_id: row.organization_id,
      organization_name: org?.name ?? "Workspace",
      plan_slug: plan?.slug ?? "starter",
      status: row.status,
      billing_interval: row.billing_interval,
      trial_starts_at: row.trial_starts_at,
      trial_ends_at: row.trial_ends_at,
      current_period_end: row.current_period_end,
      creditsUsed: used,
      creditsTotal: total,
      creditsRemaining: Math.max(0, total - used),
      usagePercent: total ? Math.round((used / total) * 100) : 0,
    });
  }
  return rows;
}

export async function listAdminPayments(limit = 80): Promise<(PaymentRecord & { organization_name?: string })[]> {
  if (!isSupabaseConfigured()) {
    const workspace = await readLocalWorkspace();
    return (workspace.payments ?? []).slice(0, limit);
  }
  const supabase = await billingClient();
  const { data } = (await supabase
    ?.from("payment_transactions")
    .select("*, organizations(name)")
    .order("created_at", { ascending: false })
    .limit(limit)) ?? { data: [] };
  return (data ?? []).map((row) => {
    const org = Array.isArray(row.organizations) ? row.organizations[0] : row.organizations;
    return {
      id: String(row.id),
      organization_id: String(row.organization_id),
      organization_name: org?.name ?? "Workspace",
      provider: "moolre" as const,
      external_ref: String(row.external_ref ?? ""),
      provider_reference: (row.provider_reference as string | null) ?? null,
      amount: Number(row.amount),
      currency: "GHS" as const,
      status: row.status,
      plan_slug: String(row.plan_slug ?? "starter"),
      billing_interval: row.billing_interval ?? "monthly",
      checkout_url: row.checkout_url ?? null,
      failure_reason: null,
      raw: (row.raw ?? {}) as Record<string, unknown>,
      created_at: String(row.created_at),
      updated_at: String(row.updated_at ?? row.created_at),
    };
  });
}

export async function adminSuspendSubscription(organizationId: string) {
  const now = new Date().toISOString();
  if (!isSupabaseConfigured()) {
    await mutateLocalWorkspace((workspace) => {
      if (workspace.subscription?.organization_id === organizationId) {
        workspace.subscription.status = "paused";
        workspace.subscription.updated_at = now;
      }
    });
    return;
  }
  const supabase = await billingClient();
  if (!supabase) throw new Error("Database is not configured.");
  const { error } = await supabase
    .from("subscriptions")
    .update({ status: "paused", updated_at: now })
    .eq("organization_id", organizationId);
  if (error) throw new Error(error.message);
}

function restoredStatus(row: {
  trial_ends_at: string | null;
  current_period_end: string | null;
  trial_starts_at?: string | null;
}) {
  const now = new Date();
  if (row.trial_ends_at && new Date(row.trial_ends_at) > now && !row.current_period_end) {
    return "trialing" as const;
  }
  if (row.trial_ends_at && new Date(row.trial_ends_at) > now && row.trial_starts_at) {
    const paidEnd = row.current_period_end ? new Date(row.current_period_end) : null;
    if (!paidEnd || paidEnd.getTime() === new Date(row.trial_ends_at).getTime()) return "trialing" as const;
  }
  const end = row.current_period_end ?? row.trial_ends_at;
  return end && new Date(end) > now ? ("active" as const) : ("expired" as const);
}

export async function adminRestoreSubscription(organizationId: string) {
  const now = new Date();
  if (!isSupabaseConfigured()) {
    await mutateLocalWorkspace((workspace) => {
      if (!workspace.subscription || workspace.subscription.organization_id !== organizationId) return;
      workspace.subscription.status = restoredStatus(workspace.subscription);
      workspace.subscription.updated_at = now.toISOString();
    });
    return;
  }
  const supabase = await billingClient();
  if (!supabase) throw new Error("Database is not configured.");
  const { data } = await supabase
    .from("subscriptions")
    .select("current_period_end, trial_ends_at, trial_starts_at")
    .eq("organization_id", organizationId)
    .maybeSingle();
  const status = restoredStatus({
    trial_ends_at: data?.trial_ends_at ?? null,
    current_period_end: data?.current_period_end ?? null,
    trial_starts_at: data?.trial_starts_at ?? null,
  });
  const { error } = await supabase
    .from("subscriptions")
    .update({ status, updated_at: now.toISOString() })
    .eq("organization_id", organizationId);
  if (error) throw new Error(error.message);
}

export async function adminActivateOrExtend(input: {
  organizationId: string;
  planSlug: PlanSlug;
  days: number;
  interval?: "monthly" | "annual";
}) {
  const days = Math.max(1, Math.min(input.days, 366));
  const now = new Date();
  const end = addDaysIso(now, days);
  if (!isSupabaseConfigured()) {
    await mutateLocalWorkspace((workspace) => {
      const credits = getPlan(input.planSlug);
      workspace.subscription = {
        organization_id: input.organizationId,
        plan_slug: input.planSlug,
        status: "active",
        billing_interval: input.interval ?? "monthly",
        current_period_start: now.toISOString(),
        current_period_end: end,
        trial_starts_at: workspace.subscription?.trial_starts_at ?? null,
        trial_ends_at: workspace.subscription?.trial_ends_at ?? null,
        last_external_ref: workspace.subscription?.last_external_ref ?? "admin",
        updated_at: now.toISOString(),
      };
      workspace.credits = {
        discovery: { remaining: credits.discoveryCredits, allocated: credits.discoveryCredits },
        research: { remaining: credits.researchCredits, allocated: credits.researchCredits },
        website_generation: { remaining: credits.websiteCredits, allocated: credits.websiteCredits },
        outreach: { remaining: credits.outreachCredits, allocated: credits.outreachCredits },
      };
    });
    await notifyOnce({
      organizationId: input.organizationId,
      type: "subscription_activated",
      dedupeKey: `subscription_activated:admin:${input.organizationId}:${end}`,
    });
    return;
  }

  await activatePaidPlan({
    organizationId: input.organizationId,
    planSlug: input.planSlug,
    interval: input.interval ?? "monthly",
    externalRef: `admin_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`,
  });
  const supabase = await billingClient();
  if (!supabase) throw new Error("Database is not configured.");
  const { error } = await supabase
    .from("subscriptions")
    .update({
      status: "active",
      current_period_start: now.toISOString(),
      current_period_end: end,
      cancel_at_period_end: false,
    })
    .eq("organization_id", input.organizationId);
  if (error) throw new Error(error.message);
  await notifyOnce({
    organizationId: input.organizationId,
    type: "subscription_activated",
    dedupeKey: `subscription_activated:admin:${input.organizationId}:${end}`,
  });
}

export async function workspacePayments(organizationId: string) {
  return listPayments(organizationId);
}

export async function paidRevenueGhs(payments: PaymentRecord[]) {
  return payments.filter((item) => item.status === "paid").reduce((sum, item) => sum + item.amount, 0);
}
