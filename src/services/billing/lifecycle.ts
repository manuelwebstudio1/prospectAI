import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServiceClient, createSupabaseServerClient } from "@/lib/supabase/server";
import { mutateLocalWorkspace, readLocalWorkspace } from "@/lib/dev/local-workspace";
import { daysUntil } from "@/services/billing/entitlement";
import { notifyOnce } from "@/services/billing/notifications";
import type { LocalSubscriptionRecord } from "@/services/workspace/types";

async function billingClient() {
  return (await createSupabaseServiceClient()) ?? (await createSupabaseServerClient());
}

function accessEnd(row: LocalSubscriptionRecord) {
  if (row.status === "trialing") return row.trial_ends_at ?? row.current_period_end;
  return row.current_period_end;
}

async function remindAndExpire(row: LocalSubscriptionRecord) {
  const end = accessEnd(row);
  if (!end) return { id: row.organization_id, action: "skipped" as const };
  const left = daysUntil(end) ?? 0;
  const orgId = row.organization_id;

  if (row.status === "trialing" && left === 3) {
    await notifyOnce({ organizationId: orgId, type: "trial_ending_3d", dedupeKey: `trial_ending_3d:${orgId}` });
    return { id: orgId, action: "trial_3d" as const };
  }
  if (row.status === "trialing" && left === 1) {
    await notifyOnce({ organizationId: orgId, type: "trial_ending_1d", dedupeKey: `trial_ending_1d:${orgId}` });
    return { id: orgId, action: "trial_1d" as const };
  }

  if (left > 0) return { id: orgId, action: "ok" as const };

  if (row.status === "trialing") {
    await expireSubscription(orgId, "expired");
    await notifyOnce({ organizationId: orgId, type: "trial_expired", dedupeKey: `trial_expired:${orgId}` });
    return { id: orgId, action: "trial_expired" as const };
  }
  if (row.status === "active") {
    await expireSubscription(orgId, "expired");
    await notifyOnce({
      organizationId: orgId,
      type: "subscription_expired",
      dedupeKey: `subscription_expired:${orgId}:${end}`,
    });
    return { id: orgId, action: "subscription_expired" as const };
  }
  return { id: orgId, action: "already_closed" as const };
}

async function expireSubscription(organizationId: string, status: "expired") {
  const now = new Date().toISOString();
  if (!isSupabaseConfigured()) {
    await mutateLocalWorkspace((workspace) => {
      if (!workspace.subscription || workspace.subscription.organization_id !== organizationId) return;
      workspace.subscription.status = status;
      workspace.subscription.updated_at = now;
    });
    return;
  }
  const supabase = await billingClient();
  await supabase
    ?.from("subscriptions")
    .update({ status, updated_at: now })
    .eq("organization_id", organizationId)
    .in("status", ["trialing", "active"]);
}

let lastRunAt = 0;

export async function runSubscriptionLifecycleThrottled(minIntervalMs = 60 * 60 * 1000) {
  if (Date.now() - lastRunAt < minIntervalMs) return { skipped: true as const, processed: 0, actions: [] as Array<{ id: string; action: string }> };
  lastRunAt = Date.now();
  return runSubscriptionLifecycle();
}

export async function runSubscriptionLifecycle() {
  const nowIso = new Date().toISOString();
  if (!isSupabaseConfigured()) {
    const workspace = await readLocalWorkspace();
    if (!workspace.subscription) return { processed: 0, actions: [] as Array<{ id: string; action: string }> };
    const result = await remindAndExpire(workspace.subscription);
    return { processed: 1, actions: [result] };
  }

  const supabase = await billingClient();
  const { data } = (await supabase
    ?.from("subscriptions")
    .select("organization_id, status, billing_interval, current_period_start, current_period_end, trial_starts_at, trial_ends_at, moolre_external_ref, updated_at, subscription_plans(slug)")
    .in("status", ["trialing", "active"])
    .limit(500)) ?? { data: [] };

  const actions = [];
  for (const row of data ?? []) {
    const plan = Array.isArray(row.subscription_plans) ? row.subscription_plans[0] : row.subscription_plans;
    const record: LocalSubscriptionRecord = {
      organization_id: row.organization_id,
      plan_slug: plan?.slug ?? "starter",
      status: row.status,
      billing_interval: row.billing_interval ?? "monthly",
      current_period_start: row.current_period_start,
      current_period_end: row.current_period_end,
      trial_starts_at: row.trial_starts_at,
      trial_ends_at: row.trial_ends_at,
      last_external_ref: row.moolre_external_ref ?? null,
      updated_at: row.updated_at ?? nowIso,
    };
    actions.push(await remindAndExpire(record));
  }
  return { processed: actions.length, actions };
}
