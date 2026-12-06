import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServiceClient, createSupabaseServerClient } from "@/lib/supabase/server";
import { mutateLocalWorkspace, readLocalWorkspace } from "@/lib/dev/local-workspace";
import { daysUntil } from "@/services/billing/entitlement";
import { notifyOnce } from "@/services/billing/notifications";
import type { LocalSubscriptionRecord } from "@/services/workspace/types";

export type LifecycleAction =
  | "skipped"
  | "ok"
  | "trial_3d"
  | "trial_1d"
  | "trial_expired"
  | "subscription_expired"
  | "already_closed";

export type SubscriptionCronResult = {
  expiredTrials: number;
  expiringTrials: number;
  expiredSubscriptions: number;
  notificationsCreated: number;
  processed: number;
  actions: Array<{ id: string; action: LifecycleAction }>;
  errors: string[];
};

async function billingClient() {
  return (await createSupabaseServiceClient()) ?? (await createSupabaseServerClient());
}

function accessEnd(row: LocalSubscriptionRecord) {
  if (row.status === "trialing") return row.trial_ends_at ?? row.current_period_end;
  return row.current_period_end;
}

export function classifyLifecycleAction(
  status: LocalSubscriptionRecord["status"],
  daysLeft: number | null,
): LifecycleAction {
  if (daysLeft === null) return "skipped";
  if (status === "trialing" && daysLeft > 0 && daysLeft <= 1) return "trial_1d";
  if (status === "trialing" && daysLeft > 1 && daysLeft <= 3) return "trial_3d";
  if (daysLeft > 0) return "ok";
  if (status === "trialing") return "trial_expired";
  if (status === "active") return "subscription_expired";
  return "already_closed";
}

export function summarizeLifecycleActions(
  actions: Array<{ action: LifecycleAction; created: number }>,
): Pick<SubscriptionCronResult, "expiredTrials" | "expiringTrials" | "expiredSubscriptions" | "notificationsCreated"> {
  return {
    expiredTrials: actions.filter((item) => item.action === "trial_expired").length,
    expiringTrials: actions.filter((item) => item.action === "trial_3d" || item.action === "trial_1d").length,
    expiredSubscriptions: actions.filter((item) => item.action === "subscription_expired").length,
    notificationsCreated: actions.reduce((sum, item) => sum + item.created, 0),
  };
}

async function remindAndExpire(row: LocalSubscriptionRecord, now = new Date()) {
  const end = accessEnd(row);
  const left = daysUntil(end, now);
  const action = classifyLifecycleAction(row.status, left);
  const orgId = row.organization_id;
  let created = 0;

  if (action === "trial_3d") {
    created = (await notifyOnce({ organizationId: orgId, type: "trial_ending_3d", dedupeKey: `trial_ending_3d:${orgId}`, daysLeft: 3 })).created;
  } else if (action === "trial_1d") {
    created = (await notifyOnce({ organizationId: orgId, type: "trial_ending_1d", dedupeKey: `trial_ending_1d:${orgId}`, daysLeft: 1 })).created;
  } else if (action === "trial_expired") {
    await expireSubscription(orgId);
    created = (await notifyOnce({ organizationId: orgId, type: "trial_expired", dedupeKey: `trial_expired:${orgId}` })).created;
  } else if (action === "subscription_expired") {
    await expireSubscription(orgId);
    created = (
      await notifyOnce({
        organizationId: orgId,
        type: "subscription_expired",
        dedupeKey: `subscription_expired:${orgId}:${end}`,
      })
    ).created;
  }

  return { id: orgId, action, created };
}

async function expireSubscription(organizationId: string) {
  const now = new Date().toISOString();
  if (!isSupabaseConfigured()) {
    await mutateLocalWorkspace((workspace) => {
      if (!workspace.subscription || workspace.subscription.organization_id !== organizationId) return;
      if (workspace.subscription.status !== "trialing" && workspace.subscription.status !== "active") return;
      workspace.subscription.status = "expired";
      workspace.subscription.updated_at = now;
    });
    return;
  }
  const supabase = await billingClient();
  if (!supabase) throw new Error("Database client is not available.");
  const { error } = await supabase
    .from("subscriptions")
    .update({ status: "expired", updated_at: now })
    .eq("organization_id", organizationId)
    .in("status", ["trialing", "active"]);
  if (error) throw new Error(error.message);
}

function emptyResult(): SubscriptionCronResult {
  return {
    expiredTrials: 0,
    expiringTrials: 0,
    expiredSubscriptions: 0,
    notificationsCreated: 0,
    processed: 0,
    actions: [],
    errors: [],
  };
}

let lastRunAt = 0;

export async function runSubscriptionLifecycleThrottled(minIntervalMs = 60 * 60 * 1000) {
  if (Date.now() - lastRunAt < minIntervalMs) {
    return { skipped: true as const, ...emptyResult() };
  }
  lastRunAt = Date.now();
  return runSubscriptionLifecycle();
}

export async function runSubscriptionLifecycle(now = new Date()): Promise<SubscriptionCronResult> {
  const result = emptyResult();
  const nowIso = now.toISOString();

  try {
    if (!isSupabaseConfigured()) {
      const workspace = await readLocalWorkspace();
      if (!workspace.subscription) return result;
      const item = await remindAndExpire(workspace.subscription, now);
      result.actions = [{ id: item.id, action: item.action }];
      result.processed = 1;
      Object.assign(result, summarizeLifecycleActions([item]));
      return result;
    }

    const supabase = await billingClient();
    if (!supabase) {
      result.errors.push("Supabase server client is not configured.");
      return result;
    }

    const { data, error } = await supabase
      .from("subscriptions")
      .select(
        "organization_id, status, billing_interval, current_period_start, current_period_end, trial_starts_at, trial_ends_at, moolre_external_ref, updated_at, subscription_plans(slug)",
      )
      .in("status", ["trialing", "active"])
      .limit(500);

    if (error) {
      result.errors.push(error.message);
      return result;
    }

    const counted: Array<{ action: LifecycleAction; created: number }> = [];
    for (const row of data ?? []) {
      try {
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
        const item = await remindAndExpire(record, now);
        result.actions.push({ id: item.id, action: item.action });
        counted.push(item);
      } catch (error) {
        result.errors.push(error instanceof Error ? error.message : "Subscription update failed.");
      }
    }
    result.processed = counted.length;
    Object.assign(result, summarizeLifecycleActions(counted));
    return result;
  } catch (error) {
    result.errors.push(error instanceof Error ? error.message : "Subscription check failed.");
    return result;
  }
}
