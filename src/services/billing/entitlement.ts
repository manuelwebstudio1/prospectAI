import { isSupabaseConfigured } from "@/lib/env";
import { mutateLocalWorkspace, readLocalWorkspace } from "@/lib/dev/local-workspace";
import { getPlan } from "@/config/plans";
import type { LocalSubscriptionRecord } from "@/services/workspace/types";
import { getSubscription, listCreditBalances, type CreditBucketMap } from "@/services/workspace/billing-store";
import { getPlatformSettings } from "@/services/admin/store";

export const DEFAULT_TRIAL_DAYS = 7;
export const USAGE_WARNING_THRESHOLDS = [75, 90, 100] as const;

const USABLE_STATUSES = new Set(["trialing", "active"]);

export type CreditKind = "discovery" | "research" | "website_generation" | "outreach" | "export";

export type Entitlement = {
  allowed: boolean;
  reason: string;
  status: LocalSubscriptionRecord["status"] | "none";
  planSlug: string;
  planName: string;
  isTrial: boolean;
  expired: boolean;
  trialStartsAt: string | null;
  trialEndsAt: string | null;
  periodEnd: string | null;
  daysLeft: number | null;
  creditsUsed: number;
  creditsTotal: number;
  creditsRemaining: number;
  usagePercent: number;
};

export function addDaysIso(from: Date, days: number) {
  return new Date(from.getTime() + days * 24 * 60 * 60 * 1000).toISOString();
}

export function daysUntil(iso: string | null | undefined, now = new Date()) {
  if (!iso) return null;
  return Math.ceil((new Date(iso).getTime() - now.getTime()) / 86_400_000);
}

export function accessExpiresAt(subscription: LocalSubscriptionRecord) {
  if (subscription.status === "trialing") {
    return subscription.trial_ends_at ?? subscription.current_period_end;
  }
  return subscription.current_period_end;
}

export function summarizeCredits(buckets: CreditBucketMap) {
  let used = 0;
  let total = 0;
  for (const bucket of Object.values(buckets)) {
    if (bucket.allocated < 0) continue;
    total += bucket.allocated;
    used += Math.max(0, bucket.allocated - Math.max(0, bucket.remaining));
  }
  const remaining = Math.max(0, total - used);
  const usagePercent = total <= 0 ? 0 : Math.min(100, Math.round((used / total) * 100));
  return { creditsUsed: used, creditsTotal: total, creditsRemaining: remaining, usagePercent };
}

export function evaluateSubscription(
  subscription: LocalSubscriptionRecord | null,
  buckets: CreditBucketMap,
  now = new Date(),
): Entitlement {
  const credits = summarizeCredits(buckets);
  const catalog = getPlan((subscription?.plan_slug as "starter" | "professional" | "agency") || "starter");
  if (!subscription) {
    return {
      allowed: false,
      reason: "No subscription is attached to this workspace.",
      status: "none",
      planSlug: catalog.slug,
      planName: catalog.name,
      isTrial: false,
      expired: true,
      trialStartsAt: null,
      trialEndsAt: null,
      periodEnd: null,
      daysLeft: null,
      ...credits,
    };
  }

  const expiresAt = accessExpiresAt(subscription);
  const daysLeft = daysUntil(expiresAt, now);
  const isTrial = subscription.status === "trialing";
  const expiredByTime = Boolean(expiresAt && new Date(expiresAt).getTime() <= now.getTime());
  const expiredByStatus = subscription.status === "expired" || subscription.status === "cancelled";
  const expired = expiredByTime || expiredByStatus;

  if (subscription.status === "paused") {
    return {
      allowed: false,
      reason: "This subscription is paused. An administrator must restore access.",
      status: subscription.status,
      planSlug: catalog.slug,
      planName: catalog.name,
      isTrial,
      expired: false,
      trialStartsAt: subscription.trial_starts_at,
      trialEndsAt: subscription.trial_ends_at,
      periodEnd: subscription.current_period_end,
      daysLeft,
      ...credits,
    };
  }

  if (!USABLE_STATUSES.has(subscription.status) || expired) {
    return {
      allowed: false,
      reason: isTrial || expiredByStatus
        ? "Your free trial or subscription has ended. Choose a plan to continue prospecting."
        : "This subscription is not active.",
      status: expiredByTime && USABLE_STATUSES.has(subscription.status) ? "expired" : subscription.status,
      planSlug: catalog.slug,
      planName: isTrial ? `${catalog.name} trial` : catalog.name,
      isTrial,
      expired: true,
      trialStartsAt: subscription.trial_starts_at,
      trialEndsAt: subscription.trial_ends_at,
      periodEnd: subscription.current_period_end,
      daysLeft: daysLeft !== null ? Math.min(daysLeft, 0) : 0,
      ...credits,
    };
  }

  return {
    allowed: true,
    reason: "",
    status: subscription.status,
    planSlug: catalog.slug,
    planName: isTrial ? `${catalog.name} trial` : catalog.name,
    isTrial,
    expired: false,
    trialStartsAt: subscription.trial_starts_at,
    trialEndsAt: subscription.trial_ends_at,
    periodEnd: subscription.current_period_end,
    daysLeft,
    ...credits,
  };
}

export function crossedUsageThreshold(previousPercent: number, nextPercent: number) {
  return USAGE_WARNING_THRESHOLDS.filter((mark) => previousPercent < mark && nextPercent >= mark);
}

export async function resolveTrialDays() {
  try {
    const settings = await getPlatformSettings();
    if (Number.isFinite(settings.trial_days) && settings.trial_days > 0) return settings.trial_days;
  } catch {
    /* use default */
  }
  return DEFAULT_TRIAL_DAYS;
}

async function ensureLocalTrial(organizationId: string, email?: string | null) {
  const claimed = (await readLocalWorkspace()).trialClaims ?? {};
  const key = (email ?? "local").trim().toLowerCase();
  const existing = claimed[key];
  const now = new Date();
  const days = await resolveTrialDays();
  await mutateLocalWorkspace((workspace) => {
    workspace.trialClaims ??= {};
    if (workspace.subscription) return;
    if (existing) {
      workspace.subscription = {
        organization_id: organizationId,
        plan_slug: "starter",
        status: "expired",
        billing_interval: "monthly",
        current_period_start: existing.claimedAt,
        current_period_end: existing.claimedAt,
        trial_starts_at: existing.claimedAt,
        trial_ends_at: existing.claimedAt,
        last_external_ref: null,
        updated_at: now.toISOString(),
      };
      return;
    }
    const start = now.toISOString();
    const end = addDaysIso(now, days);
    workspace.subscription = {
      organization_id: organizationId,
      plan_slug: "starter",
      status: "trialing",
      billing_interval: "monthly",
      current_period_start: start,
      current_period_end: end,
      trial_starts_at: start,
      trial_ends_at: end,
      last_external_ref: null,
      updated_at: start,
    };
    workspace.trialClaims[key] = {
      userId: "local",
      organizationId,
      claimedAt: start,
    };
  });
}

export async function getEntitlement(organizationId: string, email?: string | null): Promise<Entitlement> {
  if (!isSupabaseConfigured()) {
    await ensureLocalTrial(organizationId, email);
  }
  const [subscription, buckets] = await Promise.all([
    getSubscription(organizationId),
    listCreditBalances(organizationId),
  ]);
  return evaluateSubscription(subscription, buckets);
}

export async function assertCanRunRestricted(
  organizationId: string,
  kind: CreditKind,
): Promise<Entitlement> {
  const entitlement = await getEntitlement(organizationId);
  if (!entitlement.allowed) {
    throw new Error(entitlement.reason);
  }
  if (kind !== "export" && entitlement.usagePercent >= 100 && entitlement.creditsTotal > 0) {
    throw new Error("Monthly usage is at 100%. Upgrade or wait for the next billing period.");
  }
  return entitlement;
}
